from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from apps.courses.models import Course, Topic
from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from apps.quizzes.models import Question, Quiz
from .models import AIConversation


class Phase7AITutorAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="tutor_student1", password="strong-password-123"
        )
        self.other_user = User.objects.create_user(
            username="tutor_student2", password="strong-password-123"
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.course = Course.objects.create(
            owner=self.user, title="Operating Systems"
        )
        self.topic = Topic.objects.create(
            course=self.course, title="Memory Management"
        )
        self.concept = Concept.objects.create(
            topic=self.topic,
            title="Paging & Page Tables",
            definition="Maps virtual page numbers to physical frame numbers.",
        )
        self.quiz = Quiz.objects.create(
            title="Memory Check", course=self.course, topic=self.topic
        )

    def test_create_conversation_send_message_and_generate_outputs(self):
        create_res = self.client.post(
            "/api/ai-tutor/conversations/",
            {"mode": "socratic", "concept": self.concept.id},
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        conv_id = create_res.data["id"]
        self.assertEqual(len(create_res.data["messages"]), 1)
        self.assertEqual(create_res.data["messages"][0]["sender"], "ai")

        msg_res = self.client.post(
            f"/api/ai-tutor/conversations/{conv_id}/message/",
            {"prompt": "How does a TLB reduce page table lookups?"},
            format="json",
        )
        self.assertEqual(msg_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(msg_res.data["user_message"]["sender"], "user")
        self.assertEqual(msg_res.data["ai_message"]["sender"], "ai")

        card_res = self.client.post(
            f"/api/ai-tutor/conversations/{conv_id}/generate-flashcard/",
            {"concept_id": self.concept.id},
            format="json",
        )
        self.assertEqual(card_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(card_res.data["front"], msg_res.data["user_message"]["content"])
        self.assertEqual(card_res.data["back"], self.concept.definition)
        self.assertEqual(Flashcard.objects.filter(user=self.user).count(), 1)

        q_res = self.client.post(
            f"/api/ai-tutor/conversations/{conv_id}/generate-question/",
            {"quiz_id": self.quiz.id},
            format="json",
        )
        self.assertEqual(q_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Question.objects.filter(quiz=self.quiz).count(), 1)
        self.assertEqual(q_res.data["correct_option"], "A")

    def test_empty_prompt_rejected(self):
        conv = AIConversation.objects.create(
            user=self.user, concept=self.concept, mode="direct", title="Test"
        )
        res = self.client.post(
            f"/api/ai-tutor/conversations/{conv.id}/message/",
            {"prompt": "   "},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_isolation_for_conversations_concepts_and_quizzes(self):
        other_course = Course.objects.create(
            owner=self.other_user, title="Other Course"
        )
        other_topic = Topic.objects.create(
            course=other_course, title="Other Topic"
        )
        other_concept = Concept.objects.create(
            topic=other_topic, title="Private Concept"
        )
        other_quiz = Quiz.objects.create(
            title="Private Quiz", course=other_course, topic=other_topic
        )
        other_conv = AIConversation.objects.create(
            user=self.other_user, concept=other_concept, mode="socratic", title="Other"
        )

        # Cannot create conversation on unowned concept
        res_concept = self.client.post(
            "/api/ai-tutor/conversations/",
            {"mode": "direct", "concept": other_concept.id},
            format="json",
        )
        self.assertEqual(res_concept.status_code, status.HTTP_400_BAD_REQUEST)

        # Cannot read or post into another user's conversation
        res_conv = self.client.post(
            f"/api/ai-tutor/conversations/{other_conv.id}/message/",
            {"prompt": "Hello"},
            format="json",
        )
        self.assertEqual(res_conv.status_code, status.HTTP_404_NOT_FOUND)

        # Cannot generate question into another user's quiz
        own_conv = AIConversation.objects.create(
            user=self.user, concept=self.concept, mode="practice", title="Own"
        )
        res_quiz = self.client.post(
            f"/api/ai-tutor/conversations/{own_conv.id}/generate-question/",
            {"quiz_id": other_quiz.id},
            format="json",
        )
        self.assertEqual(res_quiz.status_code, status.HTTP_404_NOT_FOUND)

    def test_general_chat_flashcard_requires_concept_and_uses_prompt(self):
        chat = AIConversation.objects.create(user=self.user, title="General")
        url = f"/api/ai-tutor/conversations/{chat.id}/generate-flashcard/"
        self.assertEqual(self.client.post(url, {}).status_code, status.HTTP_400_BAD_REQUEST)
        response = self.client.post(
            url, {"concept_id": self.concept.id, "prompt": "Explain paging."}
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["front"], "Explain paging.")
        self.assertEqual(response.data["concept"], self.concept.id)
