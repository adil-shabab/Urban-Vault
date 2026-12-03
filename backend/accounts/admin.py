from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class AppUserAdmin(UserAdmin):
    list_display = ("username", "first_name", "last_name", "role", "designation", "department", "client_office")
    list_filter = ("role", "department")
    fieldsets = UserAdmin.fieldsets + (("Helpdesk", {"fields": ("role", "designation", "department", "client_office")}),)
