from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.utils import timezone
from .models import Quiz, QuizAttempt
from django.db.models import Q
@login_required
def quiz_detail_view(request, pk):
    accessible_quizzes = Quiz.objects.filter(
    Q(course__isnull=True) | Q(course__owner=request.user),
    Q(topic__isnull=True) | Q(topic__course__owner=request.user),
    Q(concept__isnull=True) | Q(concept__topic__course__owner=request.user),
    ).filter(
        Q(course__isnull=False)
        | Q(topic__isnull=False)
        | Q(concept__isnull=False)
    )

    quiz = get_object_or_404(accessible_quizzes, pk=pk)
    questions = quiz.questions.all()
    
    if request.method == 'POST':
        correct_count = 0
        total_questions = questions.count()
        
        for q in questions:
            user_answer = request.POST.get(f'question_{q.id}')
            if user_answer and user_answer.strip().upper() == q.correct_option.strip().upper():
                correct_count += 1
                
        score = (correct_count / total_questions * 100) if total_questions > 0 else 0
        attempt = QuizAttempt.objects.create(
            user=request.user,
            quiz=quiz,
            score=score,
            completed=True,
            completed_at=timezone.now()
        )
        return redirect('quiz_result', attempt_pk=attempt.pk)
        
    return render(request, 'quizzes/quiz_detail.html', {'quiz': quiz, 'questions': questions})

@login_required
def quiz_result_view(request, attempt_pk):
    attempt = get_object_or_404(QuizAttempt, pk=attempt_pk, user=request.user)
    return render(request, 'quizzes/quiz_result.html', {'attempt': attempt})