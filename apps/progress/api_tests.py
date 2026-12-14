from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from .models import FocusSession

User = get_user_model()


class FocusSessionAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="scholar", password="StrongPassword123!"
        )
        self.other_user = User.objects.create_user(
            username="outsider", password="StrongPassword123!"
        )

    def test_unauthenticated_access_denied(self):
        res = self.client.get("/api/focus-sessions/")
        self.assertIn(
            res.status_code,
            [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN],
        )

    def test_create_and_list_own_focus_sessions(self):
        self.client.force_authenticate(user=self.user)

        create_res = self.client.post(
            "/api/focus-sessions/",
            {
                "mode": "focus",
                "duration_minutes": 25,
                "label": "Operating Systems — Deadlocks",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(FocusSession.objects.count(), 1)

        list_res = self.client.get("/api/focus-sessions/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)
        self.assertEqual(list_res.data[0]["duration_minutes"], 25)

    def test_user_cannot_see_other_users_sessions(self):
        FocusSession.objects.create(
            user=self.user, mode="focus", duration_minutes=50, label="Deep Work"
        )
        self.client.force_authenticate(user=self.other_user)

        list_res = self.client.get("/api/focus-sessions/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 0)