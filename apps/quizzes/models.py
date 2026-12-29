from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import models
from django.dispatch import receiver
from django.db.models.signals import pre_delete
from django.utils import timezone

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept

class Quiz(models.Model):
    title = models.CharField(max_length=200)
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='quizzes',
        null=True,
        blank=True
    )
    topic = models.ForeignKey(
        Topic,
        on_delete=models.CASCADE,
        related_name='quizzes',
        null=True,
        blank=True
    )
    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name='quizzes',
        null=True,
        blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


class Question(models.Model):
    QUESTION_TYPES = [
        ('single', 'Single Choice'),
        ('true_false', 'True / False'),
    ]

    quiz = models.ForeignKey(
        Quiz,
        on_delete=models.CASCADE,
        related_name='questions'
    )
    text = models.TextField()
    question_type = models.CharField(
        max_length=20,
        choices=QUESTION_TYPES,
        default='single'
    )
    option_a = models.CharField(max_length=255)
    option_b = models.CharField(max_length=255)
    option_c = models.CharField(max_length=255, blank=True)
    option_d = models.CharField(max_length=255, blank=True)
    correct_option = models.CharField(
        max_length=1,
        help_text="Enter A, B, C, or D"
    )
    explanation = models.TextField(
    blank=True,
    help_text="Explanation shown after answering"
    )
    hint = models.CharField(max_length=255, blank=True)

    def clean(self):
        super().clean()

        errors = {}

        # Normalize the correct answer
        correct_option = (self.correct_option or '').strip().upper()

        # Question text must not be empty
        if not (self.text or '').strip():
            errors['text'] = 'Question text cannot be empty.'

        if self.question_type == 'single':

            available_options = {
                'A': self.option_a,
                'B': self.option_b,
                'C': self.option_c,
                'D': self.option_d,
            }

            # Single-choice questions need at least A and B
            for field in ('option_a', 'option_b'):
                if not (getattr(self, field) or '').strip():
                    errors[field] = 'This option is required.'

            # Correct answer must refer to an existing option
            if correct_option not in available_options:
                errors['correct_option'] = (
                    'Correct option must be A, B, C, or D.'
                )
            elif not (available_options[correct_option] or '').strip():
                errors['correct_option'] = (
                    'The correct option must have a non-empty value.'
                )

        elif self.question_type == 'true_false':

            # True/False questions use only A and B
            for field in ('option_a', 'option_b'):
                if not (getattr(self, field) or '').strip():
                    errors[field] = 'This option is required.'

            for field in ('option_c', 'option_d'):
                if (getattr(self, field) or '').strip():
                    errors[field] = (
                        'True/False questions cannot have options C or D.'
                    )

            if correct_option not in ('A', 'B'):
                errors['correct_option'] = (
                    'Correct option for True/False must be A or B.'
                )

        else:
            errors['question_type'] = 'Invalid question type.'

        if errors:
            raise ValidationError(errors)

        self.correct_option = correct_option

    def __str__(self):
        return self.text[:50]


class QuizAttempt(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='quiz_attempts'
    )
    quiz = models.ForeignKey(
        Quiz,
        on_delete=models.SET_NULL, null=True,
        related_name='attempts'
    )
    score = models.FloatField(default=0.0)
    completed = models.BooleanField(default=False)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.user.username} — {self.quiz.title if self.quiz_id else 'Deleted quiz'} ({self.score}%)"





class PracticeResult(models.Model):
    """One scored response, tied to the learner and the original item."""
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    card = models.ForeignKey("flashcards.Flashcard", null=True, on_delete=models.SET_NULL)
    question = models.ForeignKey(Question, null=True, on_delete=models.SET_NULL)
    archived_key = models.CharField(max_length=32, blank=True)
    archived_topic = models.CharField(max_length=420, blank=True)
    mode = models.CharField(max_length=12)
    correct = models.BooleanField()
    response = models.TextField(blank=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-pk"]
        constraints = [models.CheckConstraint(
            condition=(models.Q(card__isnull=False, question__isnull=True) |
                       models.Q(card__isnull=True, question__isnull=False) |
                       (models.Q(card__isnull=True, question__isnull=True) & ~models.Q(archived_key=""))),
            name="practice_source_or_archive",
        )]


def topic_label(topic, course):
    return f"{topic.course.title} · {topic.title}" if topic else f"{course.title} · General"


@receiver(pre_delete, sender="flashcards.Flashcard")
@receiver(pre_delete, sender=Question)
def archive_results(sender, instance, using, **kwargs):
    # The collector clears the FK after pre_delete, inside the same transaction.
    if sender is Question:
        quiz = instance.quiz
        topic = quiz.topic or (quiz.concept.topic if quiz.concept_id else None)
        label = topic_label(topic, quiz.course) if topic or quiz.course_id else "Deleted quiz"
        lookup = {"question_id": instance.pk}
        key = f"q{instance.pk}"
    else:
        label = topic_label(instance.concept.topic, None)
        lookup = {"card_id": instance.pk}
        key = f"f{instance.pk}"
    PracticeResult.objects.using(using).filter(**lookup).update(
        response="", archived_key=key, archived_topic=label)
