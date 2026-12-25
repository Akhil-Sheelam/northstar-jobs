from decimal import Decimal
from datetime import timedelta
from io import StringIO
import tempfile

from django.core.management import call_command
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITransactionTestCase

from accounts.models import CustomUser, JobSeekerProfile, Resume
from .models import Application, ApplicationStatusHistory, Job


class JobAPIPermissionTests(APITransactionTestCase):
    def setUp(self):
        self.media_dir = tempfile.TemporaryDirectory()
        self.media_override = override_settings(MEDIA_ROOT=self.media_dir.name)
        self.media_override.enable()
        self.employer = CustomUser.objects.create_user(
            username="employer", password="StrongPass123!", role="employer"
        )
        self.other_employer = CustomUser.objects.create_user(
            username="otheremployer", password="StrongPass123!", role="employer"
        )
        self.seeker = CustomUser.objects.create_user(
            username="seeker", password="StrongPass123!", role="seeker"
        )
        self.job = Job.objects.create(
            title="Backend Engineer",
            company_name="Acme",
            description="Django work",
            location="Remote",
            salary=Decimal("100000.00"),
            posted_by=self.employer,
            skills="Python,Django",
        )

    def tearDown(self):
        self.media_override.disable()
        self.media_dir.cleanup()

    def test_only_employer_can_create_and_only_owner_can_update_job(self):
        self.client.force_authenticate(user=self.seeker)
        denied = self.client.post(
            "/api/jobs/",
            {
                "title": "Denied",
                "company_name": "Acme",
                "description": "No",
                "location": "Remote",
                "salary": "1",
            },
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.employer)
        self.assertEqual(self.client.get(f"/api/jobs/{self.job.id}/").status_code, status.HTTP_200_OK)
        employer_apply = self.client.post(
            "/api/applications/", {"job": self.job.id}, format="json"
        )
        self.assertEqual(employer_apply.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.other_employer)
        denied_update = self.client.patch(
            f"/api/jobs/{self.job.id}/", {"title": "Hijacked"}, format="json"
        )
        self.assertEqual(denied_update.status_code, status.HTTP_404_NOT_FOUND)

    def test_employer_management_list_contains_only_owned_jobs(self):
        other_job = Job.objects.create(
            title="Other employer role",
            company_name="Other Co",
            description="Other role",
            location="Remote",
            salary=Decimal("90000.00"),
            posted_by=self.other_employer,
        )
        self.client.force_authenticate(user=self.employer)
        response = self.client.get("/api/jobs/?mine=true")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.job.id)
        self.assertEqual(self.client.get(f"/api/jobs/{other_job.id}/").status_code,
                         status.HTTP_200_OK)
        self.assertEqual(self.client.get(f"/api/jobs/{self.job.id}/").status_code,
                         status.HTTP_200_OK)

    def test_employer_can_create_update_and_delete_only_owned_job(self):
        payload = {
            "title": "Frontend Engineer",
            "company_name": "Acme",
            "description": "Build product interfaces.",
            "location": "Remote",
            "salary": "110000.00",
            "skills": "React, JavaScript",
        }

        self.client.force_authenticate(user=self.employer)
        created = self.client.post("/api/jobs/", payload, format="json")
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        created_id = created.data["id"]

        updated = self.client.patch(
            f"/api/jobs/{created_id}/", {"title": "Senior Frontend Engineer"}, format="json"
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        self.assertEqual(updated.data["title"], "Senior Frontend Engineer")

        self.client.force_authenticate(user=self.other_employer)
        denied_delete = self.client.delete(f"/api/jobs/{created_id}/")
        self.assertEqual(denied_delete.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Job.objects.filter(pk=created_id).exists())

        self.client.force_authenticate(user=self.employer)
        deleted = self.client.delete(f"/api/jobs/{created_id}/")
        self.assertEqual(deleted.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Job.objects.filter(pk=created_id).exists())

    def test_seeker_can_apply_once_and_employer_can_update_status(self):
        self.client.force_authenticate(user=self.seeker)
        first = self.client.post(
            "/api/applications/",
            {"job": self.job.id, "cover_letter": "I am interested."},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        duplicate = self.client.post(
            "/api/applications/", {"job": self.job.id}, format="json"
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)

        application_id = first.data["id"]
        self.client.force_authenticate(user=self.employer)
        updated = self.client.patch(
            f"/api/applications/{application_id}/",
            {"status": "shortlisted", "note": "Good match."},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        self.assertEqual(updated.data["status"], "shortlisted")

    def test_only_seekers_can_save_jobs(self):
        self.client.force_authenticate(user=self.employer)
        denied = self.client.post(
            "/api/saved-jobs/", {"job": self.job.id}, format="json"
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.seeker)
        saved = self.client.post(
            "/api/saved-jobs/", {"job": self.job.id}, format="json"
        )
        self.assertEqual(saved.status_code, status.HTTP_201_CREATED)

    def test_resume_is_not_visible_to_unrelated_employer(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.seeker)
        resume = Resume.objects.create(
            profile=profile,
            file=SimpleUploadedFile(
                "resume.pdf", b"%PDF-1.4 test", content_type="application/pdf"
            ),
        )
        self.client.force_authenticate(user=self.other_employer)
        response = self.client.get(f"/api/accounts/resumes/{resume.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_withdraw_application_records_history(self):
        self.client.force_authenticate(user=self.seeker)
        created = self.client.post(
            "/api/applications/", {"job": self.job.id}, format="json"
        )
        withdrawn = self.client.post(
            f"/api/applications/{created.data['id']}/withdraw/",
            {"note": "Accepted another offer."},
            format="json",
        )
        self.assertEqual(withdrawn.status_code, status.HTTP_200_OK)
        self.assertEqual(withdrawn.data["status"], "withdrawn")
        self.assertTrue(
            ApplicationStatusHistory.objects.filter(
                application_id=created.data["id"], status="withdrawn"
            ).exists()
        )

    def test_cleanup_command_deletes_only_withdrawn_applications_older_than_30_days(self):
        other_seeker = CustomUser.objects.create_user(
            username="recentseeker", password="StrongPass123!", role="seeker"
        )
        other_job = Job.objects.create(
            title="Frontend Engineer",
            company_name="Acme",
            description="React work",
            location="Remote",
            salary=Decimal("90000.00"),
            posted_by=self.employer,
            skills="React,JavaScript",
        )
        expired = Application.objects.create(
            job=self.job, applicant=self.seeker, status="withdrawn"
        )
        ApplicationStatusHistory.objects.create(
            application=expired, status="withdrawn", changed_by=self.seeker
        )
        Application.objects.filter(pk=expired.pk).update(
            updated_at=timezone.now() - timedelta(days=31)
        )

        recent = Application.objects.create(
            job=self.job, applicant=other_seeker, status="withdrawn"
        )
        active = Application.objects.create(
            job=other_job, applicant=self.seeker, status="pending"
        )
        output = StringIO()

        call_command("cleanup_withdrawn_applications", stdout=output)

        self.assertFalse(Application.objects.filter(pk=expired.pk).exists())
        self.assertFalse(
            ApplicationStatusHistory.objects.filter(application_id=expired.pk).exists()
        )
        self.assertTrue(Application.objects.filter(pk=recent.pk).exists())
        self.assertTrue(Application.objects.filter(pk=active.pk).exists())
        self.assertIn("Deleted 1 withdrawn application(s)", output.getvalue())

    def test_employer_can_filter_applicants_and_view_authorized_profile(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.seeker)
        resume = Resume.objects.create(
            profile=profile,
            file=SimpleUploadedFile(
                "resume.pdf", b"%PDF-1.4 test", content_type="application/pdf"
            ),
        )
        self.client.force_authenticate(user=self.seeker)
        created = self.client.post(
            "/api/applications/",
            {"job": self.job.id, "resume": resume.id},
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=self.employer)
        applicants = self.client.get("/api/applications/?search=seeker&status=pending")
        self.assertEqual(applicants.status_code, status.HTTP_200_OK)
        self.assertEqual(applicants.data["count"], 1)
        self.assertEqual(applicants.data["results"][0]["resume_title"], "Resume")
        profile_response = self.client.get(
            f"/api/applications/{created.data['id']}/applicant/"
        )
        self.assertEqual(profile_response.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_response.data["user"]["username"], "seeker")
        download = self.client.get(f"/api/accounts/resumes/{resume.id}/download/")
        self.assertEqual(download.status_code, status.HTTP_200_OK)
        self.assertIn("attachment;", download["Content-Disposition"])
        b"".join(download.streaming_content)
        download.close()
        preview = self.client.get(
            f"/api/accounts/resumes/{resume.id}/download/?inline=1"
        )
        self.assertEqual(preview.status_code, status.HTTP_200_OK)
        self.assertIn("inline;", preview["Content-Disposition"])
        b"".join(preview.streaming_content)
        preview.close()

    def test_applicant_detail_returns_only_the_resume_used_for_that_application(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.seeker)
        resume_one = Resume.objects.create(
            profile=profile,
            title="Python specialist",
            file=SimpleUploadedFile(
                "python.pdf", b"%PDF-1.4 python", content_type="application/pdf"
            ),
        )
        resume_two = Resume.objects.create(
            profile=profile,
            title="Frontend specialist",
            file=SimpleUploadedFile(
                "frontend.pdf", b"%PDF-1.4 frontend", content_type="application/pdf"
            ),
        )
        other_job = Job.objects.create(
            title="Frontend Engineer",
            company_name="Acme",
            description="React work",
            location="Remote",
            salary=Decimal("90000.00"),
            posted_by=self.employer,
            skills="React,JavaScript",
        )
        self.client.force_authenticate(user=self.seeker)
        first_application = self.client.post(
            "/api/applications/",
            {"job": self.job.id, "resume": resume_one.id},
            format="json",
        )
        second_application = self.client.post(
            "/api/applications/",
            {"job": other_job.id, "resume": resume_two.id},
            format="json",
        )
        self.assertEqual(first_application.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second_application.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=self.employer)
        first_detail = self.client.get(
            f"/api/applications/{first_application.data['id']}/applicant/"
        )
        second_detail = self.client.get(
            f"/api/applications/{second_application.data['id']}/applicant/"
        )
        self.assertEqual(
            first_detail.data["application"]["applied_resume"]["title"],
            "Python specialist",
        )
        self.assertEqual(
            second_detail.data["application"]["applied_resume"]["title"],
            "Frontend specialist",
        )
        self.assertNotIn("resumes", first_detail.data)

        self.client.force_authenticate(user=self.seeker)
        blocked_delete = self.client.delete(f"/api/accounts/resumes/{resume_one.id}/")
        blocked_replace = self.client.patch(
            f"/api/accounts/resumes/{resume_one.id}/",
            {"title": "Changed after applying"},
            format="json",
        )
        self.assertEqual(blocked_delete.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(blocked_replace.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Resume.objects.filter(pk=resume_one.pk).exists())

    def test_applicant_search_matches_name_skills_and_job_title(self):
        self.seeker.first_name = "Avery"
        self.seeker.last_name = "Morgan"
        self.seeker.save(update_fields=["first_name", "last_name"])
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.seeker)
        profile.skills = "Data Analysis, Python"
        profile.save()
        self.client.force_authenticate(user=self.seeker)
        application = self.client.post(
            "/api/applications/", {"job": self.job.id}, format="json"
        )
        self.assertEqual(application.status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(user=self.employer)
        for term in ("ave", "MOR", "analysis", "engine"):
            response = self.client.get("/api/applications/", {"search": term})
            self.assertEqual(response.status_code, status.HTTP_200_OK, term)
            self.assertEqual(response.data["count"], 1, term)
        self.assertEqual(response.data["results"][0]["applicant_name"], "Avery Morgan")

    def test_employer_dashboard_statistics(self):
        self.client.force_authenticate(user=self.employer)
        response = self.client.get("/api/employer/dashboard/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["jobs_total"], 1)
        self.assertEqual(response.data["jobs_active"], 1)
        self.assertEqual(response.data["applications_total"], 0)
