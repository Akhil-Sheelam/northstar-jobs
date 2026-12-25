from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from django.contrib.auth.models import AbstractUser
from django.db import models
import re


def validate_resume_size(file):
    max_size = 10 * 1024 * 1024
    if file.size > max_size:
        raise ValidationError("Resume files must be 10 MB or smaller.")


def validate_resume_pdf(file):
    try:
        original_position = file.tell()
        signature = file.read(5)
        file.seek(original_position)
    except (AttributeError, OSError):
        raise ValidationError("The uploaded file must be a readable PDF.")
    if signature != b"%PDF-":
        raise ValidationError("The uploaded file must be a valid PDF.")


class CustomUser(AbstractUser):
    ROLE_CHOICES = [
        ("employer", "Employer"),
        ("seeker", "Job Seeker"),
    ]

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="seeker")

    def __str__(self):
        return self.username


class JobSeekerProfile(models.Model):
    user = models.OneToOneField(
        CustomUser, on_delete=models.CASCADE, related_name="seeker_profile"
    )
    headline = models.CharField(max_length=160, blank=True)
    summary = models.TextField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    phone_verified = models.BooleanField(default=False)
    location = models.CharField(max_length=120, blank=True)
    website = models.URLField(blank=True)
    linkedin_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)
    skills = models.TextField(blank=True, help_text="Comma-separated skills.")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def clean(self):
        if self.user.role != "seeker":
            raise ValidationError("Only job seekers can have a seeker profile.")
        if self.phone and not re.fullmatch(r"\+[1-9]\d{7,14}", self.phone):
            raise ValidationError({"phone": "Enter a phone number in international E.164 format."})

    def __str__(self):
        return f"{self.user.username} seeker profile"


class CompanyProfile(models.Model):
    user = models.OneToOneField(
        CustomUser, on_delete=models.CASCADE, related_name="company_profile"
    )
    company_name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    website = models.URLField(blank=True)
    location = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def clean(self):
        if self.user.role != "employer":
            raise ValidationError("Only employers can have a company profile.")

    def __str__(self):
        return self.company_name


class Resume(models.Model):
    profile = models.ForeignKey(
        JobSeekerProfile, on_delete=models.CASCADE, related_name="resumes"
    )
    title = models.CharField(max_length=160, default="Resume")
    file = models.FileField(
        upload_to="resumes/%Y/%m/",
        validators=[
            FileExtensionValidator(allowed_extensions=["pdf"]),
            validate_resume_pdf,
            validate_resume_size,
        ],
    )
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_primary", "-updated_at"]
        indexes = [models.Index(fields=["profile", "is_primary"])]

    def __str__(self):
        return f"{self.profile.user.username}: {self.title}"


class Education(models.Model):
    profile = models.ForeignKey(
        JobSeekerProfile, on_delete=models.CASCADE, related_name="education"
    )
    institution = models.CharField(max_length=200)
    degree = models.CharField(max_length=160)
    field_of_study = models.CharField(max_length=160, blank=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-start_date"]
        indexes = [models.Index(fields=["profile", "-start_date"])]

    def clean(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValidationError("Education end date cannot precede start date.")

    def __str__(self):
        return f"{self.degree} at {self.institution}"


class Experience(models.Model):
    profile = models.ForeignKey(
        JobSeekerProfile, on_delete=models.CASCADE, related_name="experience"
    )
    company_name = models.CharField(max_length=200)
    job_title = models.CharField(max_length=160)
    location = models.CharField(max_length=120, blank=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    is_current = models.BooleanField(default=False)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-start_date"]
        indexes = [models.Index(fields=["profile", "-start_date"])]

    def clean(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValidationError("Experience end date cannot precede start date.")
        if self.is_current and self.end_date:
            raise ValidationError("Current experience cannot have an end date.")

    def __str__(self):
        return f"{self.job_title} at {self.company_name}"
