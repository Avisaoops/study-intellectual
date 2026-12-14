from rest_framework import viewsets, permissions
from .models import Course, Topic
from .permissions import IsOwner
from .serializers import CourseSerializer, TopicSerializer


class CourseViewSet(viewsets.ModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]

    def get_queryset(self):
        return Course.objects.filter(owner=self.request.user).prefetch_related("topics")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class TopicViewSet(viewsets.ModelViewSet):
    serializer_class = TopicSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]

    def get_queryset(self):
        return Topic.objects.filter(course__owner=self.request.user)