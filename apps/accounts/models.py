from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver

class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    daily_goal = models.PositiveIntegerField(default=5, help_text="Daily review/concept goal")
    default_tutor_mode = models.CharField(
        max_length=20, 
        choices=[('socratic', 'Socratic'), ('direct', 'Direct'), ('practice', 'Practice')], 
        default='socratic'
    )
    dark_mode = models.BooleanField(default=False)

    def __str__(self):
        return f"Profile: {self.user.username}"

@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        UserProfile.objects.create(user=instance)

@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    if hasattr(instance, 'profile'):
        instance.profile.save()

class Workspace(models.Model):
    """Planner and personal preferences for the Study Grove client."""
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    display_name = models.CharField(max_length=80, blank=True)
    university = models.CharField(max_length=150, blank=True)
    major = models.CharField(max_length=120, blank=True)
    semester = models.PositiveSmallIntegerField(null=True, blank=True)
    avatar = models.TextField(blank=True)
    preferred_time = models.TimeField(null=True, blank=True)
    goal = models.PositiveSmallIntegerField(default=60)
    theme = models.CharField(max_length=16, default="Botanical")
    dark = models.BooleanField(default=False)
    onboarded = models.BooleanField(default=False)
    tasks = models.JSONField(default=list)
    exams = models.JSONField(default=list)
    interests = models.JSONField(default=list, blank=True)
    learning_goal = models.CharField(max_length=140, blank=True)
    paths = models.JSONField(default=list, blank=True)
    # Monday through Sunday. An empty list follows the daily focus goal.
    availability = models.JSONField(default=list, blank=True)
    preferences = models.JSONField(default=dict, blank=True)
