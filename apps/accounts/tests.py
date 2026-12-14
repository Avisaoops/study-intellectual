from django.test import TestCase
from django.contrib.auth.models import User
from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept, ConceptRelation
from rest_framework.test import APITestCase
from rest_framework import status
from rest_framework.test import APIClient
from apps.accounts.models import UserProfile


class CourseAndKnowledgeTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='student', password='password123')
        self.course = Course.objects.create(title='Computer Networks', owner=self.user)
        self.topic = Topic.objects.create(course=self.course, title='Transport Layer')

    def test_course_creation(self):
        self.assertEqual(self.course.owner, self.user)
        self.assertEqual(self.course.topics.count(), 1)

    def test_concept_relationship(self):
        c1 = Concept.objects.create(topic=self.topic, title='TCP', definition='Transmission Control Protocol')
        c2 = Concept.objects.create(topic=self.topic, title='SYN Flood', definition='DoS Attack')
        
        rel = ConceptRelation.objects.create(source_concept=c2, target_concept=c1, relation_type='related_to')
        self.assertEqual(rel.source_concept.title, 'SYN Flood')
        self.assertEqual(rel.target_concept.title, 'TCP')

class CurrentUserAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username='api_student',
            email='api_student@example.com',
            password='test-password-123'
        )
        self.url = '/api/auth/me/'

    def test_authenticated_user_can_access_current_user_api(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.user.id)
        self.assertEqual(response.data['username'], 'api_student')
        self.assertEqual(
            response.data['email'],
            'api_student@example.com'
        )

    def test_unauthenticated_user_cannot_access_current_user_api(self):
        response = self.client.get(self.url)

        self.assertIn(
    response.status_code,
    (
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
    ),
)


class LoginCSRFAuthenticationTests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username='csrf_student',
            email='csrf_student@example.com',
            password='csrf-test-password-123'
        )

        self.client = APIClient(enforce_csrf_checks=True)

        self.login_url = '/api/auth/login/'
        self.csrf_url = '/api/auth/csrf/'
        self.me_url = '/api/auth/me/'

    def test_login_without_csrf_token_is_rejected(self):
        response = self.client.post(
            self.login_url,
            {
                'username': 'csrf_student',
                'password': 'csrf-test-password-123',
            },
            format='json'
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN
        )

    def test_login_with_csrf_token_creates_session(self):
        csrf_response = self.client.get(self.csrf_url)

        self.assertEqual(csrf_response.status_code, status.HTTP_200_OK)
        self.assertIn('csrftoken', self.client.cookies)

        csrf_token = self.client.cookies['csrftoken'].value

        login_response = self.client.post(
            self.login_url,
            {
                'username': 'csrf_student',
                'password': 'csrf-test-password-123',
            },
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(
            login_response.status_code,
            status.HTTP_200_OK
        )

        self.assertIn('sessionid', self.client.cookies)

        user_response = self.client.get(self.me_url)

        self.assertEqual(
            user_response.status_code,
            status.HTTP_200_OK
        )
        self.assertEqual(
            user_response.data['username'],
            'csrf_student'
        )

class LogoutAPITests(APITestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            username='logout_student',
            email='logout_student@example.com',
            password='logout-test-password-123'
        )

        self.client = APIClient(enforce_csrf_checks=True)

        self.csrf_url = '/api/auth/csrf/'
        self.login_url = '/api/auth/login/'
        self.logout_url = '/api/auth/logout/'
        self.me_url = '/api/auth/me/'

    def test_logout_ends_user_session(self):
        # Step 1: Get CSRF token
        csrf_response = self.client.get(self.csrf_url)
        self.assertEqual(csrf_response.status_code, status.HTTP_200_OK)

        csrf_token = self.client.cookies['csrftoken'].value

        # Step 2: Login
        login_response = self.client.post(
            self.login_url,
            {
                'username': 'logout_student',
                'password': 'logout-test-password-123',
            },
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(login_response.status_code, status.HTTP_200_OK)

        # Step 3: Verify authenticated session
        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)

        # Step 4: Logout
        # Step 4: Get the refreshed CSRF token after login
        csrf_token = self.client.cookies['csrftoken'].value

        # Step 5: Logout
        logout_response = self.client.post(
            self.logout_url,
            {},
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(
            logout_response.status_code,
            status.HTTP_200_OK
        )

        # Step 5: Verify session is no longer authenticated
        after_logout_response = self.client.get(self.me_url)

        self.assertIn(
            after_logout_response.status_code,
            (
                status.HTTP_401_UNAUTHORIZED,
                status.HTTP_403_FORBIDDEN,
            ),
        )



class SignupAPITests(APITestCase):

    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.signup_url = '/api/auth/signup/'
        self.csrf_url = '/api/auth/csrf/'

    def get_csrf_token(self):
        response = self.client.get(self.csrf_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return self.client.cookies['csrftoken'].value

    def test_signup_with_valid_data(self):
        csrf_token = self.get_csrf_token()

        response = self.client.post(
            self.signup_url,
            {
                'username': 'new_student',
                'email': 'new_student@example.com',
                'password1': 'StrongPassword123!',
                'password2': 'StrongPassword123!',
            },
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            User.objects.filter(username='new_student').exists()
        )
        self.assertTrue(
            UserProfile.objects.filter(
                user__username='new_student'
            ).exists()
        )

    def test_signup_with_duplicate_username(self):
        User.objects.create_user(
            username='existing_student',
            password='ExistingPassword123!'
        )

        csrf_token = self.get_csrf_token()

        response = self.client.post(
            self.signup_url,
            {
                'username': 'existing_student',
                'email': 'another@example.com',
                'password1': 'StrongPassword123!',
                'password2': 'StrongPassword123!',
            },
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_signup_with_mismatched_passwords(self):
        csrf_token = self.get_csrf_token()

        response = self.client.post(
            self.signup_url,
            {
                'username': 'password_mismatch',
                'email': 'mismatch@example.com',
                'password1': 'StrongPassword123!',
                'password2': 'DifferentPassword123!',
            },
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
