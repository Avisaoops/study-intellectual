from datetime import datetime, timedelta, timezone

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from apps.courses.models import Course, Topic
from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from apps.quizzes.models import PracticeResult, Quiz, QuizAttempt, Question
from .models import FocusSession


class InsightsTests(APITestCase):
    url = "/api/insights/?tz=Asia/Tehran"

    def setUp(self):
        self.user = User.objects.create_user("river")
        self.client.force_authenticate(self.user)
        self.course = Course.objects.create(title="Music", owner=self.user)
        topic = Topic.objects.create(course=self.course, title="Chords")
        concept = Concept.objects.create(topic=topic, title="Major")
        self.card = Flashcard.objects.create(user=self.user, concept=concept, front="Q", back="A")
        self.stamp = datetime(2026, 6, 1, 21, 0, tzinfo=timezone.utc)

    def review(self, hours, correct=True):
        result = PracticeResult.objects.create(user=self.user, card=self.card,
            correct=correct, mode="review", response="private text")
        PracticeResult.objects.filter(pk=result.pk).update(created=self.stamp + timedelta(hours=hours))

    def test_timezone_and_breaks(self):
        for mode in ("focus", "short_break"):
            row = FocusSession.objects.create(user=self.user, mode=mode, duration_minutes=25)
            FocusSession.objects.filter(pk=row.pk).update(completed_at=self.stamp)
        day = self.client.get(self.url).data["days"]["2026-06-02"]
        self.assertEqual((day["sessions"], day["minutes"], day["hours"][0]), (1, 25, 25))
        self.assertEqual(self.client.get("/api/insights/?tz=Invalid").status_code, 400)

    def test_delayed_recall(self):
        self.review(0)
        self.review(2)
        self.review(26, False)
        self.review(50)
        response = self.client.get(self.url)
        self.assertNotContains(response, "private text")
        days = response.data["days"].values()
        self.assertEqual(sum(d["delayed"] for d in days), 2)
        self.assertEqual(sum(d["recalled"] for d in days), 1)

    def test_delete_sources(self):
        self.review(0)
        self.review(25)
        quiz = Quiz.objects.create(course=self.course, title="Basics")
        q = Question.objects.create(quiz=quiz, text="Q", correct_option="A", option_a="a", option_b="b")
        PracticeResult.objects.create(user=self.user, question=q, mode="choice", correct=True, response="a")
        QuizAttempt.objects.create(user=self.user, quiz=quiz, completed=True, score=75)
        self.course.delete()
        days = self.client.get(self.url).data["days"].values()
        self.assertEqual(sum(d["answers"] for d in days), 3)
        self.assertEqual(sum(d["recalled"] for d in days), 1)
        self.assertEqual(sum(d["scores"] for d in days), 75)
        self.assertFalse(PracticeResult.objects.exclude(response="").exists())
        self.assertEqual(self.client.get("/api/quiz-attempts/").data[0]["quiz_title"], "Deleted quiz")
        self.assertEqual(self.client.get("/api/practice/").data, [])
        self.user.delete()
        self.assertFalse(PracticeResult.objects.exists())

    def test_private(self):
        self.review(0)
        self.client.force_authenticate(User.objects.create_user("other"))
        self.assertFalse(self.client.get(self.url).data["days"])
        self.client.force_authenticate(None)
        self.assertIn(self.client.get(self.url).status_code, (401, 403))
