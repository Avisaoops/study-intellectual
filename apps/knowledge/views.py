from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from apps.courses.models import Topic
from .models import Concept, ConceptRelation
from .forms import ConceptForm, ConceptRelationForm, NoteForm
from django.http import JsonResponse
from django.contrib.auth.decorators import login_required
from .models import Concept, ConceptRelation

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

        user_concepts = Concept.objects.filter(
            topic__course__owner=request.user
        )

        outgoing_rels = concept.outgoing_relations.filter(
            target_concept__in=user_concepts
        )

        incoming_rels = concept.incoming_relations.filter(
            source_concept__in=user_concepts
        )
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
@login_required
def knowledge_graph_page(request):
    """Renders the Knowledge Graph interactive page."""
    return render(request, 'knowledge/knowledge_graph.html')

@login_required
def knowledge_graph_api(request):
    """API endpoint returning nodes and edges from actual database records."""
    user_concepts = Concept.objects.filter(topic__course__owner=request.user)
    
    nodes = []
    for concept in user_concepts:
        nodes.append({
            'id': concept.id,
            'label': concept.title,
            'title': concept.definition,  # Tooltip on hover
            'group': concept.difficulty,
        })
        
    
    relations = ConceptRelation.objects.filter(
        source_concept__in=user_concepts,
        target_concept__in=user_concepts
    )

    
    edges = []
    for rel in relations:
        edges.append({
            'from': rel.source_concept_id,
            'to': rel.target_concept_id,
            'label': rel.get_relation_type_display(),
            'arrows': 'to',
        })
        
    return JsonResponse({'nodes': nodes, 'edges': edges})