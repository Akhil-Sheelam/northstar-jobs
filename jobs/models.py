from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Job(models.Model):
    EMPLOYMENT_TYPE_CHOICES = [
        ("full_time", "Full time"),
        ("part_time", "Part time"),
        ("contract", "Contract"),
        ("internship", "Internship"),
        ("temporary", "Temporary"),
    ]
    STATUS_CHOICES = [
        ("active", "Active"),
        ("paused", "Paused"),
        ("closed", "Closed"),
    ]
    title = models.CharField(max_length=200)
    company_name = models.CharField(max_length=200)
    description = models.TextField()
    location = models.CharField(max_length=100)
    salary = models.DecimalField(max_digits=10, decimal_places=2)
    posted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    employment_type = models.CharField(
        max_length=20, choices=EMPLOYMENT_TYPE_CHOICES, default="full_time"
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    skills = models.TextField(blank=True, help_text="Comma-separated skills.")
    date_posted = models.DateField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_posted"]
        indexes = [
            models.Index(fields=["status", "-date_posted"]),
            models.Index(fields=["location"]),
            models.Index(fields=["employment_type"]),
        ]

    def clean(self):
        if self.posted_by.role != "employer":
            raise ValidationError("Only employers can post jobs.")

    def __str__(self):
        return self.title


class Application(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("reviewed", "Reviewed"),
        ("shortlisted", "Shortlisted"),
        ("interview", "Interview"),
        ("selected", "Selected"),
        ("rejected", "Rejected"),
        ("withdrawn", "Withdrawn"),
    ]
    job = models.ForeignKey(Job, on_delete=models.CASCADE)
    applicant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    resume = models.ForeignKey(
        "accounts.Resume",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
    )
    cover_letter = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    date_applied = models.DateField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["job", "applicant"], name="unique_job_applicant"
            )
        ]
        indexes = [
            models.Index(fields=["applicant", "-date_applied"]),
            models.Index(fields=["job", "status"]),
        ]

    def clean(self):
        if self.applicant.role != "seeker":
            raise ValidationError("Only job seekers can apply for jobs.")
        if self.resume and self.resume.profile.user_id != self.applicant_id:
            raise ValidationError(
                "The selected resume does not belong to the applicant."
            )

    def __str__(self):
        return f"{self.applicant} applied to {self.job}"


class SavedJob(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs"
    )
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="saved_by")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "job"], name="unique_saved_job")
        ]
        indexes = [models.Index(fields=["user", "-created_at"])]

    def clean(self):
        if self.user.role != "seeker":
            raise ValidationError("Only job seekers can save jobs.")

    def __str__(self):
        return f"{self.user} saved {self.job}"


class ApplicationStatusHistory(models.Model):
    application = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name="status_history"
    )
    status = models.CharField(max_length=20, choices=Application.STATUS_CHOICES)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="application_status_changes",
    )
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["application", "-created_at"])]

    def __str__(self):
        return f"{self.application_id}: {self.status}"
