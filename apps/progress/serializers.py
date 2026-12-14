from rest_framework import serializers
from .models import FocusSession


class FocusSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = FocusSession
        fields = ["id", "mode", "duration_minutes", "label", "completed_at"]
        read_only_fields = ["id", "completed_at"]