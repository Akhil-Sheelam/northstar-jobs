from rest_framework import status
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core import mail
from django.test import override_settings
from urllib.parse import parse_qs, urlparse

from .models import CustomUser


class AuthenticationAPITests(APITestCase):
    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_PASSWORD_RESET_URL="http://testserver/reset-password",
    )
    def test_password_reset_request_and_confirm(self):
        user = CustomUser.objects.create_user(
            username="resetuser",
            email="reset@example.com",
            password="OldStrongPass123!",
            role="seeker",
        )

        request = self.client.post(
            "/api/accounts/password-reset/",
            {"email": user.email},
            format="json",
        )
        self.assertEqual(request.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)

        reset_link = mail.outbox[0].body.split("\n\n")[1]
        query = parse_qs(urlparse(reset_link).query)
        confirm = self.client.post(
            "/api/accounts/password-reset-confirm/",
            {
                "uid": query["uid"][0],
                "token": query["token"][0],
                "password": "NewStrongPass123!",
                "password_confirm": "NewStrongPass123!",
            },
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.check_password("NewStrongPass123!"))

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    )
    def test_password_reset_request_does_not_reveal_unknown_email(self):
        response = self.client.post(
            "/api/accounts/password-reset/",
            {"email": "missing@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

    def test_registration_and_role(self):
        response = self.client.post(
            "/api/accounts/register/",
            {
                "username": "newseeker",
                "email": "seeker@example.com",
                "password": "StrongPass123!",
                "password_confirm": "StrongPass123!",
                "role": "seeker",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(CustomUser.objects.get(username="newseeker").role, "seeker")

    def test_jwt_login_refresh_and_logout(self):
        user = CustomUser.objects.create_user(
            username="jwtuser", password="StrongPass123!", role="seeker"
        )
        login = self.client.post(
            "/api/accounts/login/",
            {"username": user.username, "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        refresh = login.data["refresh"]
        self.assertIn("access", login.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        logout = self.client.post(
            "/api/accounts/logout/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(logout.status_code, status.HTTP_204_NO_CONTENT)
        refreshed = self.client.post(
            "/api/accounts/token/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(refreshed.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_cannot_change_role(self):
        user = CustomUser.objects.create_user(
            username="profileuser", password="StrongPass123!", role="seeker"
        )
        self.client.force_authenticate(user=user)
        response = self.client.patch(
            "/api/accounts/me/",
            {"role": "employer", "first_name": "Updated"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.role, "seeker")
        self.assertEqual(user.first_name, "Updated")

    def test_resume_upload_replacement_and_validation(self):
        user = CustomUser.objects.create_user(
            username="resumeuser", password="StrongPass123!", role="seeker"
        )
        self.client.force_authenticate(user=user)
        first = self.client.post(
            "/api/accounts/resumes/",
            {
                "title": "First",
                "file": SimpleUploadedFile(
                    "first.pdf", b"%PDF-1.4 first", content_type="application/pdf"
                ),
                "is_primary": True,
            },
            format="multipart",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            "/api/accounts/resumes/",
            {
                "title": "Replacement",
                "file": SimpleUploadedFile(
                    "replacement.pdf",
                    b"%PDF-1.4 second",
                    content_type="application/pdf",
                ),
                "is_primary": True,
            },
            format="multipart",
        )
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)
        self.assertFalse(
            user.seeker_profile.resumes.get(id=first.data["id"]).is_primary
        )

        invalid = self.client.post(
            "/api/accounts/resumes/",
            {
                "file": SimpleUploadedFile(
                    "resume.txt", b"not a pdf", content_type="text/plain"
                ),
            },
            format="multipart",
        )
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)

        disguised = self.client.post(
            "/api/accounts/resumes/",
            {"file": SimpleUploadedFile("fake.pdf", b"not a pdf", content_type="application/pdf")},
            format="multipart",
        )
        self.assertEqual(disguised.status_code, status.HTTP_400_BAD_REQUEST)
        oversized = self.client.post(
            "/api/accounts/resumes/",
            {
                "file": SimpleUploadedFile(
                    "large.pdf",
                    b"%PDF-" + b"x" * (10 * 1024 * 1024),
                    content_type="application/pdf",
                )
            },
            format="multipart",
        )
        self.assertEqual(oversized.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_social_urls_and_e164_phone_validation(self):
        user = CustomUser.objects.create_user(
            username="linksuser", password="StrongPass123!", role="seeker"
        )
        self.client.force_authenticate(user=user)
        valid = self.client.patch(
            "/api/accounts/seeker-profile/",
            {
                "phone": "+14155552671",
                "linkedin_url": "https://www.linkedin.com/in/example",
                "github_url": "https://github.com/example",
            },
            format="json",
        )
        self.assertEqual(valid.status_code, status.HTTP_200_OK)
        invalid_phone = self.client.patch(
            "/api/accounts/seeker-profile/", {"phone": "415-555-2671"}, format="json"
        )
        self.assertEqual(invalid_phone.status_code, status.HTTP_400_BAD_REQUEST)
        invalid_url = self.client.patch(
            "/api/accounts/seeker-profile/", {"github_url": "not-a-url"}, format="json"
        )
        self.assertEqual(invalid_url.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(TWILIO_ACCOUNT_SID="ACtest", TWILIO_AUTH_TOKEN="secret",
                       TWILIO_VERIFY_SERVICE_SID="VAtest")
    def test_phone_verification_calls_provider_and_persists_approval(self):
        from unittest.mock import patch

        user = CustomUser.objects.create_user(
            username="otpuser", password="StrongPass123!", role="seeker"
        )
        self.client.force_authenticate(user=user)
        with patch("accounts.views.start_phone_verification", return_value={"status": "pending"}):
            started = self.client.post(
                "/api/accounts/phone/verification/", {"phone": "+14155552671"}, format="json"
            )
        self.assertEqual(started.status_code, status.HTTP_200_OK)
        with patch("accounts.views.check_phone_verification", return_value={"status": "approved", "valid": True}):
            checked = self.client.post(
                "/api/accounts/phone/verification/check/",
                {"phone": "+14155552671", "code": "123456"}, format="json"
            )
        self.assertEqual(checked.status_code, status.HTTP_200_OK)
        user.seeker_profile.refresh_from_db()
        self.assertTrue(user.seeker_profile.phone_verified)
