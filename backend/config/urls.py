from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from accounts import views as account_views
from tickets import views as ticket_views

router = DefaultRouter(trailing_slash=True)
router.register("tickets", ticket_views.TicketViewSet, basename="ticket")

api = [
    path("auth/login/", account_views.login),
    path("auth/logout/", account_views.logout),
    path("auth/me/", account_views.me),
    path("auth/demo-accounts/", account_views.demo_accounts),
    path("dashboard/", ticket_views.dashboard),
    path("meta/", ticket_views.meta),
    path("meta/quick-issues/", ticket_views.quick_issues),
    path("", include(router.urls)),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api)),
    path("health/", lambda request: JsonResponse({"status": "ok"})),
]
