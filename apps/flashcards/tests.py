
from datetime import timedelta

from django.test import TestCase
from django.contrib.auth.models import User
from django.utils import timezone
from django.urls import reverse

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept
from apps.flashcards.models import Flashcard


class FlashcardReviewTests(TestCase):

    def setUp(self):
        self.user1 = User.objects.create_user(
            username='flashcard_student_one',
            password='test-password-123'
        )

        self.user2 = User.objects.create_user(
            username='flashcard_student_two',
            password='test-password-123'
        )

        self.course1 = Course.objects.create(
            title='Computer Networks',
            owner=self.user1
        )

        self.topic1 = Topic.objects.create(
            course=self.course1,
            title='Transport Layer'
        )

        self.concept1 = Concept.objects.create(
            topic=self.topic1,
            title='TCP',
            definition='Transmission Control Protocol'
        )

        self.course2 = Course.objects.create(
            title='Operating Systems',
            owner=self.user2
        )

        self.topic2 = Topic.objects.create(
            course=self.course2,
            title='Process Management'
        )

        self.concept2 = Concept.objects.create(
            topic=self.topic2,
            title='Process',
            definition='A program in execution.'
        )

        self.review_url = reverse('flashcard_review')

    def test_due_flashcard_is_displayed(self):
        card = Flashcard.objects.create(
            user=self.user1,
            concept=self.concept1,
            front='What is TCP?',
            back='Transmission Control Protocol'
        )

        self.client.force_login(self.user1)

        response = self.client.get(self.review_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context['card'].pk, card.pk)

    
    def test_future_flashcard_is_not_displayed(self):
        card = Flashcard.objects.create(
            user=self.user1,
            concept=self.concept1,
            front='Future card',
            back='Answer'
        )

        # Set the review time after creating the card.
        future_time = timezone.now() + timedelta(days=2)

        Flashcard.objects.filter(pk=card.pk).update(
            next_review=future_time
        )

        self.client.force_login(self.user1)

        response = self.client.get(self.review_url)

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.context['card'])

    def test_again_rating_schedules_review_after_ten_minutes(self):
        card = Flashcard.objects.create(
            user=self.user1,
            concept=self.concept1,
            front='Question',
            back='Answer'
        )

        self.client.force_login(self.user1)

        before_review = timezone.now()

        response = self.client.post(
            self.review_url,
            {'rating': 'again'}
        )

        card.refresh_from_db()

        self.assertEqual(response.status_code, 302)
        self.assertEqual(card.last_rating, 'again')
        self.assertEqual(card.review_count, 1)
        self.assertGreaterEqual(
            card.next_review,
            before_review + timedelta(minutes=10)
        )

    def test_user_cannot_review_another_users_card(self):
        card = Flashcard.objects.create(
            user=self.user2,
            concept=self.concept2,
            front='Private question',
            back='Private answer'
        )

        self.client.force_login(self.user1)

        self.client.post(
            self.review_url,
            {'rating': 'easy'}
        )

        card.refresh_from_db()

        self.assertEqual(card.review_count, 0)
        self.assertEqual(card.last_rating, 'again')

    def test_no_due_flashcards_returns_empty_card(self):
        self.client.force_login(self.user1)

        response = self.client.get(self.review_url)

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.context['card'])
