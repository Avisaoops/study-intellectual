import unicodedata
from collections import defaultdict

from django.db import transaction
from django.db.models import F, Q, Window
from django.db.models.functions import RowNumber
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.flashcards.models import Flashcard
from .models import PracticeResult, Question


def normalize(value):
    # Keep meaningful symbols such as +, - and # in technical answers.
    text = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(text.split()).rstrip(".!?؟。").strip() or text.strip()


def questions(user):
    return Question.objects.filter(
        Q(quiz__course__owner=user) |
        Q(quiz__topic__course__owner=user) |
        Q(quiz__concept__topic__course__owner=user)
    )


def answer_for(question):
    return getattr(question, "option_" + question.correct_option.lower())


class Submission(serializers.Serializer):
    source = serializers.ChoiceField(choices=["card", "question"])
    id = serializers.IntegerField(min_value=1)
    mode = serializers.ChoiceField(choices=["review", "choice", "written"])
    response = serializers.CharField(max_length=50000)
    revision = serializers.IntegerField(required=False, min_value=0)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@transaction.atomic
def submit(request):
    form = Submission(data=request.data)
    form.is_valid(raise_exception=True)
    data = form.validated_data
    mode, value = data["mode"], data["response"]
    card = question = None
    if data["source"] == "card":
        card = get_object_or_404(Flashcard.objects.select_for_update(),
                                 pk=data["id"], user=request.user)
        answer = card.back
    else:
        question = get_object_or_404(questions(request.user), pk=data["id"])
        answer = answer_for(question)

    if mode == "review":
        ratings = {"Again": 1, "Hard": 3, "Good": 4, "Easy": 5}
        if not card or value not in ratings:
            raise serializers.ValidationError("Choose a card rating.")
        if data.get("revision") != card.review_count or card.next_review > timezone.now():
            return Response({"detail": "This card has already been reviewed."}, status=409)
        card.apply_sm2_rating(ratings[value])
        correct = value != "Again"
    elif mode == "choice" and question:
        correct = value == question.correct_option
        if value not in ("A", "B", "C", "D") or not getattr(question, "option_" + value.lower()):
            raise serializers.ValidationError("Choose a valid option.")
        value = getattr(question, "option_" + value.lower())
    else:
        correct = normalize(value) == normalize(answer)

    PracticeResult.objects.create(user=request.user, card=card, question=question,
                                  mode=mode, response=value, correct=correct)
    return Response(dict(correct=correct, answer=answer,
                         explanation=question.explanation if question else "",
                         next_review=card.next_review if mode == "review" else None))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def practice(request):
    history = defaultdict(list)
    results = PracticeResult.objects.filter(user=request.user, archived_key="").annotate(
        position=Window(RowNumber(), partition_by=[F("card_id"), F("question_id")],
                        order_by=F("id").desc())
    ).filter(position__lte=5).values_list(
        "card_id", "question_id", "correct", "response", "created", "mode")
    for cid, qid, correct, response, created, mode in results.iterator():
        key = ("card", cid) if cid else ("question", qid)
        if len(history[key]) < 5:
            history[key].append((correct, response, created, mode))

    items = []

    def add(source, obj, topic, course, **fields):
        recent = history[(source, obj.pk)]
        hits = [int(row[0]) for row in recent]
        if not hits and source == "card" and obj.review_count:
            hits = [int(obj.last_rating != "again")]
        items.append(dict(
            source=source, id=obj.pk, course=course.title, courseId=course.pk,
            topic=topic.title if topic else "General",
            group=f"t{topic.pk}" if topic else f"c{course.pk}",
            hits=hits, mistake=bool(hits and not hits[0]),
            previous=recent[0][1] if recent and not recent[0][0] else "",
            correction=answer_for(obj) if source == "question" and recent and not recent[0][0] else "",
            last=recent[0][2] if recent else None, **fields))

    cards = Flashcard.objects.filter(user=request.user).select_related("concept__topic__course")
    for card in cards.order_by("next_review", "pk"):
        topic = card.concept.topic
        add("card", card, topic, topic.course, prompt=card.front, back=card.back,
            due=card.next_review, revision=card.review_count, options=[], hint="")
    for question in questions(request.user).select_related(
        "quiz__course", "quiz__topic__course", "quiz__concept__topic__course"
    ).order_by("pk"):
        quiz = question.quiz
        topic = quiz.topic or (quiz.concept.topic if quiz.concept else None)
        course = topic.course if topic else quiz.course
        options = [{"label": label, "value": key} for key in "ABCD"
                   if (label := getattr(question, "option_" + key.lower()))]
        add("question", question, topic, course, prompt=question.text, options=options,
            hint=question.hint, quiz=quiz.title)
    if request.query_params.get("summary") == "1":
        fields = ("group", "topic", "course", "hits", "mistake", "due")
        return Response([{k: item.get(k) for k in fields} for item in items])
    return Response(items)
