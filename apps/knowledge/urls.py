from django.urls import path
from .views import (
    concept_detail_view, 
    concept_create_view, 
    knowledge_graph_page, 
    knowledge_graph_api
)

urlpatterns = [
    path('graph/', knowledge_graph_page, name='knowledge_graph'),
    path('api/graph-data/', knowledge_graph_api, name='knowledge_graph_api'),
    path('concept/<int:pk>/', concept_detail_view, name='concept_detail'),
    path('topic/<int:topic_pk>/concept/new/', concept_create_view, name='concept_create'),
]