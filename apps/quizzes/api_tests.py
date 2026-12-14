from datetime import timedelta
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from apps.courses.models import Course, Topic
from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from .models import Question, Quiz, QuizAttempt


class Phase6QuizzesAndFlashcardsAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="student1", password="strong-password-123"
        )
        self.other_user = User.objects.create_user(
            username="student2", password="strong-password-123"
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.course = Course.objects.create(
            owner=self.user, title="Operating Systems"
        )
        self.topic = Topic.objects.create(
            course=self.course, title="Concurrency & Deadlocks"
        )
        self.concept = Concept.objects.create(
            topic=self.topic, title="Coffman Conditions"
        )
        self.quiz = Quiz.objects.create(
            title="Deadlock Basics", course=self.course, topic=self.topic
        )
        self.question = Question.objects.create(
            quiz=self.quiz,
            text="Which condition is NOT one of the 4 Coffman conditions?",
            question_type="single",
            option_a="Mutual exclusion",
            option_b="Hold and wait",
            option_c="Priority inversion",
            option_d="Circular wait",
            correct_option="C",
            explanation="Priority inversion is a scheduling issue, not a Coffman deadlock condition.",
        )

    def test_list_quizzes_and_submit_attempt(self):
        res = self.client.get("/api/quizzes/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(len(res.data[0]["questions"]), 1)

        attempt_res = self.client.post(
            "/api/quiz-attempts/",
            {"quiz": self.quiz.id, "score": 100.0, "completed": True},
            format="json",
        )
        self.assertEqual(attempt_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(QuizAttempt.objects.filter(user=self.user).count(), 1)
        self.assertIsNotNone(QuizAttempt.objects.get(id=attempt_res.data["id"]).completed_at)

    def test_question_creation_validates_clean(self):
        bad_res = self.client.post(
            "/api/questions/",
            {
                "quiz": self.quiz.id,
                "text": "Bad question",
                "question_type": "true_false",
                "option_a": "True",
                "option_b": "False",
                "option_c": "Extra option not allowed for true/false",
                "correct_option": "A",
            },
            format="json",
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_flashcard_create_due_filter_and_sm2_review(self):
        card = Flashcard.objects.create(
            user=self.user,
            concept=self.concept,
            front="What is circular wait?",
            back="A closed chain of processes each waiting for a resource held by the next.",
        )
        future_card = Flashcard.objects.create(
            user=self.user,
            concept=self.concept,
            front="Future card",
            back="Not due yet",
        )

        Flashcard.objects.filter(id=future_card.id).update(
            next_review=timezone.now() + timedelta(days=5)
        )

        due_res = self.client.get("/api/flashcards/?due=true")
        self.assertEqual(due_res.status_code, status.HTTP_200_OK)
        due_ids = [item["id"] for item in due_res.data]
        self.assertIn(card.id, due_ids)
        self.assertNotIn(future_card.id, due_ids)

        review_res = self.client.post(
            f"/api/flashcards/{card.id}/review/",
            {"quality": 4},
            format="json",
        )
        self.assertEqual(review_res.status_code, status.HTTP_200_OK)
        self.assertEqual(review_res.data["repetitions"], 1)
        self.assertEqual(review_res.data["interval_days"], 1)
        self.assertEqual(review_res.data["review_count"], 1)
        self.assertEqual(review_res.data["last_rating"], "good")

    def test_user_isolation_for_flashcards(self):
        other_card = Flashcard.objects.create(
            user=self.other_user,
            concept=self.concept,
            front="Private prompt",
            back="Private answer",
        )
        res = self.client.get("/api/flashcards/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = [item["id"] for item in res.data]
        self.assertNotIn(other_card.id, ids)