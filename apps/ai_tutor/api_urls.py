from rest_framework.routers import DefaultRouter
from .api_views import AIConversationViewSet

router = DefaultRouter()
router.register(r"conversations", AIConversationViewSet, basename="ai-conversation")

urlpatterns = router.urls