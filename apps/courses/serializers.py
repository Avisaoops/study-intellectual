from rest_framework import serializers
from .models import Course, Topic


class TopicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Topic
        fields = ['id', 'course', 'title', 'description', 'order', 'created_at']
        read_only_fields = ['id', 'created_at']


class CourseSerializer(serializers.ModelSerializer):
    # Nested read-only list of topics belonging to this course
    topics = TopicSerializer(many=True, read_only=True)
    owner_username = serializers.ReadOnlyField(source='owner.username')

    class Meta:
        model = Course
        fields = [
            'id',
            'title',
            'description',
            'owner_username',
            'topics',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'owner_username', 'created_at', 'updated_at']