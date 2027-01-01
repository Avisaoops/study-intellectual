"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from .health import ready
from django.urls import path, include
from django.shortcuts import redirect
from rest_framework.authtoken.views import obtain_auth_token

def home_redirect(request):
    if request.user.is_authenticated:
        return redirect('dashboard')
    return redirect('login')

urlpatterns = [
    path("api/health/", ready),
    path('admin/', admin.site.urls),
    
    path('', home_redirect, name='home'),
    path('auth/', include('apps.accounts.urls')),
    path('courses/', include('apps.courses.urls')),
    path('knowledge/', include('apps.knowledge.urls')),
    path('quizzes/', include('apps.quizzes.urls')),
    path('flashcards/', include('apps.flashcards.urls')),
    path('dashboard/', include('apps.progress.urls')),
    path('ai-tutor/', include('apps.ai_tutor.urls')),
    path('api/auth/', include('apps.accounts.api.urls')),
    path('api/', include('apps.courses.api_urls')),
    path('api/', include('apps.knowledge.api_urls')),
    path('api/auth/token/', obtain_auth_token, name='api-token-auth'),
    path("api/", include("apps.progress.api_urls")),
    path("api/", include("apps.quizzes.api_urls")),
    path("api/ai-tutor/", include("apps.ai_tutor.api_urls")),
]
