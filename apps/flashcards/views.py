from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from .models import Flashcard

@login_required
def flashcard_review_view(request):
    flashcards = Flashcard.objects.filter(user=request.user)
    current_card = flashcards.first()
    
    if request.method == 'POST' and current_card:
        rating = request.POST.get('rating')
        if rating in ['again', 'hard', 'good', 'easy']:
            current_card.last_rating = rating
            current_card.review_count += 1
            current_card.save()
        return redirect('flashcard_review')

    return render(request, 'flashcards/flashcard_review.html', {'card': current_card})