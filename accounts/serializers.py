from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from .models import (
    CompanyProfile,
    Education,
    Experience,
    JobSeekerProfile,
    Resume,
)

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "role")
        read_only_fields = ("id", "username", "role")


class RegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ("username", "email", "password", "password_confirm", "role")

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )
        if attrs["role"] not in {"seeker", "employer"}:
            raise serializers.ValidationError(
                {"role": "Role must be seeker or employer."}
            )
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        if user.role == "seeker":
            JobSeekerProfile.objects.create(user=user)
        else:
            CompanyProfile.objects.create(user=user, company_name=user.username)
        return user


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )

        try:
            user_id = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError({"token": "Invalid or expired reset link."})

        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError({"token": "Invalid or expired reset link."})

        try:
            password_validation.validate_password(attrs["password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        attrs["user"] = user
        return attrs

    def save(self, **kwargs):
        user = self.validated_data["user"]
        user.set_password(self.validated_data["password"])
        user.save(update_fields=["password"])
        return user


class PhoneVerificationStartSerializer(serializers.Serializer):
    phone = serializers.RegexField(
        regex=r"^\+[1-9]\d{7,14}$",
        error_messages={"invalid": "Enter a phone number in international E.164 format."},
    )


class PhoneVerificationCheckSerializer(PhoneVerificationStartSerializer):
    code = serializers.RegexField(regex=r"^\d{4,10}$")


class JobSeekerProfileSerializer(serializers.ModelSerializer):
    phone = serializers.RegexField(
        regex=r"^\+[1-9]\d{7,14}$",
        required=False,
        allow_blank=True,
        error_messages={"invalid": "Enter a phone number in international E.164 format."},
    )
    phone_verified = serializers.BooleanField(read_only=True)

    class Meta:
        model = JobSeekerProfile
        fields = "__all__"
        read_only_fields = ("id", "user", "created_at", "updated_at")

    def update(self, instance, validated_data):
        new_phone = validated_data.get("phone", instance.phone)
        if new_phone != instance.phone:
            instance.phone_verified = False
        return super().update(instance, validated_data)


class CompanyProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyProfile
        fields = "__all__"
        read_only_fields = ("id", "user", "created_at", "updated_at")


class ResumeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = "__all__"
        read_only_fields = ("id", "profile", "created_at", "updated_at")


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        fields = "__all__"
        read_only_fields = ("id", "profile")

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot precede start date."})
        return attrs


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = "__all__"
        read_only_fields = ("id", "profile")

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        is_current = attrs.get("is_current", getattr(self.instance, "is_current", False))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot precede start date."})
        if is_current and end_date:
            raise serializers.ValidationError({"end_date": "Current experience cannot have an end date."})
        return attrs


class ApplicantProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    education = EducationSerializer(many=True, read_only=True)
    experience = ExperienceSerializer(many=True, read_only=True)

    class Meta:
        model = JobSeekerProfile
        fields = (
            "id",
            "user",
            "headline",
            "summary",
            "phone",
            "location",
            "website",
            "skills",
            "education",
            "experience",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields
