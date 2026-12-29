from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.courses.models import Course, Topic
from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from .models import PracticeResult, Question, Quiz


class PracticeTests(APITestCase):
    url = "/api/practice/"

    def setUp(self):
        self.user = User.objects.create_user("reader")
        self.client.force_authenticate(self.user)
        course = Course.objects.create(title="Geography", owner=self.user)
        topic = Topic.objects.create(course=course, title="Capitals")
        concept = Concept.objects.create(topic=topic, title="Italy")
        self.card = Flashcard.objects.create(user=self.user, concept=concept,
                                              front="Italy?", back="Rome")
        quiz = Quiz.objects.create(title="Europe", topic=topic)
        self.question = Question.objects.create(quiz=quiz, text="France?", option_a="Paris",
                                                 option_b="Berlin", correct_option="A")

    def send(self, source, mode, value):
        obj = self.card if source == "card" else self.question
        return self.client.post(self.url + "submit/", dict(
            id=obj.pk, source=source, mode=mode, response=value, revision=0), format="json")

    def test_schedule_once(self):
        self.assertEqual(self.send("card", "review", "Good").status_code, 200)
        self.card.refresh_from_db()
        self.assertGreater(self.card.next_review, timezone.now())
        self.assertEqual(self.send("card", "review", "Easy").status_code, 409)
        self.assertEqual(PracticeResult.objects.count(), 1)

    def test_retry(self):
        self.assertFalse(self.send("question", "choice", "B").data["correct"])
        item = self.client.get(self.url).data[-1]
        self.assertTrue(item["mistake"])
        self.assertEqual(item["previous"], "Berlin")
        self.assertTrue(self.send("question", "written", " PARIS! ").data["correct"])
        item = self.client.get(self.url).data[-1]
        self.assertFalse(item["mistake"])
        self.assertEqual(item["hits"], [1, 0])

    def test_extra_practice_preserves_review(self):
        self.assertTrue(self.send("card", "written", "rome.").data["correct"])
        self.assertFalse(self.send("card", "choice", "Madrid").data["correct"])
        self.card.refresh_from_db()
        self.assertEqual(self.card.review_count, 0)

    def test_private(self):
        self.client.force_authenticate(User.objects.create_user("other"))
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.send("card", "review", "Hard").status_code, 404)
        self.assertEqual(self.send("question", "choice", "A").status_code, 404)

    def test_validation(self):
        self.assertEqual(self.send("card", "review", "OK").status_code, 400)
        self.assertEqual(self.send("question", "choice", "D").status_code, 400)
        self.assertFalse(PracticeResult.objects.exists())

    def test_quiz_progress(self):
        result = self.client.post("/api/quiz-attempts/", {
            "quiz": self.question.quiz_id, "score": 100,
            "answers": {str(self.question.pk): "B"}
        }, format="json")
        self.assertEqual(result.status_code, 201)
        self.assertEqual(result.data["score"], 0)
        self.assertTrue(self.client.get(self.url).data[-1]["mistake"])

    def test_original_review_screen(self):
        response = self.client.post(f"/api/flashcards/{self.card.pk}/review/",
                                    {"quality": 1}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(self.client.get(self.url).data[0]["mistake"])
