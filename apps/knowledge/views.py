from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from apps.courses.models import Topic
from .models import Concept, ConceptRelation
from .forms import ConceptForm, ConceptRelationForm, NoteForm

@login_required
def concept_detail_view(request, pk):
    concept = get_object_or_404(Concept, pk=pk, topic__course__owner=request.user)
    
    # Handle Relation creation
    if request.method == 'POST' and 'add_relation' in request.POST:
        relation_form = ConceptRelationForm(request.POST)
        # Limit target choices to concepts in user's courses
        relation_form.fields['target_concept'].queryset = Concept.objects.filter(topic__course__owner=request.user).exclude(pk=concept.pk)
        if relation_form.is_valid():
            rel = relation_form.save(commit=False)
            rel.source_concept = concept
            rel.save()
            return redirect('concept_detail', pk=concept.pk)
    else:
        relation_form = ConceptRelationForm()
        relation_form.fields['target_concept'].queryset = Concept.objects.filter(topic__course__owner=request.user).exclude(pk=concept.pk)

    # Handle Note creation
    if request.method == 'POST' and 'add_note' in request.POST:
        note_form = NoteForm(request.POST)
        if note_form.is_valid():
            note = note_form.save(commit=False)
            note.user = request.user
            note.concept = concept
            note.course = concept.topic.course
            note.save()
            return redirect('concept_detail', pk=concept.pk)
    else:
        note_form = NoteForm()

    outgoing_rels = concept.outgoing_relations.all()
    incoming_rels = concept.incoming_relations.all()
    notes = concept.notes.filter(user=request.user)

    return render(request, 'knowledge/concept_detail.html', {
        'concept': concept,
        'outgoing_rels': outgoing_rels,
        'incoming_rels': incoming_rels,
        'notes': notes,
        'relation_form': relation_form,
        'note_form': note_form,
    })

@login_required
def concept_create_view(request, topic_pk):
    topic = get_object_or_404(Topic, pk=topic_pk, course__owner=request.user)
    if request.method == 'POST':
        form = ConceptForm(request.POST)
        if form.is_valid():
            concept = form.save(commit=False)
            concept.topic = topic
            concept.save()
            return redirect('concept_detail', pk=concept.pk)
    else:
        form = ConceptForm()
    return render(request, 'knowledge/concept_form.html', {'form': form, 'topic': topic})