# Create your views here.
from django.contrib.auth import login
from .forms import SignUpForm
from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from .models import UserProfile
from .forms import UserProfileForm

def signup_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')
    if request.method == 'POST':
        form = SignUpForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            return redirect('dashboard')
    else:
        form = SignUpForm()
    return render(request, 'accounts/signup.html', {'form': form})

from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from apps.courses.models import Course
from apps.quizzes.models import QuizAttempt
from apps.progress.utils import calculate_user_metrics
from .forms import UserProfileForm

@login_required
def profile_view(request):
    user = request.user
    # Ensure profile exists
    UserProfile.objects.get_or_create(user=user)
    
    courses = Course.objects.filter(owner=user)
    attempts = QuizAttempt.objects.filter(user=user, completed=True)
    metrics = calculate_user_metrics(user)
    
    context = {
        'user': user,
        'courses_count': courses.count(),
        'quizzes_taken': attempts.count(),
        'metrics': metrics,
    }
    return render(request, 'accounts/profile.html', context)

@login_required
def settings_view(request):
    # Get existing profile or create one if it doesn't exist for older users
    profile, created = UserProfile.objects.get_or_create(user=request.user)
    
    if request.method == 'POST':
        form = UserProfileForm(request.POST, instance=profile)
        if form.is_valid():
            form.save()
            return redirect('settings')
    else:
        form = UserProfileForm(instance=profile)
        
    return render(request, 'accounts/settings.html', {'form': form})