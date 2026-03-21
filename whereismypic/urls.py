from django.contrib import admin
from django.urls import path, include, re_path
from django.views.static import serve
from django.conf import settings
import os
from core.views import frontend_view

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # API Routes
    path('api/', include('core.api_urls')),
    
    # Serve Vite public assets
    path('favicon.png', serve, {
        'document_root': os.path.join(settings.BASE_DIR, 'frontend/dist'),
        'path': 'favicon.png'
    }),
    path('favicon.ico', serve, {
        'document_root': os.path.join(settings.BASE_DIR, 'frontend/dist'),
        'path': 'favicon.png'
    }),
    
    # Catch-all for React Frontend
    # This matches any URL that doesn't start with admin/ or api/
    re_path(r'^.*$', frontend_view, name='frontend'),
]