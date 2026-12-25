from rest_framework.permissions import BasePermission, SAFE_METHODS


class JobPermission(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "employer"
        )

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return request.user.role == "employer" and obj.posted_by_id == request.user.id


class ApplicationPermission(BasePermission):
    def has_permission(self, request, view):
        if request.method == "POST":
            return bool(
                request.user
                and request.user.is_authenticated
                and request.user.role == "seeker"
            )
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if obj.applicant_id == request.user.id:
            return (
                request.method in SAFE_METHODS
                or getattr(view, "action", None) == "withdraw"
            )
        return (
            request.user.role == "employer" and obj.job.posted_by_id == request.user.id
        )


class SeekerPermission(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "seeker"
        )
