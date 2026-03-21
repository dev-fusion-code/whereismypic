from django.contrib import admin
from .models import Event, Photo

@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "created_by", "created_at")
    search_fields = ("code", "name")
    list_filter = ("created_at",)
    ordering = ("-created_at",)


@admin.register(Photo)
class PhotoAdmin(admin.ModelAdmin):
    list_display = ("id", "event", "uploaded_at", "face_count")
    list_filter = ("event", "uploaded_at")
    search_fields = ("event__code",)
    readonly_fields = ("uploaded_at",)

    def face_count(self, obj):
        return len(obj.get_vectors())
    face_count.short_description = "Faces detected"