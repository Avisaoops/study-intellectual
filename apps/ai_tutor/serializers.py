from rest_framework import serializers
from apps.flashcards.models import Flashcard
from .models import AIConversation, AIMessage


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ["id", "conversation", "sender", "content", "created_at"]
        read_only_fields = ["id", "conversation", "sender", "created_at"]


class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)
    concept_title = serializers.CharField(
        source="concept.title", read_only=True, default=None
    )

    class Meta:
        model = AIConversation
        fields = [
            "id",
            "concept",
            "concept_title",
            "mode",
            "title",
            "messages",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "title", "messages", "created_at", "updated_at"]