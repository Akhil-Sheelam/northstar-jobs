from rest_framework import serializers

from .models import Application, ApplicationStatusHistory, Job, SavedJob


class JobSerializer(serializers.ModelSerializer):
    posted_by_username = serializers.CharField(
        source="posted_by.username", read_only=True
    )

    class Meta:
        model = Job
        fields = (
            "id",
            "title",
            "company_name",
            "description",
            "location",
            "salary",
            "posted_by",
            "posted_by_username",
            "employment_type",
            "status",
            "skills",
            "date_posted",
            "updated_at",
        )
        read_only_fields = ("id", "posted_by", "date_posted", "updated_at")

    def validate_salary(self, value):
        if value < 0:
            raise serializers.ValidationError("Salary cannot be negative.")
        return value


class ApplicationSerializer(serializers.ModelSerializer):
    applicant_username = serializers.CharField(
        source="applicant.username", read_only=True
    )
    job_title = serializers.CharField(source="job.title", read_only=True)
    applicant_name = serializers.SerializerMethodField()
    resume_title = serializers.CharField(
        source="resume.title", read_only=True, allow_null=True
    )

    def get_applicant_name(self, application):
        name = " ".join(
            part for part in (application.applicant.first_name, application.applicant.last_name)
            if part
        )
        return name or application.applicant.username

    class Meta:
        model = Application
        fields = (
            "id",
            "job",
            "job_title",
            "applicant",
            "applicant_username",
            "applicant_name",
            "resume",
            "resume_title",
            "cover_letter",
            "status",
            "date_applied",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "applicant",
            "status",
            "date_applied",
            "updated_at",
            "applicant_username",
            "applicant_name",
            "job_title",
            "resume_title",
        )

    def validate(self, attrs):
        request = self.context["request"]
        job = attrs["job"]
        if request.user.role != "seeker":
            raise serializers.ValidationError("Only job seekers can apply for jobs.")
        if job.status != "active":
            raise serializers.ValidationError(
                "Applications are only allowed for active jobs."
            )
        if Application.objects.filter(job=job, applicant=request.user).exists():
            raise serializers.ValidationError("You have already applied for this job.")
        resume = attrs.get("resume")
        if resume and resume.profile.user_id != request.user.id:
            raise serializers.ValidationError(
                {"resume": "You may only use your own resume."}
            )
        return attrs

    def validate_resume(self, value):
        if value.profile.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("You may only use your own resume.")
        return value


class ApplicationStatusUpdateSerializer(serializers.ModelSerializer):
    note = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Application
        fields = ("status", "note")

    def validate_status(self, value):
        if value == "withdrawn":
            raise serializers.ValidationError(
                "Applicants must use the withdraw action."
            )
        return value


class SavedJobSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedJob
        fields = "__all__"
        read_only_fields = ("id", "user", "created_at")

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.role != "seeker":
            raise serializers.ValidationError("Only job seekers can save jobs.")
        if SavedJob.objects.filter(user=request.user, job=attrs["job"]).exists():
            raise serializers.ValidationError("This job is already saved.")
        return attrs


class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ApplicationStatusHistory
        fields = ("id", "application", "status", "changed_by", "note", "created_at")
        read_only_fields = (
            "id",
            "application",
            "status",
            "changed_by",
            "note",
            "created_at",
        )
