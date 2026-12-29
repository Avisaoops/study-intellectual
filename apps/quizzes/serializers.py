
from django.utils import timezone

from rest_framework import serializers

from apps.flashcards.models import Flashcard

from .models import Question, Quiz, QuizAttempt


class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question

        fields = [
            "id",
            "quiz",
            "text",
            "question_type",
            "option_a",
            "option_b",
            "option_c",
            "option_d",
            "correct_option",
            "explanation",
            "hint",
        ]

    def validate(self, attrs):
        instance = Question(**attrs)
        instance.clean()

        attrs["correct_option"] = instance.correct_option

        return attrs


class QuizSerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(
        many=True,
        read_only=True
    )

    topic_title = serializers.CharField(
        source="topic.title",
        read_only=True,
        default=None
    )

    course_title = serializers.CharField(
        source="course.title",
        read_only=True,
        default=None
    )

    class Meta:
        model = Quiz

        fields = [
            "id",
            "title",
            "course",
            "course_title",
            "topic",
            "topic_title",
            "concept",
            "questions",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
        ]


class QuizAttemptSerializer(serializers.ModelSerializer):
    quiz = serializers.PrimaryKeyRelatedField(queryset=Quiz.objects.all())
    quiz_title = serializers.CharField(
        source="quiz.title",
        default="Deleted quiz",
        read_only=True
    )

    class Meta:
        model = QuizAttempt

        fields = [
            "id",
            "quiz",
            "quiz_title",
            "score",
            "completed",
            "started_at",
            "completed_at",
        ]

        read_only_fields = [
            "id",
            "started_at",
        ]

    def create(self, validated_data):
        if (
            validated_data.get("completed")
            and not validated_data.get("completed_at")
        ):
            validated_data["completed_at"] = timezone.now()

        return super().create(validated_data)


class FlashcardSerializer(serializers.ModelSerializer):
    concept_title = serializers.CharField(
        source="concept.title",
        read_only=True,
        default=None
    )

    class Meta:
        model = Flashcard

        fields = [
            "id",
            "concept",
            "concept_title",
            "front",
            "back",
            "last_rating",
            "review_count",
            "next_review",
            "repetitions",
            "interval_days",
            "ease_factor",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "last_rating",
            "review_count",
            "next_review",
            "repetitions",
            "interval_days",
            "ease_factor",
            "created_at",
        ]
