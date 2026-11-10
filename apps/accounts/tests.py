from django.test import TestCase
from django.contrib.auth.models import User
from apps.courses.models import Course, Topic
from apps.knowledge.models import Concept, ConceptRelation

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