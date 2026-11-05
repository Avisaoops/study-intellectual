from django.db import models
from django.contrib.auth.models import User
from apps.knowledge.models import Concept

class Flashcard(models.Model):
    RATING_CHOICES = [
        ('again', 'Again'),
        ('hard', 'Hard'),
        ('good', 'Good'),
        ('easy', 'Easy'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='flashcards')
    concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='flashcards')
    front = models.TextField(help_text="Question or prompt")
    back = models.TextField(help_text="Answer or explanation")
    last_rating = models.CharField(max_length=20, choices=RATING_CHOICES, default='again')
    review_count = models.PositiveIntegerField(default=0)
    next_review = models.DateTimeField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Flashcard: {self.concept.title}"