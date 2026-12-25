from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    CompanyProfileView,
    EducationViewSet,
    ExperienceViewSet,
    JobSeekerProfileView,
    LogoutView,
    MeView,
    RegistrationView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    PhoneVerificationCheckView,
    PhoneVerificationStartView,
    ResumeViewSet,
)

router = DefaultRouter()
router.register("resumes", ResumeViewSet, basename="resume")
router.register("education", EducationViewSet, basename="education")
router.register("experience", ExperienceViewSet, basename="experience")

urlpatterns = [
    path("register/", RegistrationView.as_view(), name="api-register"),
    path("password-reset/", PasswordResetRequestView.as_view(), name="api-password-reset"),
    path(
        "password-reset-confirm/",
        PasswordResetConfirmView.as_view(),
        name="api-password-reset-confirm",
    ),
    path("login/", TokenObtainPairView.as_view(), name="api-login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="api-token-refresh"),
    path("logout/", LogoutView.as_view(), name="api-logout"),
    path("me/", MeView.as_view(), name="api-me"),
    path("seeker-profile/", JobSeekerProfileView.as_view(), name="api-seeker-profile"),
    path("company-profile/", CompanyProfileView.as_view(), name="api-company-profile"),
    path("phone/verification/", PhoneVerificationStartView.as_view(), name="api-phone-verification-start"),
    path("phone/verification/check/", PhoneVerificationCheckView.as_view(), name="api-phone-verification-check"),
    path("", include(router.urls)),
]
