"""
One error shape for every API failure:

    {"error": {"code": "<machine_code>", "message": "<human text>", "details": {...}}}

The frontend relies on `code` to choose the right UI state (validation,
permission, invalid transition, ...) and on `details` for per-field errors.
"""

import logging

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("tickets.api")


class InvalidTransition(exceptions.APIException):
    """Raised when an action is not allowed in the ticket's current state."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "invalid_transition"
    default_detail = "This action is not allowed in the ticket's current state."


CODE_BY_EXCEPTION = {
    exceptions.ValidationError: "validation_error",
    exceptions.NotAuthenticated: "not_authenticated",
    exceptions.AuthenticationFailed: "authentication_failed",
    exceptions.PermissionDenied: "permission_denied",
    exceptions.NotFound: "not_found",
    exceptions.MethodNotAllowed: "method_not_allowed",
    exceptions.Throttled: "throttled",
    exceptions.ParseError: "parse_error",
}


def _message_for(exc, data):
    if isinstance(exc, exceptions.ValidationError):
        return "Some fields are invalid. Please check and try again."
    if isinstance(data, dict) and "detail" in data:
        return str(data["detail"])
    return str(exc)


def api_exception_handler(exc, context):
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = exceptions.PermissionDenied()

    response = exception_handler(exc, context)
    if response is None:
        # Unexpected error: log it with the request path only (no payloads).
        request = context.get("request")
        logger.exception("unhandled_api_error path=%s", getattr(request, "path", "?"))
        return Response(
            {"error": {"code": "server_error", "message": "Something went wrong. Please try again.", "details": {}}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = getattr(exc, "default_code", None) if isinstance(exc, InvalidTransition) else None
    if code is None:
        code = next((c for cls, c in CODE_BY_EXCEPTION.items() if isinstance(exc, cls)), "error")

    details = response.data if isinstance(exc, exceptions.ValidationError) else {}
    if isinstance(details, list):
        details = {"non_field_errors": details}

    response.data = {"error": {"code": code, "message": _message_for(exc, response.data), "details": details}}
    return response
