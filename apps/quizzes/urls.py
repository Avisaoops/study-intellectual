from django.urls import path
from .views import quiz_detail_view, quiz_result_view
urlpatterns = [
    path('<int:pk>/', quiz_detail_view, name='quiz_detail'),
    path('attempt/<int:attempt_pk>/result/', quiz_result_view, name='quiz_result'),
]