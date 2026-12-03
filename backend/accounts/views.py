from django.conf import settings
from django.contrib.auth import authenticate
from rest_framework import serializers, status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import User


class LoginThrottle(AnonRateThrottle):
    rate = "20/min"


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


def user_payload(user):
    data = {
        "id": user.id,
        "username": user.username,
        "name": user.display_name,
        "role": user.role,
        "role_label": user.display_role,
        "department": user.department.name if user.department_id else None,
        "client_office": user.client_office.label if user.client_office_id else None,
    }
    return data


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = authenticate(request, **serializer.validated_data)
    if user is None:
        return Response(
            {"error": {"code": "invalid_credentials", "message": "Invalid username or password.", "details": {}}},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if user.role not in User.Role.values:
        # e.g. an admin made with `createsuperuser`: it can use /admin/, but has no place in the helpdesk app.
        return Response(
            {
                "error": {
                    "code": "no_helpdesk_role",
                    "message": "This account has no helpdesk role. Use the admin site, or ask for a helpdesk account.",
                    "details": {},
                }
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": user_payload(user)})


@api_view(["POST"])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET"])
def me(request):
    return Response(user_payload(request.user))


@api_view(["GET"])
@permission_classes([AllowAny])
def demo_accounts(request):
    """Seeded accounts for the login-screen switcher (usernames only; login is still real)."""
    if not settings.DEMO_MODE:
        return Response([])
    order = {r: i for i, r in enumerate(User.Role.values)}
    users = sorted(
        User.objects.filter(is_superuser=False).select_related("department", "client_office__client"),
        key=lambda u: (order.get(u.role, 9), u.username),
    )
    return Response([user_payload(u) for u in users])
