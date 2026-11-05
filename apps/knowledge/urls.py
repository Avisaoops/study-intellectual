from django.urls import path
from .views import concept_detail_view, concept_create_view

urlpatterns = [
    path('concept/<int:pk>/', concept_detail_view, name='concept_detail'),
    path('topic/<int:topic_pk>/concept/new/', concept_create_view, name='concept_create'),
]