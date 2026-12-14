from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from apps.knowledge.models import Concept
from .models import AIConversation, AIMessage
from .services.ai_service import AIService
from django.http import HttpResponseBadRequest


@login_required
def ai_tutor_home(request):
    conversations = AIConversation.objects.filter(
        user=request.user
    ).order_by('-updated_at')

    if request.method == 'POST':
        mode = request.POST.get('mode', 'socratic')

        # Validate tutoring mode
        valid_modes = dict(AIConversation.MODE_CHOICES)

        if mode not in valid_modes:
            return HttpResponseBadRequest("Invalid tutoring mode.")

        # Only allow concepts belonging to the current user
        concept_id = request.POST.get('concept_id')

        if concept_id:
            concept = get_object_or_404(
                Concept,
                pk=concept_id,
                topic__course__owner=request.user
            )
        else:
            concept = None

        title = concept.title if concept else "General Tutoring"

        conv = AIConversation.objects.create(
            user=request.user,
            concept=concept,
            mode=mode,
            title=title
        )

        # Initialize AI greeting
        ai_service = AIService()
        initial_msg = ai_service.get_response(mode, concept, "")

        AIMessage.objects.create(
            conversation=conv,
            sender='ai',
            content=initial_msg
        )

        return redirect('ai_chat', conversation_pk=conv.pk)

    return render(
        request,
        'ai_tutor/tutor_home.html',
        {'conversations': conversations}
    )


@login_required
def ai_chat_view(request, conversation_pk):
    conversation = get_object_or_404(
        AIConversation,
        pk=conversation_pk,
        user=request.user
    )

    if request.method == 'POST':
        user_prompt = request.POST.get('prompt', '').strip()

        if user_prompt:
            AIMessage.objects.create(
                conversation=conversation,
                sender='user',
                content=user_prompt
            )

            # Generate AI response
            ai_service = AIService()
            ai_reply = ai_service.get_response(
                conversation.mode,
                conversation.concept,
                user_prompt
            )

            AIMessage.objects.create(
                conversation=conversation,
                sender='ai',
                content=ai_reply
            )

            return redirect(
                'ai_chat',
                conversation_pk=conversation.pk
            )

    messages = conversation.messages.all()

    return render(
        request,
        'ai_tutor/tutor_chat.html',
        {
            'conversation': conversation,
            'messages': messages
        }
    )
