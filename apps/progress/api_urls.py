from .insights import insights
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .api_views import FocusSessionViewSet

router = DefaultRouter()
router.register(r"focus-sessions", FocusSessionViewSet, basename="api-focus-session")

urlpatterns = [
    path("insights/", insights),
    path("", include(router.urls)),
]