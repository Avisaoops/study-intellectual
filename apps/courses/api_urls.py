from .library import DocumentViewSet
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api_views import CourseViewSet, TopicViewSet

router = DefaultRouter()
router.register("documents", DocumentViewSet, basename="document")
router.register(r'courses', CourseViewSet, basename='api-course')
router.register(r'topics', TopicViewSet, basename='api-topic')

urlpatterns = [
    path('', include(router.urls)),
]