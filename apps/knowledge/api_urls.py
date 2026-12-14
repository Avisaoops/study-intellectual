from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api_views import ConceptViewSet, ConceptRelationViewSet

router = DefaultRouter()
router.register(r'concepts', ConceptViewSet, basename='api-concept')
router.register(r'relations', ConceptRelationViewSet, basename='api-relation')

urlpatterns = [
    path('', include(router.urls)),
]