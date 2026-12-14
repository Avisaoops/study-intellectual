from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """
    Allows access only to objects owned by the authenticated user.
    Supports models with `owner` or nested `course.owner` / `topic.course.owner`.
    """

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        if hasattr(obj, "owner"):
            return obj.owner == user

        if hasattr(obj, "course") and hasattr(obj.course, "owner"):
            return obj.course.owner == user

        if hasattr(obj, "topic") and hasattr(obj.topic.course, "owner"):
            return obj.topic.course.owner == user

        if hasattr(obj, "source_concept") and hasattr(
            obj.source_concept.topic.course, "owner"
        ):
            return obj.source_concept.topic.course.owner == user

        return False