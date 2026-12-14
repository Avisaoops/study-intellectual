
from datetime import timedelta

from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse
from django.utils import timezone

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept
from apps.flashcards.models import Flashcard


class DashboardTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='student_one',
            password='test-password-123'
        )

        self.other_user = User.objects.create_user(
            username='student_two',
            password='test-password-123'
        )

        self.course = Course.objects.create(
            title='Computer Networks',
            owner=self.user
        )

        self.topic = Topic.objects.create(
            course=self.course,
            title='Transport Layer'
        )

        self.concept = Concept.objects.create(
            topic=self.topic,
            title='TCP',
            definition='Transmission Control Protocol'
        )

    def create_flashcard(self, user, next_review):
        card = Flashcard.objects.create(
            user=user,
            concept=self.concept,
            front='What is TCP?',
            back='A reliable transport protocol.'
        )

        Flashcard.objects.filter(pk=card.pk).update(
            next_review=next_review
        )

        return card

    def test_dashboard_requires_login(self):
        response = self.client.get(reverse('dashboard'))

        self.assertEqual(response.status_code, 302)

    def test_dashboard_shows_only_due_flashcards_of_current_user(self):
        now = timezone.now()

        self.create_flashcard(
            self.user,
            now - timedelta(minutes=5)
        )

        self.create_flashcard(
            self.user,
            now + timedelta(days=2)
        )

        self.create_flashcard(
            self.other_user,
            now - timedelta(minutes=5)
        )

        self.client.force_login(self.user)

        response = self.client.get(reverse('dashboard'))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context['pending_flashcards'], 1)
