from django.db import models
from django.contrib.auth.models import User

class Course(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='courses')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title

class Topic(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='topics')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'created_at']

    def __str__(self):
        return f"{self.course.title} — {self.title}"

class Document(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE)
    title = models.CharField(max_length=180)
    folder = models.CharField(max_length=80, blank=True)
    notes = models.TextField(blank=True, max_length=50000)
    color = models.CharField(max_length=10, choices=[
        (key, key.title()) for key in ("theme", "sage", "clay", "blue", "plum")
    ], default="theme")
    bookmarked = models.BooleanField(default=False)
    progress = models.PositiveSmallIntegerField(default=0)
    attachment = models.FileField(upload_to="library/%Y/%m/", blank=True, max_length=255)
    updated_at = models.DateTimeField(auto_now=True)


from django.db import transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver


@receiver(post_delete, sender=Document)
def remove_attachment(sender, instance, **kwargs):
    file = instance.attachment
    if file:
        transaction.on_commit(lambda: file.storage.delete(file.name))
