from django.urls import path
from .views import flashcard_review_view
urlpatterns = [
    path('review/', flashcard_review_view, name='flashcard_review'),
]