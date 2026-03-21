from django.urls import path
from .api_views import (
    SignupAPI,
    LoginAPI,
    LogoutAPI,
    TokenRefreshCookieAPI,
    ProfileAPI,
    ChangePasswordAPI,
    DeleteAccountAPI,
    DashboardAPI,
    CreateEventAPI,
    EventDetailAPI,
    UploadPhotosAPI,
    DeletePhotoAPI,
    GuestSearchAPI,
    DownloadZipAPI,
)

urlpatterns = [
    path("auth/signup/", SignupAPI.as_view()),
    path("auth/login/", LoginAPI.as_view()),
    path("auth/logout/", LogoutAPI.as_view()),
    path("auth/refresh/", TokenRefreshCookieAPI.as_view()),
    path("profile/", ProfileAPI.as_view()),
    path("profile/change-password/", ChangePasswordAPI.as_view()),
    path("account/delete/", DeleteAccountAPI.as_view()),
    path("dashboard/", DashboardAPI.as_view()),
    path("event/create/", CreateEventAPI.as_view()),
    path("event/<int:event_id>/", EventDetailAPI.as_view()),
    path("photos/upload/", UploadPhotosAPI.as_view()),
    path("photos/delete/", DeletePhotoAPI.as_view()),
    path("guest/search/", GuestSearchAPI.as_view()),
    path("photos/download/", DownloadZipAPI.as_view()),
]