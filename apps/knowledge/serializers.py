
from rest_framework import serializers

from .models import Concept, ConceptRelation


class ConceptSerializer(serializers.ModelSerializer):
    topic_title = serializers.ReadOnlyField(source="topic.title")

    class Meta:
        model = Concept
        fields = [
            "id",
            "topic",
            "topic_title",
            "title",
            "definition",
            "explanation",
            "example",
            "difficulty",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "topic_title",
            "created_at",
            "updated_at",
        ]

    def validate_topic(self, topic):
        request = self.context.get("request")

        if request and topic.course.owner != request.user:
            raise serializers.ValidationError(
                "You can only attach concepts to topics in your own courses."
            )

        return topic


class ConceptRelationSerializer(serializers.ModelSerializer):
    source_title = serializers.ReadOnlyField(
        source="source_concept.title"
    )
    target_title = serializers.ReadOnlyField(
        source="target_concept.title"
    )

    class Meta:
        model = ConceptRelation
        fields = [
            "id",
            "source_concept",
            "source_title",
            "target_concept",
            "target_title",
            "relation_type",
        ]
        read_only_fields = [
            "id",
            "source_title",
            "target_title",
        ]

    def validate(self, attrs):
        request = self.context.get("request")

        source = attrs.get(
            "source_concept",
            getattr(self.instance, "source_concept", None),
        )
        target = attrs.get(
            "target_concept",
            getattr(self.instance, "target_concept", None),
        )

        if source and target and source.pk == target.pk:
            raise serializers.ValidationError(
                "A concept cannot have a relationship with itself."
            )

        if request and source and source.topic.course.owner != request.user:
            raise serializers.ValidationError(
                "Source concept must belong to one of your courses."
            )

        if request and target and target.topic.course.owner != request.user:
            raise serializers.ValidationError(
                "Target concept must belong to one of your courses."
            )

        return attrs
