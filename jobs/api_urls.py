from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views_api import (
    ApplicationApplicantView,
    ApplicationStatusHistoryViewSet,
    ApplicationViewSet,
    EmployerDashboardView,
    JobViewSet,
    SavedJobViewSet,
)

router = DefaultRouter()
router.register("jobs", JobViewSet, basename="api-job")
router.register("applications", ApplicationViewSet, basename="api-application")
router.register("saved-jobs", SavedJobViewSet, basename="api-saved-job")
router.register(
    "application-history",
    ApplicationStatusHistoryViewSet,
    basename="api-application-history",
)

urlpatterns = [
    path(
        "employer/dashboard/",
        EmployerDashboardView.as_view(),
        name="employer-dashboard",
    ),
    path(
        "applications/<int:pk>/applicant/",
        ApplicationApplicantView.as_view(),
        name="application-applicant",
    ),
    path("", include(router.urls)),
]
