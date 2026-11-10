from django.db import models
from django.contrib.auth.models import User
from apps.knowledge.models import Concept

class AIConversation(models.Model):
    MODE_CHOICES = [
        ('socratic', 'Socratic Mode (Guiding Questions)'),
        ('direct', 'Direct Answer'),
        ('practice', 'Practice Question Generator'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='ai_conversations')
    concept = models.ForeignKey(Concept, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_conversations')
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default='socratic')
    title = models.CharField(max_length=200, default='Tutoring Session')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} ({self.get_mode_display()})"

class AIMessage(models.Model):
    SENDER_CHOICES = [
        ('user', 'User'),
        ('ai', 'AI Tutor'),
    ]

    conversation = models.ForeignKey(AIConversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.CharField(max_length=10, choices=SENDER_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"[{self.sender}] {self.content[:50]}"