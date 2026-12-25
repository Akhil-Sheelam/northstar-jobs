from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsSeeker(BasePermission):
    message = "Only job seekers may perform this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "seeker"
        )


class IsEmployer(BasePermission):
    message = "Only employers may perform this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "employer"
        )


class IsJobOwnerOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "employer"
        )

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return obj.posted_by_id == request.user.id


class IsApplicationParticipant(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        return obj.applicant_id == request.user.id or (
            request.user.role == "employer" and obj.job.posted_by_id == request.user.id
        )


class IsResumeOwnerOrAuthorizedEmployer(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method not in SAFE_METHODS:
            return obj.profile.user_id == request.user.id
        if obj.profile.user_id == request.user.id:
            return True
        return (
            request.user.role == "employer"
            and obj.applications.filter(job__posted_by=request.user).exists()
        )
