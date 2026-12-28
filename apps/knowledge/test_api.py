
from django.contrib.auth.models import User

from rest_framework import status
from rest_framework.test import APITestCase

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept, ConceptRelation


class KnowledgeAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username="scholar",
            password="StrongPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="outsider",
            password="StrongPassword123!",
        )

        self.course = Course.objects.create(
            title="Operating Systems",
            description="Processes, threads, and memory",
            owner=self.user,
        )

        self.topic = Topic.objects.create(
            course=self.course,
            title="Concurrency",
            description="Locks, deadlocks, and scheduling",
        )

    def test_unauthenticated_access_is_denied(self):
        response = self.client.get("/api/courses/")

        self.assertIn(
            response.status_code,
            [
                status.HTTP_401_UNAUTHORIZED,
                status.HTTP_403_FORBIDDEN,
            ],
        )

    def test_authenticated_user_can_create_concepts_and_relation(self):
        self.client.force_authenticate(user=self.user)

        # Create first concept
        c1_res = self.client.post(
            "/api/concepts/",
            {
                "topic": self.topic.id,
                "title": "Mutex",
                "definition": (
                    "Mutual exclusion lock protecting shared state"
                ),
                "explanation": (
                    "A mutex ensures that only one thread "
                    "accesses a critical section at a time."
                ),
                "example": (
                    "A thread acquires a mutex before "
                    "updating a shared counter."
                ),
                "difficulty": "intermediate",
            },
            format="json",
        )

        self.assertEqual(
            c1_res.status_code,
            status.HTTP_201_CREATED,
            msg=f"Concept 1 creation failed: {c1_res.data}",
        )

        # Create second concept
        c2_res = self.client.post(
            "/api/concepts/",
            {
                "topic": self.topic.id,
                "title": "Deadlock",
                "definition": (
                    "Circular wait where threads block indefinitely"
                ),
                "explanation": (
                    "A deadlock occurs when processes wait "
                    "for resources held by each other."
                ),
                "example": (
                    "Thread A holds Lock 1 and waits for Lock 2, "
                    "while Thread B holds Lock 2 and waits for Lock 1."
                ),
                "difficulty": "advanced",
            },
            format="json",
        )

        self.assertEqual(
            c2_res.status_code,
            status.HTTP_201_CREATED,
            msg=f"Concept 2 creation failed: {c2_res.data}",
        )

        # Create relation between concepts
        rel_res = self.client.post(
            "/api/relations/",
            {
                "source_concept": c2_res.data["id"],
                "target_concept": c1_res.data["id"],
                "relation_type": "related_to",
            },
            format="json",
        )

        self.assertEqual(
            rel_res.status_code,
            status.HTTP_201_CREATED,
            msg=f"Relation creation failed: {rel_res.data}",
        )

        self.assertEqual(
            ConceptRelation.objects.count(),
            1,
        )

    def test_self_relation_is_rejected(self):
        self.client.force_authenticate(user=self.user)

        concept = Concept.objects.create(
            topic=self.topic,
            title="Thread",
            definition="Lightweight execution unit",
        )

        response = self.client.post(
            "/api/relations/",
            {
                "source_concept": concept.id,
                "target_concept": concept.id,
                "relation_type": "related_to",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
            msg=(
                f"Expected 400 for self-relation, "
                f"got {response.status_code}: {response.data}"
            ),
        )

    def test_other_user_cannot_see_or_attach_to_foreign_topic(self):
        self.client.force_authenticate(user=self.other_user)

        # Other user should not see courses owned by another user
        list_res = self.client.get("/api/courses/")

        self.assertEqual(
            list_res.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            len(list_res.data),
            0,
        )

        # Other user should not create a concept in a foreign topic
        create_res = self.client.post(
            "/api/concepts/",
            {
                "topic": self.topic.id,
                "title": "Unauthorized Concept",
                "definition": "Should fail validation",
            },
            format="json",
        )

        self.assertEqual(
            create_res.status_code,
            status.HTTP_400_BAD_REQUEST,
            msg=(
                f"Expected 400 for foreign topic, "
                f"got {create_res.status_code}: {create_res.data}"
            ),
        )
def test_token_login_grants_access_to_courses(self):
        token_res = self.client.post(
            "/api/auth/token/",
            {
                "username": "scholar",
                "password": "StrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(token_res.status_code, 200, msg=f"Token login failed: {token_res.data}")
        self.assertIn("token", token_res.data)

        token = token_res.data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")

        courses_res = self.client.get("/api/courses/")
        self.assertEqual(courses_res.status_code, 200)
        self.assertEqual(len(courses_res.data), 1)
        self.assertEqual(courses_res.data[0]["title"], "Operating Systems")