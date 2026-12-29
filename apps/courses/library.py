from django.db import transaction
from pathlib import Path
from uuid import uuid4
from zipfile import BadZipFile, ZipFile

from django.http import FileResponse
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.flashcards.models import Flashcard
from apps.knowledge.models import Concept
from .models import Course, Document


class DocumentSerializer(serializers.ModelSerializer):
    attachment = serializers.FileField(write_only=True, required=False)
    extension = serializers.SerializerMethodField()
    progress = serializers.IntegerField(min_value=0, max_value=100, required=False)

    class Meta:
        model = Document
        fields = ("id", "course", "title", "folder", "notes", "color",
                  "bookmarked", "progress", "attachment", "extension", "updated_at")

    def get_fields(self):
        fields = super().get_fields()
        fields["course"].queryset = Course.objects.filter(owner=self.context["request"].user)
        return fields

    def get_extension(self, obj):
        return Path(obj.attachment.name).suffix[1:] if obj.attachment else ""

    def validate_attachment(self, file):
        if self.instance:
            raise serializers.ValidationError("Upload a new document to change the file.")
        if file.size > 20 * 1024 * 1024:
            raise serializers.ValidationError("Maximum file size is 20 MB.")
        ext = Path(file.name).suffix.lower()
        valid = False
        try:
            if ext == ".pdf":
                valid = file.read(5) == b"%PDF-"
            elif ext in (".pptx", ".docx"):
                with ZipFile(file) as archive:
                    part = "ppt/presentation.xml" if ext == ".pptx" else "word/document.xml"
                    valid = part in archive.namelist()
            elif ext in (".txt", ".md"):
                valid = "\x00" not in file.read().decode("utf-8")
        except (BadZipFile, UnicodeError, OSError):
            valid = False
        finally:
            file.seek(0)
        if not valid:
            raise serializers.ValidationError("Choose a valid PDF, DOCX, PPTX, UTF-8 TXT or MD file.")
        file.name = uuid4().hex + ext
        return file


class DocumentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = DocumentSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return Document.objects.filter(course__owner=self.request.user).order_by("-updated_at")

    @action(detail=True)
    def download(self, request, pk=None):
        doc = self.get_object()
        if not doc.attachment:
            return Response(status=404)
        try:
            stream = doc.attachment.open("rb")
        except FileNotFoundError:
            return Response(status=404)
        response = FileResponse(stream, as_attachment=True, filename=doc.attachment.name.split("/")[-1])
        response["Cache-Control"] = "private, no-store"
        return response

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def card(self, request, pk=None):
        doc = self.get_object()
        fields = serializers.Serializer()
        fields.fields["front"] = serializers.CharField(max_length=200)
        fields.fields["back"] = serializers.CharField(max_length=50000)
        data = fields.run_validation(request.data)
        topic = doc.course.topics.filter(title="Library notes").order_by("pk").first()
        if not topic:
            topic = doc.course.topics.create(title="Library notes")
        concept = Concept.objects.create(topic=topic, title=data["front"], definition=data["back"])
        card = Flashcard.objects.create(user=request.user, concept=concept, **data)
        return Response({"id": card.pk}, status=201)
