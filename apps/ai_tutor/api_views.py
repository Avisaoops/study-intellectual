from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from .models import AIConversation, AIMessage
from .serializers import AIConversationSerializer, AIMessageSerializer
from .services.ai_service import AIService


class AIConversationViewSet(viewsets.ModelViewSet):
    serializer_class = AIConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            AIConversation.objects.filter(user=self.request.user)
            .select_related("concept")
            .prefetch_related("messages")
            .order_by("-updated_at")
        )

    def perform_create(self, serializer):
        concept = serializer.validated_data.get("concept")
        if concept and concept.topic.course.owner != self.request.user:
            raise serializers.ValidationError("You do not own this concept.")

        mode = serializer.validated_data.get("mode", "socratic")
        title = concept.title if concept else "General Tutoring"
        conversation = serializer.save(user=self.request.user, title=title)

        initial_reply = AIService().get_response(mode, concept, "")
        AIMessage.objects.create(
            conversation=conversation,
            sender="ai",
            content=initial_reply,
        )

    @action(detail=True, methods=["post"])
    def message(self, request, pk=None):
        conversation = self.get_object()
        prompt = (request.data.get("prompt") or "").strip()
        if not prompt:
            return Response(
                {"detail": "prompt is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user_msg = AIMessage.objects.create(
            conversation=conversation,
            sender="user",
            content=prompt,
        )

        history = list(conversation.messages.order_by("created_at"))
        ai_reply_text = AIService().get_response(
            conversation.mode,
            conversation.concept,
            prompt,
            history_messages=history,
        )
        ai_msg = AIMessage.objects.create(
            conversation=conversation,
            sender="ai",
            content=ai_reply_text,
        )
        conversation.save(update_fields=["updated_at"])

        return Response(
            {
                "user_message": AIMessageSerializer(user_msg).data,
                "ai_message": AIMessageSerializer(ai_msg).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="generate-question")
    def generate_question(self, request, pk=None):
        conversation = self.get_object()
        quiz_id = request.data.get("quiz_id")
        if not quiz_id:
            return Response(
                {"detail": "quiz_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        quiz = Quiz.objects.filter(
            pk=quiz_id, course__owner=request.user
        ).first() or Quiz.objects.filter(
            pk=quiz_id, topic__course__owner=request.user
        ).first()
        if not quiz:
            return Response(
                {"detail": "Quiz not found or not owned by you."},
                status=status.HTTP_404_NOT_FOUND,
            )

        concept = conversation.concept
        if not concept and request.data.get("concept_id"):
            concept = Concept.objects.filter(
                pk=request.data.get("concept_id"),
                topic__course__owner=request.user,
            ).first()
        if not concept:
            return Response(
                {"detail": "A valid owned concept is required to generate a question."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        last_user_msg = (
            conversation.messages.filter(sender="user").order_by("-created_at").first()
        )
        source_text = (request.data.get("prompt") or "").strip() or (
            last_user_msg.content if last_user_msg else ""
        )

        draft = AIService().build_question_draft(concept, source_text=source_text)
        question = Question(quiz=quiz, **draft)
        question.full_clean()
        question.save()

        return Response(
            {
                "id": question.id,
                "quiz": question.quiz_id,
                "text": question.text,
                "correct_option": question.correct_option,
            },
            status=status.HTTP_201_CREATED,
        )