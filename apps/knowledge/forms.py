from django import forms
from .models import Concept, ConceptRelation, Note

class ConceptForm(forms.ModelForm):
    class Meta:
        model = Concept
        fields = ['title', 'definition', 'explanation', 'example', 'difficulty']
        widgets = {
            'title': forms.TextInput(attrs={'class': 'form-control'}),
            'definition': forms.Textarea(attrs={'class': 'form-control', 'rows': 3}),
            'explanation': forms.Textarea(attrs={'class': 'form-control', 'rows': 4}),
            'example': forms.Textarea(attrs={'class': 'form-control', 'rows': 3}),
            'difficulty': forms.Select(attrs={'class': 'form-control'}),
        }

class ConceptRelationForm(forms.ModelForm):
    class Meta:
        model = ConceptRelation
        fields = ['target_concept', 'relation_type']
        widgets = {
            'target_concept': forms.Select(attrs={'class': 'form-control'}),
            'relation_type': forms.Select(attrs={'class': 'form-control'}),
        }

class NoteForm(forms.ModelForm):
    class Meta:
        model = Note
        fields = ['title', 'content']
        widgets = {
            'title': forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Note title'}),
            'content': forms.Textarea(attrs={'class': 'form-control', 'rows': 5, 'placeholder': 'Write your markdown or notes here...'}),
        }