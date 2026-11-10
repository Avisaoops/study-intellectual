from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django import forms
from .models import UserProfile

class SignUpForm(UserCreationForm):
    class Meta:
        model = User
        fields = ('username', 'email')
class UserProfileForm(forms.ModelForm):
    class Meta:
        model = UserProfile
        fields = ['daily_goal', 'default_tutor_mode', 'dark_mode']
        widgets = {
            'daily_goal': forms.NumberInput(attrs={'class': 'form-control'}),
            'default_tutor_mode': forms.Select(attrs={'class': 'form-control'}),
            'dark_mode': forms.CheckboxInput(attrs={'style': 'margin-right: 8px;'}),
        }