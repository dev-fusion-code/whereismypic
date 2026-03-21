"""
custom jwt login that gets tokens from cookies.
falls back to header if needed.
"""
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from django.conf import settings
from rest_framework.authentication import CSRFCheck
from rest_framework import exceptions

def enforce_csrf(request):
    """
    make sure request is safe when using cookies for login.
    """
    def dummy_get_response(request):  # pragma: no cover
        return None

    check = CSRFCheck(dummy_get_response)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied('CSRF Failed: %s' % reason)


class CookieJWTAuthentication(JWTAuthentication):
    """
    try logging in with cookies first, then header if that doesn't work.
    """

    def authenticate(self, request):
        # 1. try reading jwt from the cookie
        raw_token = request.COOKIES.get(settings.JWT_AUTH_COOKIE)
        if raw_token:
            try:
                validated_token = self.get_validated_token(raw_token)
                enforce_csrf(request)
                return self.get_user(validated_token), validated_token
            except (InvalidToken, TokenError):
                pass  # cookie logic failed, try header

        # 2. fall back to header
        return super().authenticate(request)
