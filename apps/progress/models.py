from django.db import models
from django.contrib.auth.models import User
from apps.courses.models import Course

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