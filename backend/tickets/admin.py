from django.contrib import admin

from . import models

for model in (models.Property, models.Client, models.ClientOffice, models.Floor, models.Department, models.IssueType):
    admin.site.register(model)


class ActivityInline(admin.TabularInline):
    model = models.TicketActivity
    extra = 0
    readonly_fields = ("actor", "action", "from_value", "to_value", "comment", "created_at")


@admin.register(models.Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ("__str__", "office", "department", "status", "assigned_worker", "created_at")
    list_filter = ("status", "department")
    inlines = [ActivityInline]


@admin.register(models.Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("idempotency_key", "recipient", "status", "attempts", "created_at", "sent_at")
    list_filter = ("status",)
