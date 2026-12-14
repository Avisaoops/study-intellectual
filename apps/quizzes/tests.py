
from django.test import TestCase
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError

from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept
from apps.quizzes.models import Quiz, Question


class QuizAccessTests(TestCase):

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

        self.topic1 = Topic.objects.create(
            course=self.course1,
            title='Transport Layer'
        )

        self.quiz = Quiz.objects.create(
            title='TCP Quiz',
            course=self.course1
        )

        self.course2 = Course.objects.create(
            title='Operating Systems',
            owner=self.user2
        )

        self.topic2 = Topic.objects.create(
            course=self.course2,
            title='Process Management'
        )

        self.concept2 = Concept.objects.create(
            topic=self.topic2,
            title='Process',
            definition='A program in execution.'
        )

    def test_course_owner_can_access_quiz(self):
        self.client.force_login(self.user1)

        response = self.client.get(f'/quizzes/{self.quiz.pk}/')

        self.assertEqual(response.status_code, 200)

    def test_other_user_cannot_access_quiz(self):
        self.client.force_login(self.user2)

        response = self.client.get(f'/quizzes/{self.quiz.pk}/')

        self.assertEqual(response.status_code, 404)

    def test_unrelated_quiz_cannot_be_accessed(self):
        quiz = Quiz.objects.create(
            title='Unassigned Quiz'
        )

        self.client.force_login(self.user1)

        response = self.client.get(f'/quizzes/{quiz.pk}/')

        self.assertEqual(response.status_code, 404)

    def test_foreign_concept_blocks_access_even_with_own_course(self):
        quiz = Quiz.objects.create(
            title='Mixed Ownership Quiz',
            course=self.course1,
            concept=self.concept2
        )

        self.client.force_login(self.user1)

        response = self.client.get(f'/quizzes/{quiz.pk}/')

        self.assertEqual(response.status_code, 404)


class QuestionValidationTests(TestCase):

    def setUp(self):
        self.quiz = Quiz.objects.create(
            title='Validation Test Quiz'
        )

    def create_question(self, **kwargs):
        data = {
            'quiz': self.quiz,
            'text': 'What is the correct answer?',
            'question_type': 'single',
            'option_a': 'Answer A',
            'option_b': 'Answer B',
            'option_c': 'Answer C',
            'option_d': '',
            'correct_option': 'A',
        }

        data.update(kwargs)

        return Question(**data)

    def test_valid_single_choice_question(self):
        question = self.create_question()

        question.full_clean()

    def test_invalid_correct_option_is_rejected(self):
        question = self.create_question(
            correct_option='E'
        )

        with self.assertRaises(ValidationError):
            question.full_clean()

    def test_correct_option_without_text_is_rejected(self):
        question = self.create_question(
            option_c='',
            correct_option='C'
        )

        with self.assertRaises(ValidationError):
            question.full_clean()

    def test_valid_true_false_question(self):
        question = self.create_question(
            question_type='true_false',
            option_a='True',
            option_b='False',
            option_c='',
            option_d='',
            correct_option='B'
        )

        question.full_clean()

    def test_true_false_question_cannot_have_option_c_or_d(self):
        question = self.create_question(
            question_type='true_false',
            option_a='True',
            option_b='False',
            option_c='Maybe',
            option_d='',
            correct_option='A'
        )

        with self.assertRaises(ValidationError):
            question.full_clean()
