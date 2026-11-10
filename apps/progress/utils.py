from apps.quizzes.models import QuizAttempt
from apps.flashcards.models import Flashcard

def calculate_user_metrics(user):
    """Calculates real learning metrics from user quiz attempts and flashcards."""
    attempts = QuizAttempt.objects.filter(user=user, completed=True)
    flashcards = Flashcard.objects.filter(user=user)

    # 1. Understanding: Average quiz score
    if attempts.exists():
        understanding = sum(a.score for a in attempts) / attempts.count()
    else:
        understanding = 0.0

    # 2. Recall: Percentage of flashcards rated 'good' or 'easy' or reviewed successfully
    if flashcards.exists():
        successful_reviews = flashcards.filter(last_rating__in=['good', 'easy']).count()
        recall = (successful_reviews / flashcards.count()) * 100
    else:
        recall = 0.0

    # 3. Application: Derived from quiz consistency & understanding
    application = min(100.0, understanding * 0.9 + (10.0 if attempts.count() >= 3 else 0.0))

    # 4. Exam Readiness: Composite metric
    exam_readiness = (understanding * 0.4) + (recall * 0.4) + (application * 0.2)

    return {
        'understanding': round(understanding, 1),
        'recall': round(recall, 1),
        'application': round(application, 1),
        'exam_readiness': round(exam_readiness, 1),
    }