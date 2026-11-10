from django.urls import path
from .views import ai_tutor_home, ai_chat_view

urlpatterns = [
    path('', ai_tutor_home, name='ai_tutor_home'),
    path('chat/<int:conversation_pk>/', ai_chat_view, name='ai_chat'),
]