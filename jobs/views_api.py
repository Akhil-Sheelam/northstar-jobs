from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404

from accounts.models import JobSeekerProfile
from accounts.serializers import ApplicantProfileSerializer
from .models import Application, ApplicationStatusHistory, Job, SavedJob
from .permissions import ApplicationPermission, JobPermission, SeekerPermission
from .serializers import (
    ApplicationSerializer,
    ApplicationStatusHistorySerializer,
    ApplicationStatusUpdateSerializer,
    JobSerializer,
    SavedJobSerializer,
)


class JobViewSet(viewsets.ModelViewSet):
    serializer_class = JobSerializer
    permission_classes = [JobPermission]

    def get_queryset(self):
        queryset = Job.objects.select_related("posted_by")
        params = self.request.query_params
        if self.request.user.is_authenticated and self.request.user.role == "employer":
            if (
                self.request.method not in {"GET", "HEAD", "OPTIONS"}
                or params.get("mine", "").lower() in {"1", "true", "yes"}
            ):
                queryset = queryset.filter(posted_by=self.request.user)
            else:
                queryset = queryset.filter(Q(status="active") | Q(posted_by=self.request.user))
        else:
            queryset = queryset.filter(status="active")

        search = params.get("search") or params.get("q")
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(company_name__icontains=search)
                | Q(location__icontains=search)
                | Q(skills__icontains=search)
            )
        for field in ("title", "company_name", "location", "employment_type", "status"):
            value = params.get(field)
            if value:
                queryset = queryset.filter(**{f"{field}__icontains": value})

        ordering = params.get("ordering", "-date_posted")
        allowed_ordering = {
            "date_posted",
            "-date_posted",
            "salary",
            "-salary",
            "title",
            "-title",
        }
        if ordering in allowed_ordering:
            queryset = queryset.order_by(ordering)
        return queryset

    def perform_create(self, serializer):
        serializer.save(posted_by=self.request.user)


class ApplicationViewSet(viewsets.ModelViewSet):
    serializer_class = ApplicationSerializer
    permission_classes = [ApplicationPermission]

    def get_queryset(self):
        user = self.request.user
        if user.role == "employer":
            queryset = Application.objects.filter(job__posted_by=user)
        else:
            queryset = Application.objects.filter(applicant=user)
        queryset = queryset.select_related("job", "applicant", "resume")
        params = self.request.query_params
        if params.get("status"):
            queryset = queryset.filter(status=params["status"])
        if params.get("job"):
            queryset = queryset.filter(job_id=params["job"])
        search = params.get("search")
        if search and user.role == "employer":
            queryset = queryset.filter(
                Q(applicant__username__icontains=search)
                | Q(applicant__email__icontains=search)
                | Q(applicant__first_name__icontains=search)
                | Q(applicant__last_name__icontains=search)
                | Q(applicant__seeker_profile__skills__icontains=search)
                | Q(job__title__icontains=search)
            )
        return queryset.order_by("-date_applied")

    def perform_create(self, serializer):
        application = serializer.save(applicant=self.request.user)
        ApplicationStatusHistory.objects.create(
            application=application,
            status=application.status,
            changed_by=self.request.user,
        )

    def update(self, request, *args, **kwargs):
        if request.user.role != "employer":
            raise PermissionDenied("Only employers can update application status.")
        instance = self.get_object()
        serializer = ApplicationStatusUpdateSerializer(
            instance, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        note = serializer.validated_data.pop("note", "")
        application = serializer.save()
        ApplicationStatusHistory.objects.create(
            application=application,
            status=application.status,
            changed_by=request.user,
            note=note,
        )
        return Response(
            ApplicationSerializer(application, context={"request": request}).data
        )

    partial_update = update

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        application = self.get_object()
        if application.applicant_id != request.user.id:
            raise PermissionDenied("Only the applicant can withdraw this application.")
        if application.status not in {
            "pending",
            "reviewed",
            "shortlisted",
            "interview",
        }:
            return Response(
                {"detail": "This application can no longer be withdrawn."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        application.status = "withdrawn"
        application.save(update_fields=["status", "updated_at"])
        ApplicationStatusHistory.objects.create(
            application=application,
            status="withdrawn",
            changed_by=request.user,
            note=request.data.get("note", ""),
        )
        return Response(
            ApplicationSerializer(application, context={"request": request}).data
        )


class SavedJobViewSet(viewsets.ModelViewSet):
    serializer_class = SavedJobSerializer
    permission_classes = [SeekerPermission]

    def get_queryset(self):
        return SavedJob.objects.filter(user=self.request.user).select_related("job")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ApplicationStatusHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ApplicationStatusHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return ApplicationStatusHistory.objects.filter(
            Q(application__applicant=user) | Q(application__job__posted_by=user)
        ).select_related("application", "changed_by")


class ApplicationApplicantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        application = get_object_or_404(
            Application.objects.select_related("job", "applicant", "resume"), pk=pk
        )
        if (
            application.applicant_id != request.user.id
            and application.job.posted_by_id != request.user.id
        ):
            raise PermissionDenied("You are not authorized to view this applicant.")
        profile = get_object_or_404(
            JobSeekerProfile.objects.prefetch_related("education", "experience"),
            user_id=application.applicant_id,
        )
        data = ApplicantProfileSerializer(profile).data
        applied_resume = application.resume
        data["application"] = {
            "id": application.id,
            "job_title": application.job.title,
            "status": application.status,
            "applied_resume": (
                {
                    "id": applied_resume.id,
                    "title": applied_resume.title,
                    "file_name": applied_resume.file.name.rsplit("/", 1)[-1]
                    if applied_resume.file
                    else "",
                }
                if applied_resume
                else None
            ),
        }
        return Response(data)


class EmployerDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != "employer":
            raise PermissionDenied("Only employers have employer dashboards.")
        applications = Application.objects.filter(job__posted_by=request.user)
        by_status = {
            status_name: applications.filter(status=status_name).count()
            for status_name, _ in Application.STATUS_CHOICES
        }
        return Response(
            {
                "jobs_total": Job.objects.filter(posted_by=request.user).count(),
                "jobs_active": Job.objects.filter(
                    posted_by=request.user, status="active"
                ).count(),
                "jobs_paused": Job.objects.filter(
                    posted_by=request.user, status="paused"
                ).count(),
                "jobs_closed": Job.objects.filter(
                    posted_by=request.user, status="closed"
                ).count(),
                "applications_total": applications.count(),
                "applications_by_status": by_status,
            }
        )
