
from datetime import timedelta

from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.utils import timezone

from .models import Flashcard


REVIEW_INTERVALS = {
    'again': timedelta(minutes=10),
    'hard': timedelta(days=1),
    'good': timedelta(days=3),
    'easy': timedelta(days=7),
}


@login_required
def flashcard_review_view(request):
    now = timezone.now()

    # Only show the current user's cards that are due for review.
    due_flashcards = Flashcard.objects.filter(
        user=request.user,
        next_review__lte=now
    ).order_by('next_review', 'created_at')

    current_card = due_flashcards.first()

    if request.method == 'POST' and current_card:
        rating = request.POST.get('rating')

        if rating in REVIEW_INTERVALS:
            current_card.last_rating = rating
            current_card.review_count += 1
            current_card.next_review = now + REVIEW_INTERVALS[rating]

            current_card.save(update_fields=[
                'last_rating',
                'review_count',
                'next_review',
            ])

        return redirect('flashcard_review')

    return render(
        request,
        'flashcards/flashcard_review.html',
        {'card': current_card}
    )
