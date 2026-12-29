from collections import defaultdict
from datetime import timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.quizzes.models import PracticeResult, QuizAttempt
from .models import FocusSession


def bucket():
    return dict(minutes=0, sessions=0, answers=0, correct=0, delayed=0, recalled=0,
                quizzes=0, scores=0, hours=[0] * 24, topics={})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def insights(request):
    """Return local calendar totals, never prompts or learner responses."""
    try:
        zone = ZoneInfo(request.query_params.get("tz", "UTC"))
    except (ValueError, ZoneInfoNotFoundError):
        return Response({"detail": "Unknown time zone."}, status=400)

    days = defaultdict(bucket)
    user = request.user
    sessions = FocusSession.objects.filter(user=user, mode="focus")
    for stamp, minutes in sessions.values_list("completed_at", "duration_minutes").iterator():
        local = stamp.astimezone(zone)
        row = days[local.date().isoformat()]
        row["minutes"] += minutes
        row["sessions"] += 1
        row["hours"][local.hour] += minutes

    attempts = QuizAttempt.objects.filter(user=user, completed=True)
    for end, start, score in attempts.values_list("completed_at", "started_at", "score").iterator():
        row = days[(end or start).astimezone(zone).date().isoformat()]
        row["quizzes"] += 1
        row["scores"] += score

    last_review = {}
    labels = {}
    results = PracticeResult.objects.filter(user=user).order_by("created", "pk").values(
        "created", "correct", "mode", "card_id", "archived_key", "archived_topic",
        "card__concept__topic_id", "card__concept__topic__title",
        "card__concept__topic__course__title", "question__quiz__topic_id",
        "question__quiz__topic__title", "question__quiz__topic__course__title",
        "question__quiz__concept__topic_id", "question__quiz__concept__topic__title",
        "question__quiz__concept__topic__course__title", "question__quiz__course_id",
        "question__quiz__course__title")
    for item in results.iterator():
        stamp = item["created"]
        row = days[stamp.astimezone(zone).date().isoformat()]
        correct = int(item["correct"])
        row["answers"] += 1
        row["correct"] += correct
        if item["archived_key"]:
            group = "archived:" + item["archived_topic"]
            labels[group] = item["archived_topic"]
        else:
            for prefix in ("card__concept__", "question__quiz__", "question__quiz__concept__"):
                topic = item[prefix + "topic_id"]
                if topic:
                    group = f"t{topic}"
                    labels[group] = item[prefix + "topic__course__title"] + " · " + item[prefix + "topic__title"]
                    break
            else:
                group = "c" + str(item["question__quiz__course_id"])
                labels[group] = (item["question__quiz__course__title"] or "Quiz") + " · General"
        counts = row["topics"].setdefault(group, [0, 0])
        counts[0] += correct
        counts[1] += 1
        if item["mode"] == "review":
            key = item["archived_key"] or f'f{item["card_id"]}'
            if key in last_review and stamp - last_review[key] >= timedelta(days=1):
                row["delayed"] += 1
                row["recalled"] += correct
            last_review[key] = stamp

    response = Response({"days": days, "labels": labels,
                         "today": timezone.now().astimezone(zone).date().isoformat()})
    response["Cache-Control"] = "private, no-store"
    return response
