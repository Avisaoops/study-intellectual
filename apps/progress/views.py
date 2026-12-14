from django.shortcuts import render
from django.contrib.auth.decorators import login_required
from apps.courses.models import Course
from apps.flashcards.models import Flashcard
from apps.quizzes.models import QuizAttempt
from .utils import calculate_user_metrics
from django.utils import timezone

@login_required
def dashboard_view(request):
    courses = Course.objects.filter(owner=request.user).order_by('-updated_at')
    metrics = calculate_user_metrics(request.user)
    
    recent_attempts = QuizAttempt.objects.filter(user=request.user, completed=True).order_by('-completed_at')[:5]
    pending_flashcards = Flashcard.objects.filter(
        user=request.user,
        next_review__lte=timezone.now()
    ).count()

    context = {
        'courses': courses,
        'metrics': metrics,
        'recent_attempts': recent_attempts,
        'pending_flashcards': pending_flashcards,
        'active_courses_count': courses.count(),
    }
    return render(request, 'progress/dashboard.html', context)