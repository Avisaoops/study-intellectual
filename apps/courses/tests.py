
from django.test import TestCase
from django.contrib.auth.models import User
from django.urls import reverse

from apps.courses.models import Course, Topic


class CourseAccessTests(TestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            username='student_one',
            password='test-password-123'
        )
        self.user2 = User.objects.create_user(
            username='student_two',
            password='test-password-123'
        )

        self.course1 = Course.objects.create(
            title='Computer Networks',
            owner=self.user1
        )
        self.course2 = Course.objects.create(
            title='Operating Systems',
            owner=self.user2
        )

    def test_course_list_shows_only_current_users_courses(self):
        self.client.force_login(self.user1)

        response = self.client.get(reverse('course_list'))

        self.assertEqual(response.status_code, 200)
        courses = list(response.context['courses'])

        self.assertIn(self.course1, courses)
        self.assertNotIn(self.course2, courses)

    def test_user_cannot_access_another_users_course(self):
        self.client.force_login(self.user1)

        response = self.client.get(
            reverse('course_detail', args=[self.course2.pk])
        )

        self.assertEqual(response.status_code, 404)

    def test_course_creation_assigns_current_user_as_owner(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            reverse('course_create'),
            {
                'title': 'Artificial Intelligence',
                'description': 'AI fundamentals',
            }
        )

        self.assertEqual(response.status_code, 302)

        course = Course.objects.get(title='Artificial Intelligence')
        self.assertEqual(course.owner, self.user1)

    def test_course_creation_does_not_accept_owner_from_form(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            reverse('course_create'),
            {
                'title': 'Machine Learning',
                'description': 'ML fundamentals',
                'owner': self.user2.pk,
            }
        )

        self.assertEqual(response.status_code, 302)

        course = Course.objects.get(title='Machine Learning')
        self.assertEqual(course.owner, self.user1)

    def test_topic_creation_assigns_selected_course(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            reverse('course_detail', args=[self.course1.pk]),
            {
                'title': 'Transport Layer',
                'description': 'TCP and UDP',
                'order': 1,
            }
        )

        self.assertEqual(response.status_code, 302)

        topic = Topic.objects.get(title='Transport Layer')
        self.assertEqual(topic.course, self.course1)

    def test_user_cannot_create_topic_in_another_users_course(self):
        self.client.force_login(self.user1)

        response = self.client.post(
            reverse('course_detail', args=[self.course2.pk]),
            {
                'title': 'Unauthorized Topic',
                'description': 'Should not be created',
                'order': 1,
            }
        )

        self.assertEqual(response.status_code, 404)
        self.assertFalse(
            Topic.objects.filter(title='Unauthorized Topic').exists()
        )
