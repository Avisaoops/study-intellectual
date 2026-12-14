
from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept
from apps.ai_tutor.models import AIConversation


class AITutorAccessTests(TestCase):

    def setUp(self):
        self.user1 = User.objects.create_user(
            username='tutor_student_one',
            password='test-password-123'
        )

        self.user2 = User.objects.create_user(
            username='tutor_student_two',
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

        self.home_url = reverse('ai_tutor_home')

    def test_user_can_create_conversation_with_own_concept(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            self.home_url,
            {
                'mode': 'socratic',
                'concept_id': self.concept1.pk
            }
        )

        self.assertEqual(response.status_code, 302)

        self.assertTrue(
            AIConversation.objects.filter(
                user=self.user1,
                concept=self.concept1
            ).exists()
        )

    def test_user_cannot_use_another_users_concept(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            self.home_url,
            {
                'mode': 'socratic',
                'concept_id': self.concept2.pk
            }
        )

        self.assertEqual(response.status_code, 404)

        self.assertFalse(
            AIConversation.objects.filter(user=self.user1).exists()
        )

    def test_user_can_create_general_conversation(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            self.home_url,
            {'mode': 'direct'}
        )

        self.assertEqual(response.status_code, 302)

        conversation = AIConversation.objects.get(user=self.user1)

        self.assertIsNone(conversation.concept)
        self.assertEqual(conversation.mode, 'direct')

    def test_invalid_tutor_mode_is_rejected(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            self.home_url,
            {
                'mode': 'invalid_mode',
                'concept_id': self.concept1.pk
            }
        )

        self.assertEqual(response.status_code, 400)

        self.assertFalse(
            AIConversation.objects.filter(user=self.user1).exists()
        )

    def test_user_cannot_view_another_users_conversation(self):
        conversation = AIConversation.objects.create(
            user=self.user2,
            concept=self.concept2,
            mode='socratic',
            title='Private conversation'
        )

        self.client.force_login(self.user1)

        response = self.client.get(
            reverse(
                'ai_chat',
                kwargs={'conversation_pk': conversation.pk}
            )
        )

        self.assertEqual(response.status_code, 404)
