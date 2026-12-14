from rest_framework import viewsets, permissions
from .models import Concept, ConceptRelation
from .serializers import ConceptSerializer, ConceptRelationSerializer


class ConceptViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Concepts belonging to the authenticated user's courses.
    Supports optional filtering by ?topic=<id>.
    """
    serializer_class = ConceptSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Concept.objects.filter(
            topic__course__owner=self.request.user
        ).select_related('topic', 'topic__course')

        topic_id = self.request.query_params.get('topic')
        if topic_id:
            queryset = queryset.filter(topic_id=topic_id)

        return queryset


class ConceptRelationViewSet(viewsets.ModelViewSet):
    """
    CRUD API for ConceptRelations within the authenticated user's concepts.
    """
    serializer_class = ConceptRelationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ConceptRelation.objects.filter(
            source_concept__topic__course__owner=self.request.user,
            target_concept__topic__course__owner=self.request.user,
        ).select_related('source_concept', 'target_concept')