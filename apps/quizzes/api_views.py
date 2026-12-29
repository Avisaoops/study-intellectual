
from django.utils import timezone
from django.db import transaction
from .models import PracticeResult
from .practice import questions

from rest_framework import (
    permissions,
    serializers,
    status,
    viewsets,
)

from rest_framework.decorators import action
from rest_framework.response import Response

from apps.flashcards.models import Flashcard

from .models import Question, Quiz, QuizAttempt

from .serializers import (
    FlashcardSerializer,
    QuestionSerializer,
    QuizAttemptSerializer,
    QuizSerializer,
)


class QuizViewSet(viewsets.ModelViewSet):
    serializer_class = QuizSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        qs = (
            Quiz.objects.filter(course__owner=user)
            | Quiz.objects.filter(topic__course__owner=user)
            | Quiz.objects.filter(
                concept__topic__course__owner=user
            )
        )

        qs = (
            qs.distinct()
            .select_related("course", "topic", "concept")
            .prefetch_related("questions")
        )

        topic_id = self.request.query_params.get("topic")

        if topic_id:
            qs = qs.filter(topic_id=topic_id)

        return qs


class QuestionViewSet(viewsets.ModelViewSet):
    serializer_class = QuestionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        return (
            Question.objects.filter(quiz__course__owner=user)
            | Question.objects.filter(
                quiz__topic__course__owner=user
            )
            | Question.objects.filter(
                quiz__concept__topic__course__owner=user
            )
        ).distinct()

    def perform_create(self, serializer):
        quiz = serializer.validated_data["quiz"]

        owner = (
            (quiz.course and quiz.course.owner)
            or (
                quiz.topic
                and quiz.topic.course.owner
            )
            or (
                quiz.concept
                and quiz.concept.topic.course.owner
            )
        )

        if owner != self.request.user:
            raise serializers.ValidationError(
                "You do not own this quiz."
            )

        serializer.save()


class QuizAttemptViewSet(viewsets.ModelViewSet):
    serializer_class = QuizAttemptSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            QuizAttempt.objects
            .filter(user=self.request.user)
            .select_related("quiz")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        answers = self.request.data.get("answers")
        if answers is None:
            serializer.save(user=self.request.user)
            return
        quiz = serializer.validated_data["quiz"]
        items = list(questions(self.request.user).filter(quiz=quiz))
        if not items or not isinstance(answers, dict):
            raise serializers.ValidationError("Choose a quiz and answer every question.")
        results = []
        for item in items:
            key = answers.get(str(item.pk))
            if key not in ("A", "B", "C", "D") or not getattr(item, "option_" + key.lower()):
                raise serializers.ValidationError("Choose a valid answer for every question.")
            results.append(PracticeResult(
                user=self.request.user, question=item, mode="choice",
                response=getattr(item, "option_" + key.lower()), correct=key == item.correct_option,
            ))
        score = round(100 * sum(r.correct for r in results) / len(results), 1)
        serializer.save(user=self.request.user, score=score, completed=True)
        PracticeResult.objects.bulk_create(results)


class FlashcardViewSet(viewsets.ModelViewSet):
    serializer_class = FlashcardSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            Flashcard.objects
            .filter(
                user=self.request.user,
                next_review__lte=timezone.now()
            )
            .select_related("concept")
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def review(self, request, pk=None):
        from django.shortcuts import get_object_or_404
        card = get_object_or_404(Flashcard.objects.select_for_update(), pk=pk,
                                 user=request.user, next_review__lte=timezone.now())

        quality = request.data.get("quality", 4)

        try:
            quality = int(quality)
        except (TypeError, ValueError):
            return Response(
                {
                    "detail": (
                        "Quality must be an integer "
                        "between 0 and 5."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if not 0 <= quality <= 5:
            return Response(
                {
                    "detail": (
                        "Quality must be between 0 and 5."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        card.apply_sm2_rating(quality)
        PracticeResult.objects.create(user=request.user, card=card, mode="review",
                                      response=card.last_rating.title(), correct=quality >= 3)

        return Response(
            FlashcardSerializer(card).data,
            status=status.HTTP_200_OK
        )
