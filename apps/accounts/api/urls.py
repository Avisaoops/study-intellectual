from . import workspace

from django.urls import path
from .views import (
    current_user,
    APILoginView,
    APILogoutView,
    APISignupView,
    csrf_token,
)

urlpatterns = [
    path("register/", workspace.register),
    path("workspace/", workspace.workspace),
    path("password/", workspace.change_password),
    path("sign-out/", workspace.sign_out),
    path('me/', current_user, name='current_user'),
    path('login/', APILoginView.as_view(), name='api_login'),
    path('logout/', APILogoutView.as_view(), name='api_logout'),
    path('signup/', APISignupView.as_view(), name='api_signup'),
    path('csrf/', csrf_token, name='csrf_token'),
]
