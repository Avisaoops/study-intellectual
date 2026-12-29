from django.contrib.auth.forms import PasswordChangeForm
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.forms import SignUpForm
from apps.accounts.models import Workspace


class Task(serializers.Serializer):
    practice = serializers.CharField(max_length=32, required=False)
    earliest = serializers.DateField(required=False)
    deadline = serializers.DateField(required=False)
    finished = serializers.DateField(required=False)
    priority = serializers.ChoiceField(choices=["High", "Normal", "Low"], required=False)
    path = serializers.UUIDField(required=False)
    document = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        if attrs.get("deadline") and attrs.get("earliest", attrs["deadline"]) > attrs["deadline"]:
            raise serializers.ValidationError("Deadline must be on or after the start.")
        return attrs

    id = serializers.CharField(max_length=100)
    text = serializers.CharField(max_length=500)
    completed = serializers.BooleanField()
    minutes = serializers.IntegerField(min_value=1, max_value=1440, required=False)


class Goal(serializers.Serializer):
    completed = serializers.BooleanField(required=False)

    name = serializers.CharField(max_length=140)
    date = serializers.DateField(allow_null=True)


class Entry(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField(max_length=140)


class Resource(Entry):
    url = serializers.URLField(max_length=1000)

    def validate_url(self, url):
        if not url.startswith(("https://", "http://")):
            raise serializers.ValidationError("Use a web link.")
        return url


class Milestone(Entry):
    completed = serializers.BooleanField()
    date = serializers.DateField(allow_null=True)


class Practice(Entry):
    finished = serializers.DateField(required=False)
    completed = serializers.BooleanField()
    date = serializers.DateField()
    minutes = serializers.IntegerField(min_value=1, max_value=1440)


class LearningPath(Entry):
    deadline = serializers.DateField(allow_null=True)
    milestones = Milestone(many=True, max_length=200)
    resources = Resource(many=True, max_length=200)
    sessions = Practice(many=True, max_length=500)

    def validate(self, attrs):
        for key in ("milestones", "resources", "sessions"):
            if len({item["id"] for item in attrs[key]}) != len(attrs[key]):
                raise serializers.ValidationError("Duplicate item.")
        return attrs


class DisplayPreferences(serializers.Serializer):
    language = serializers.ChoiceField(choices=("en", "fa"))
    calendar = serializers.ChoiceField(choices=("gregory", "persian"))
    firstDay = serializers.ChoiceField(choices=(0, 5, 6))
    clock = serializers.ChoiceField(choices=("12", "24"))
    dateStyle = serializers.ChoiceField(choices=("short", "medium", "long"))
    size = serializers.ChoiceField(choices=(100, 115, 130))
    motion = serializers.BooleanField()
    contrast = serializers.BooleanField()
    quote = serializers.CharField(max_length=280, allow_blank=True)
    hidden = serializers.ListField(child=serializers.ChoiceField(
        choices=("path", "tasks", "goals", "focus", "tools", "recent")), max_length=6)


class Preferences(serializers.ModelSerializer):
    def validate_preferences(self, value):
        display = DisplayPreferences(data=value)
        display.is_valid(raise_exception=True)
        return dict(display.validated_data)

    availability = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=1440), required=False
    )

    def validate_availability(self, value):
        if value and (len(value) != 7 or not any(value)):
            raise serializers.ValidationError("Set minutes for the week with at least one study day.")
        return value

    interests = serializers.ListField(child=serializers.CharField(max_length=60), max_length=12)
    username = serializers.ReadOnlyField(source="user.username")
    user_id = serializers.IntegerField(read_only=True)
    goal = serializers.IntegerField(min_value=1, max_value=1440)
    semester = serializers.IntegerField(min_value=1, max_value=40, allow_null=True)
    theme = serializers.ChoiceField(choices=["Botanical", "Dark Academia", "Minimal"])
    avatar = serializers.RegexField(r"\Adata:image/jpeg;base64,[A-Za-z0-9+/]+=*\Z",
                                    max_length=160000, allow_blank=True)

    class Meta:
        model = Workspace
        fields = ("username", "user_id", "display_name", "university", "major",
                  "semester", "preferred_time", "avatar", "goal", "theme", "dark",
                  "onboarded", "tasks", "exams", "interests", "learning_goal", "paths", "availability", "preferences")

    def validate_paths(self, value):
        paths = LearningPath(data=value, many=True, max_length=100)
        paths.is_valid(raise_exception=True)
        if len({path["id"] for path in paths.validated_data}) != len(value):
            raise serializers.ValidationError("Duplicate learning path.")
        return list(paths.data)

    def validate_tasks(self, value):
        tasks = Task(data=value, many=True, max_length=1000)
        tasks.is_valid(raise_exception=True)
        if len({t["id"] for t in tasks.validated_data}) != len(value):
            raise serializers.ValidationError("Duplicate task ID.")
        return list(tasks.data)

    def validate_exams(self, value):
        exams = Goal(data=value, many=True, max_length=500)
        exams.is_valid(raise_exception=True)
        return list(exams.data)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def register(request):
    form = SignUpForm(request.data)
    if not form.is_valid():
        return Response(form.errors, status=400)
    try:
        with transaction.atomic():
            user = form.save()
            token = Token.objects.create(user=user)
    except IntegrityError:
        return Response({"detail": "Please choose a different username."}, status=400)
    return Response({"token": token.key}, status=201)


@api_view(["GET", "PATCH"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@transaction.atomic
def workspace(request):
    row, _ = Workspace.objects.select_for_update().get_or_create(user=request.user)
    if request.method == "PATCH":
        changes = Preferences(row, data=request.data, partial=True)
        changes.is_valid(raise_exception=True)
        changes.save()
    return Response(Preferences(row).data)


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@transaction.atomic
def change_password(request):
    form = PasswordChangeForm(request.user, request.data)
    if not form.is_valid():
        return Response(form.errors, status=400)
    form.save()
    request.auth.delete()
    return Response(status=204)


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def sign_out(request):
    request.auth.delete()
    return Response(status=204)
