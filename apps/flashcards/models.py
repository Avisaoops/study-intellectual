
from datetime import timedelta

from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone

from apps.knowledge.models import Concept


class Flashcard(models.Model):
    RATING_CHOICES = [
        ('again', 'Again'),
        ('hard', 'Hard'),
        ('good', 'Good'),
        ('easy', 'Easy'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='flashcards'
    )

    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name='flashcards'
    )

    front = models.TextField(help_text="Question or prompt")
    back = models.TextField(help_text="Answer or explanation")

    last_rating = models.CharField(
        max_length=20,
        choices=RATING_CHOICES,
        default='again'
    )

    review_count = models.PositiveIntegerField(default=0)

    # Existing review scheduling field
    next_review = models.DateTimeField(auto_now_add=True)

    # SM-2 scheduling fields
    repetitions = models.PositiveIntegerField(default=0)
    interval_days = models.PositiveIntegerField(default=0)
    ease_factor = models.FloatField(default=2.5)

    created_at = models.DateTimeField(auto_now_add=True)

    def apply_sm2_rating(self, quality: int) -> None:
        """
        Apply SM-2 scheduling using a quality value from 0 to 5.
        """

        q = max(0, min(5, int(quality)))

        if q < 3:
            self.repetitions = 0
            self.interval_days = 1
        else:
            if self.repetitions == 0:
                self.interval_days = 1
            elif self.repetitions == 1:
                self.interval_days = 6
            else:
                self.interval_days = max(
                    1,
                    round(self.interval_days * self.ease_factor)
                )

            self.repetitions += 1

        next_ef = self.ease_factor + (
            0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)
        )

        self.ease_factor = max(1.3, round(next_ef, 2))

        rating_map = {
            0: 'again',
            1: 'again',
            2: 'again',
            3: 'hard',
            4: 'good',
            5: 'easy',
        }

        self.last_rating = rating_map[q]
        self.review_count += 1

        self.next_review = (
            timezone.now() + timedelta(days=self.interval_days)
        )

        self.save(
            update_fields=[
                'repetitions',
                'interval_days',
                'ease_factor',
                'last_rating',
                'review_count',
                'next_review',
            ]
        )

    def __str__(self):
        return f"Flashcard: {self.concept.title}"
