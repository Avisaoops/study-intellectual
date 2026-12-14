from django.db import models
from django.contrib.auth.models import User
from apps.courses.models import Course
from django.conf import settings
from django.db import models

class Progress(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='progress_records')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='progress_records', null=True, blank=True)
    understanding = models.FloatField(default=0.0)
    recall = models.FloatField(default=0.0)
    application = models.FloatField(default=0.0)
    exam_readiness = models.FloatField(default=0.0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Progress for {self.user.username} — Readiness: {self.exam_readiness:.1f}%"


class FocusSession(models.Model):
    MODE_CHOICES = [
        ("focus", "Focus"),
        ("short_break", "Short Break"),
        ("long_break", "Long Break"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="focus_sessions",
    )
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default="focus")
    duration_minutes = models.PositiveIntegerField(default=25)
    label = models.CharField(max_length=120, blank=True, default="")
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-completed_at"]

    def __str__(self):
        return f"{self.user} - {self.mode} ({self.duration_minutes}m)"