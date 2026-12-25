from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.http import FileResponse
from django.shortcuts import redirect, render
from rest_framework import status, viewsets
from rest_framework.generics import CreateAPIView, RetrieveUpdateAPIView
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import APIException, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from .models import CompanyProfile, Education, Experience, JobSeekerProfile, Resume
from .forms import CustomCreationForm
from .permissions import IsResumeOwnerOrAuthorizedEmployer, IsSeeker
from .serializers import (
    CompanyProfileSerializer,
    EducationSerializer,
    ExperienceSerializer,
    JobSeekerProfileSerializer,
    RegistrationSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    PhoneVerificationCheckSerializer,
    PhoneVerificationStartSerializer,
    ResumeSerializer,
    UserSerializer,
)
from .sms import SMSVerificationError, check_phone_verification, start_phone_verification

User = get_user_model()


# Existing server-rendered signup flow retained for the legacy frontend.
def signup(request):
    if request.method == "POST":
        form = CustomCreationForm(request.POST)
        if form.is_valid():
            form.save()
            return redirect("login")
    else:
        form = CustomCreationForm()
    return render(request, "signup.html", {"form": form})


class RegistrationView(CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegistrationSerializer
    permission_classes = [AllowAny]


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        users = User.objects.filter(email__iexact=email, is_active=True)
        reset_url = settings.FRONTEND_PASSWORD_RESET_URL.rstrip("/")

        for user in users:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{reset_url}?uid={uid}&token={token}"
            send_mail(
                subject="Reset your Northstar Jobs password",
                message=(
                    "We received a request to reset your Northstar Jobs password. "
                    f"Use this secure link to choose a new password:\n\n{link}\n\n"
                    "If you did not request this, you can safely ignore this email."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )

        return Response(
            {"detail": "If an account exists for that email, a reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"detail": "Your password has been reset successfully."},
            status=status.HTTP_200_OK,
        )


class MeView(RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class JobSeekerProfileView(RetrieveUpdateAPIView):
    serializer_class = JobSeekerProfileSerializer
    permission_classes = [IsSeeker]

    def get_object(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        return profile


class PhoneVerificationStartView(APIView):
    permission_classes = [IsSeeker]

    def post(self, request):
        serializer = PhoneVerificationStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = start_phone_verification(serializer.validated_data["phone"])
        except SMSVerificationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if result.get("status") != "pending":
            raise APIException("The SMS provider did not start phone verification.")
        return Response({"detail": "A verification code was sent by SMS."})


class PhoneVerificationCheckView(APIView):
    permission_classes = [IsSeeker]

    def post(self, request):
        serializer = PhoneVerificationCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        try:
            result = check_phone_verification(phone, serializer.validated_data["code"])
        except SMSVerificationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if result.get("status") != "approved" or not result.get("valid", True):
            return Response(
                {"detail": "The verification code is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        profile, _ = JobSeekerProfile.objects.get_or_create(user=request.user)
        profile.phone = phone
        profile.phone_verified = True
        profile.save(update_fields=["phone", "phone_verified", "updated_at"])
        return Response({"detail": "Phone number verified.", "phone": phone})


class CompanyProfileView(RetrieveUpdateAPIView):
    serializer_class = CompanyProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        if self.request.user.role != "employer":
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("Only employers have company profiles.")
        profile, _ = CompanyProfile.objects.get_or_create(
            user=self.request.user,
            defaults={"company_name": self.request.user.username},
        )
        return profile


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "A refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            RefreshToken(refresh_token).blacklist()
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class OwnedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsSeeker]

    def get_profile(self):
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        return profile

    def get_queryset(self):
        return self.queryset.filter(profile__user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(profile=self.get_profile())


class ResumeViewSet(viewsets.ModelViewSet):
    serializer_class = ResumeSerializer
    permission_classes = [IsAuthenticated, IsResumeOwnerOrAuthorizedEmployer]

    def get_queryset(self):
        user = self.request.user
        if user.role == "seeker":
            return Resume.objects.filter(profile__user=user).select_related(
                "profile__user"
            )
        return (
            Resume.objects.filter(applications__job__posted_by=user)
            .select_related("profile__user")
            .distinct()
        )

    def perform_create(self, serializer):
        if self.request.user.role != "seeker":
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("Only job seekers can upload resumes.")
        profile, _ = JobSeekerProfile.objects.get_or_create(user=self.request.user)
        resume = serializer.save(profile=profile)
        if resume.is_primary:
            Resume.objects.filter(profile=profile).exclude(pk=resume.pk).update(
                is_primary=False
            )

    def perform_update(self, serializer):
        if serializer.instance.applications.exists():
            raise ValidationError(
                {"detail": "This resume is attached to an application and cannot be replaced. Upload another resume for future applications."}
            )
        resume = serializer.save()
        if resume.is_primary:
            Resume.objects.filter(profile=resume.profile).exclude(pk=resume.pk).update(
                is_primary=False
            )

    def perform_destroy(self, instance):
        if instance.applications.exists():
            raise ValidationError(
                {"detail": "This resume is attached to an application and cannot be deleted."}
            )
        instance.delete()

    @action(detail=True, methods=["get"], url_path="download")
    def download(self, request, pk=None):
        resume = self.get_object()
        if not resume.file:
            return Response(
                {"detail": "Resume file is unavailable."},
                status=status.HTTP_404_NOT_FOUND,
            )
        response = FileResponse(resume.file.open("rb"), content_type="application/pdf")
        disposition = "inline" if request.query_params.get("inline") == "1" else "attachment"
        response["Content-Disposition"] = (
            f'{disposition}; filename="{resume.file.name.rsplit("/", 1)[-1]}"'
        )
        return response


class EducationViewSet(OwnedModelViewSet):
    queryset = Education.objects.all()
    serializer_class = EducationSerializer


class ExperienceViewSet(OwnedModelViewSet):
    queryset = Experience.objects.all()
    serializer_class = ExperienceSerializer
