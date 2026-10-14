from django.urls import path
from .views import course_list_view, course_detail_view, course_create_view

urlpatterns = [
    path('', course_list_view, name='course_list'),
    path('new/', course_create_view, name='course_create'),
    path('<int:pk>/', course_detail_view, name='course_detail'),
]