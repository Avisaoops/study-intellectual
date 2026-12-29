# apps/quizzes/api_urls.py
from .practice import practice, submit
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .api_views import (
    FlashcardViewSet,
    QuestionViewSet,
    QuizAttemptViewSet,
    QuizViewSet,
)

router = DefaultRouter()
router.register(r"quizzes", QuizViewSet, basename="api-quiz")
router.register(r"questions", QuestionViewSet, basename="api-question")
router.register(r"quiz-attempts", QuizAttemptViewSet, basename="api-quiz-attempt")
router.register(r"flashcards", FlashcardViewSet, basename="api-flashcard")

urlpatterns = [
    path("practice/", practice),
    path("practice/submit/", submit),
    path("", include(router.urls)),
]