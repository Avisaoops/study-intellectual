from django.db import models
from django.contrib.auth.models import User
from apps.courses.models import Course, Topic

class Concept(models.Model):
    DIFFICULTY_CHOICES = [
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
    ]

    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name='concepts')
    title = models.CharField(max_length=200)
    definition = models.TextField(help_text="Simple definition")
    explanation = models.TextField(blank=True, help_text="Detailed explanation")
    example = models.TextField(blank=True, help_text="Concrete example")
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default='intermediate')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title

class ConceptRelation(models.Model):
    RELATION_TYPES = [
        ('related_to', 'Related to'),
        ('prerequisite', 'Prerequisite'),
        ('caused_by', 'Caused by'),
        ('example_of', 'Example of'),
        ('part_of', 'Part of'),
        ('contrasts_with', 'Contrasts with'),
    ]

    source_concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='outgoing_relations')
    target_concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='incoming_relations')
    relation_type = models.CharField(max_length=30, choices=RELATION_TYPES, default='related_to')

    class Meta:
        unique_together = ('source_concept', 'target_concept', 'relation_type')

    def __str__(self):
        return f"{self.source_concept.title} [{self.relation_type}] {self.target_concept.title}"

class Note(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200)
    content = models.TextField()
    course = models.ForeignKey(Course, on_delete=models.SET_NULL, null=True, blank=True, related_name='notes')
    concept = models.ForeignKey(Concept, on_delete=models.SET_NULL, null=True, blank=True, related_name='notes')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title

class Resource(models.Model):
    title = models.CharField(max_length=200)
    url = models.URLField(blank=True)
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='resources', null=True, blank=True)
    concept = models.ForeignKey(Concept, on_delete=models.CASCADE, related_name='resources', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title