from django.contrib import admin
from .models import Concept, ConceptRelation, Note, Resource

admin.site.register(Concept)
admin.site.register(ConceptRelation)
admin.site.register(Note)
admin.site.register(Resource)