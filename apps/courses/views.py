from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from .models import Course, Topic
from .forms import CourseForm, TopicForm

@login_required
def course_list_view(request):
    courses = Course.objects.filter(owner=request.user).order_by('-updated_at')
    return render(request, 'courses/course_list.html', {'courses': courses})

@login_required
def course_detail_view(request, pk):
    course = get_object_or_404(Course, pk=pk, owner=request.user)
    topics = course.topics.all()
    
    if request.method == 'POST':
        topic_form = TopicForm(request.POST)
        if topic_form.is_valid():
            topic = topic_form.save(commit=False)
            topic.course = course
            topic.save()
            return redirect('course_detail', pk=course.pk)
    else:
        topic_form = TopicForm()

    return render(request, 'courses/course_detail.html', {
        'course': course,
        'topics': topics,
        'topic_form': topic_form
    })

@login_required
def course_create_view(request):
    if request.method == 'POST':
        form = CourseForm(request.POST)
        if form.is_valid():
            course = form.save(commit=False)
            course.owner = request.user
            course.save()
            return redirect('course_detail', pk=course.pk)
    else:
        form = CourseForm()
    return render(request, 'courses/course_form.html', {'form': form})