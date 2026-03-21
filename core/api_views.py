import json
import re
import secrets
import numpy as np
import cv2
import io
import zipfile
import insightface
import logging

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.http import HttpResponse
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Event, Photo, Profile, encrypt_photo_data, encrypt_pin, decrypt_pin
from .serializers import EventSerializer, GuestEventSerializer, PhotoSerializer, UserSerializer
from .anti_spoof import check_liveness

logger = logging.getLogger(__name__)

# --- AI SETUP ---
face_model = insightface.app.FaceAnalysis()
face_model.prepare(ctx_id=-1, det_size=(640, 640)) 
MATCH_THRESHOLD = 0.765

# --- CONSTANTS ---
ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
MAX_USERNAME_LENGTH = 150

# Magic byte signatures for image validation
IMAGE_MAGIC_BYTES = {
    b'\xff\xd8\xff': 'image/jpeg',       # JPEG
    b'\x89PNG\r\n\x1a\n': 'image/png',   # PNG
    b'RIFF': 'image/webp',               # WebP (checked with WEBP at offset 8)
}

# --- CUSTOM THROTTLES ---
# Removed to comply with unmetered functionality


# --- AUTH COOKIE HELPERS ---
def _set_auth_cookies(response, refresh):
    """set jwt cookies on response"""
    access_token = str(refresh.access_token)
    refresh_token = str(refresh)
    
    response.set_cookie(
        key=settings.JWT_AUTH_COOKIE,
        value=access_token,
        max_age=int(settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'].total_seconds()),
        httponly=True,
        secure=settings.JWT_AUTH_COOKIE_SECURE,
        samesite=settings.JWT_AUTH_COOKIE_SAMESITE,
        path='/',
    )
    response.set_cookie(
        key=settings.JWT_AUTH_REFRESH_COOKIE,
        value=refresh_token,
        max_age=int(settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME'].total_seconds()),
        httponly=True,
        secure=settings.JWT_AUTH_COOKIE_SECURE,
        samesite=settings.JWT_AUTH_COOKIE_SAMESITE,
        path='/',
    )
    return response

def _clear_auth_cookies(response):
    """remove jwt cookies from response"""
    response.delete_cookie(settings.JWT_AUTH_COOKIE, path='/')
    response.delete_cookie(settings.JWT_AUTH_REFRESH_COOKIE, path='/')
    return response

# --- VALIDATION HELPERS ---
def _validate_image_file(f, max_size=None):
    """check if uploaded file is actually an image using magic bytes and mime type"""
    if not f:
        return False, "No file provided."
    if f.size == 0:
        return False, "Empty file uploaded."
    if max_size and f.size > max_size:
        return False, f"File too large. Maximum size is {max_size // (1024 * 1024)}MB."
    if f.content_type not in ALLOWED_IMAGE_TYPES:
        return False, f"Invalid file type '{f.content_type}'. Allowed: JPEG, PNG, WebP."
    
    # Magic-byte validation: read header and verify actual file content
    try:
        header = f.read(12)
        f.seek(0)  # Reset file pointer for subsequent reads
        
        is_valid_content = False
        if header[:3] == b'\xff\xd8\xff':
            is_valid_content = True  # JPEG
        elif header[:8] == b'\x89PNG\r\n\x1a\n':
            is_valid_content = True  # PNG
        elif header[:4] == b'RIFF' and header[8:12] == b'WEBP':
            is_valid_content = True  # WebP
        
        if not is_valid_content:
            return False, "File content does not match a valid image format. Upload a real JPEG, PNG, or WebP image."
    except Exception:
        return False, "Could not read file header for validation."
    
    return True, None

def _sanitize_string(value, max_length=200):
    """clean up string and keep it under max length"""
    if not value or not isinstance(value, str):
        return ""
    return value.strip()[:max_length]

def _validate_username(username):
    """make sure username is valid and not too crazy"""
    if not username or not isinstance(username, str):
        return False, "Username is required."
    username = username.strip()
    if len(username) < 3:
        return False, "Username must be at least 3 characters."
    if len(username) > MAX_USERNAME_LENGTH:
        return False, f"Username cannot exceed {MAX_USERNAME_LENGTH} characters."
    if not re.match(r'^[a-zA-Z0-9_]+$', username):
        return False, "Username can only contain letters, numbers, and underscores."
    return True, None

def _extract_face_features(image_bytes):
    try:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return []
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        faces = face_model.get(img_rgb)
        return [f.embedding.tolist() for f in faces]
    except Exception as e:
        logger.error(f"Face extraction failed: {e}")
        return []

def cosine_distance(a, b):
    a_norm = np.linalg.norm(a)
    b_norm = np.linalg.norm(b)
    if a_norm == 0 or b_norm == 0:
        return 1.0
    a = a / a_norm
    b = b / b_norm
    return 1 - np.dot(a, b)

# --- AUTH ---
class SignupAPI(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get("username", "")
        email = request.data.get("email", "")
        password = request.data.get("password", "")

        # Validate username
        valid, err = _validate_username(username)
        if not valid:
            return Response({"error": err}, status=400)
        username = username.strip()

        # Validate email
        email = email.strip()
        if not email or not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
            return Response({"error": "Please provide a valid email address."}, status=400)

        # Validate password
        if not password or len(password) < 8:
            return Response({"error": "Password must be at least 8 characters."}, status=400)

        if User.objects.filter(username=username).exists():
            return Response({"error": "Username taken"}, status=400)
        if User.objects.filter(email=email).exists():
            return Response({"error": "Email already registered"}, status=400)

        user = User.objects.create_user(username=username, email=email, password=password)
        refresh = RefreshToken.for_user(user)
        response = Response({"message": "Account created successfully."})
        _set_auth_cookies(response, refresh)
        return response

class LoginAPI(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = _sanitize_string(request.data.get("username", ""), MAX_USERNAME_LENGTH)
        password = request.data.get("password", "")
        if not username or not password:
            return Response({"error": "Username and password are required."}, status=400)
        user = authenticate(username=username, password=password)
        if not user:
            return Response({"error": "Invalid credentials"}, status=401)
        refresh = RefreshToken.for_user(user)
        response = Response({"message": "Login successful."})
        _set_auth_cookies(response, refresh)
        return response

class LogoutAPI(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        response = Response({"message": "Logged out."})
        _clear_auth_cookies(response)
        return response

class TokenRefreshCookieAPI(APIView):
    """refresh token using the cookie we have"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.COOKIES.get(settings.JWT_AUTH_REFRESH_COOKIE)
        if not refresh_token:
            return Response({"error": "No refresh token."}, status=401)
        try:
            refresh = RefreshToken(refresh_token)
            # Set new access token cookie
            response = Response({"message": "Token refreshed."})
            response.set_cookie(
                key=settings.JWT_AUTH_COOKIE,
                value=str(refresh.access_token),
                max_age=int(settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'].total_seconds()),
                httponly=True,
                secure=settings.JWT_AUTH_COOKIE_SECURE,
                samesite=settings.JWT_AUTH_COOKIE_SAMESITE,
                path='/',
            )
            return response
        except Exception:
            response = Response({"error": "Invalid or expired refresh token."}, status=401)
            _clear_auth_cookies(response)
            return response

# --- DASHBOARD & PROFILE ---
class DashboardAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        events = Event.objects.filter(created_by=request.user).order_by("-created_at")
        recent = Photo.objects.filter(event__created_by=request.user).order_by("-uploaded_at")[:8]
        
        gallery_data = []
        for p in recent:
            gallery_data.append({
                "id": p.id,
                "data_uri": p.get_data_uri,
                "event_code": p.event.code,
                "uploaded_at": p.uploaded_at
            })

        return Response({
            "events": EventSerializer(events, many=True).data,
            "gallery": gallery_data,
            "stats": {
                "total_events": events.count(),
                "total_photos": Photo.objects.filter(event__created_by=request.user).count()
            }
        })

class ProfileAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        return Response(UserSerializer(request.user).data)
    
    def put(self, request):
        user = request.user
        if "email" in request.data:
            email = request.data["email"].strip()
            if email and re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
                user.email = email
        if "avatar" in request.FILES:
            f = request.FILES["avatar"]
            valid, err = _validate_image_file(f)
            if not valid:
                return Response({"error": err}, status=400)
            p, _ = Profile.objects.get_or_create(user=user)
            p.avatar = encrypt_photo_data(f.read())
            p.mime_type = f.content_type
            p.save()
        user.save()
        return Response(UserSerializer(user).data)

class ChangePasswordAPI(APIView):
    """endpoint to let logged in users change password"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        current_password = request.data.get("current_password", "")
        new_password = request.data.get("new_password", "")

        if not current_password or not new_password:
            return Response({"error": "Both current and new passwords are required."}, status=400)

        # Verify current password
        user = authenticate(username=request.user.username, password=current_password)
        if not user:
            return Response({"error": "Current password is incorrect."}, status=403)

        # Validate new password strength using Django validators
        try:
            validate_password(new_password, user=request.user)
        except ValidationError as e:
            return Response({"error": e.messages[0]}, status=400)

        request.user.set_password(new_password)
        request.user.save()

        # Issue new tokens via cookies
        refresh = RefreshToken.for_user(request.user)
        response = Response({"message": "Password changed successfully."})
        _set_auth_cookies(response, refresh)
        return response

class DeleteAccountAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def delete(self, request):
        password = request.data.get("password", "")
        if not password:
            return Response({"error": "Password is required to delete your account."}, status=400)
        user = authenticate(username=request.user.username, password=password)
        if not user:
            return Response({"error": "Incorrect password."}, status=403)
        request.user.delete()
        response = Response({"message": "Deleted"})
        _clear_auth_cookies(response)
        return response

# --- EVENTS ---
class CreateEventAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        import qrcode
        
        name = _sanitize_string(request.data.get("name", ""), 200)
        access_pin = _sanitize_string(request.data.get("access_pin", ""), 32)
        encrypted_pin = encrypt_pin(access_pin) if access_pin else ""
        show_photographer = request.data.get("show_photographer", True)
        
        # Use secrets.token_urlsafe for cryptographically strong, 16-char event codes
        code = secrets.token_urlsafe(12)[:16].upper()
        
        qr = qrcode.QRCode(box_size=10, border=4)
        qr.add_data(code)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white")
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        
        event = Event.objects.create(
            name=name,
            code=code,
            qr_code=buf.getvalue(),
            created_by=request.user,
            access_pin=encrypted_pin,
            show_photographer=bool(show_photographer),
        )
        return Response(EventSerializer(event).data)

class EventDetailAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, event_id):
        event = get_object_or_404(Event, id=event_id, created_by=request.user)
        photos = event.photos.all().order_by("-uploaded_at")
        return Response({
            "event": EventSerializer(event).data,
            "photos": PhotoSerializer(photos, many=True).data
        })

    def put(self, request, event_id):
        event = get_object_or_404(Event, id=event_id, created_by=request.user)
        if "name" in request.data:
            event.name = _sanitize_string(request.data.get("name", ""), 200)
        if "access_pin" in request.data:
            new_pin = _sanitize_string(request.data.get("access_pin", ""), 32)
            event.access_pin = encrypt_pin(new_pin) if new_pin else ""
        if "show_photographer" in request.data:
            event.show_photographer = bool(request.data.get("show_photographer", True))
        event.save()
        return Response(EventSerializer(event).data)

    def delete(self, request, event_id):
        event = get_object_or_404(Event, id=event_id, created_by=request.user)
        event.delete()
        return Response({"message": "Deleted"})

class UploadPhotosAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            event = Event.objects.get(id=request.data.get("event_id"), created_by=request.user)
        except Event.DoesNotExist:
            return Response({"error": "Event not found"}, status=404)
        
        files = request.FILES.getlist("photos")
        if not files:
            return Response({"error": "No photos provided."}, status=400)
        
        # Validate all files first before saving any
        for f in files:
            valid, err = _validate_image_file(f)
            if not valid:
                return Response({"error": f"File '{f.name}': {err}"}, status=400)
        
        count = 0
        for p in files:
            b = p.read()
            vectors = _extract_face_features(b)
            # Encrypt photo binary before storing
            encrypted_image = encrypt_photo_data(b)
            photo = Photo(event=event, image=encrypted_image, mime_type=p.content_type)
            photo.set_vectors(vectors)  # Encrypted vectors
            photo.save()
            count += 1
        return Response({"message": f"Uploaded {count}"})

class DeletePhotoAPI(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        ids = request.data.get("photo_ids", [])
        if not isinstance(ids, list) or not ids:
            return Response({"error": "No photo IDs provided."}, status=400)
        # Only allow integers
        try:
            ids = [int(i) for i in ids]
        except (ValueError, TypeError):
            return Response({"error": "Invalid photo ID format."}, status=400)
        Photo.objects.filter(id__in=ids, event__created_by=request.user).delete()
        return Response({"message": "Deleted"})

# --- GUEST (CSRF exempt — these use event codes, not cookies, for auth) ---
@method_decorator(csrf_exempt, name='dispatch')
class GuestSearchAPI(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        code = request.data.get("event_code")
        qr_file = request.FILES.get("qr_upload")
        selfie = request.FILES.get("photo")
        selfie_frame2 = request.FILES.get("photo_frame2")  # Second frame for liveness

        # Privacy consent check
        consent = request.data.get("consent")
        if not consent or str(consent).lower() not in ('true', '1', 'yes'):
            return Response({"error": "You must consent to the privacy terms before searching."}, status=400)

        # Validate QR file if provided
        if qr_file:
            valid, err = _validate_image_file(qr_file, max_size=10 * 1024 * 1024)
            if not valid:
                return Response({"error": f"QR image: {err}"}, status=400)

        if not code and qr_file:
            try:
                nparr = np.frombuffer(qr_file.read(), np.uint8)
                img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                det = cv2.QRCodeDetector()
                data, _, _ = det.detectAndDecode(img)
                if data: code = data
            except Exception as e:
                logger.warning(f"QR decode failed: {e}")
        
        if not code or not selfie:
            return Response({"error": "Missing Event Code or Selfie"}, status=400)

        # Validate selfie
        valid, err = _validate_image_file(selfie)
        if not valid:
            return Response({"error": f"Selfie: {err}"}, status=400)

        # Validate second frame if provided
        if selfie_frame2:
            valid, err = _validate_image_file(selfie_frame2)
            if not valid:
                return Response({"error": f"Second frame: {err}"}, status=400)

        code = _sanitize_string(code, 64)
        
        try:
            event = Event.objects.get(code=code)
        except Event.DoesNotExist:
            return Response({"error": "Invalid Event Code"}, status=404)

        # Access PIN check
        if event.access_pin:
            provided_pin = _sanitize_string(request.data.get("access_pin", ""), 32)
            if provided_pin != decrypt_pin(event.access_pin):
                return Response({"error": "Invalid access PIN for this event."}, status=403)
        # Read selfie bytes (needed for both liveness check and face matching)
        selfie_bytes = selfie.read()

        # Anti-spoofing: run liveness check when second frame is provided
        # (camera mode sends both frames + intermediates; file-upload mode sends only one)
        if not selfie_frame2:
            return Response({"error": "Live selfie verification required. Please use the camera."}, status=400)

        frame2_bytes = selfie_frame2.read()

        # read intermediate frames to make sure movement is smooth
        intermediate_frames = []
        intermediate_count = int(request.data.get('intermediate_count', 0))
        for i in range(min(intermediate_count, 6)):  # cap at 6 frames
            f = request.FILES.get(f'photo_intermediate_{i}')
            if f:
                valid, err = _validate_image_file(f)
                if valid:
                    intermediate_frames.append(f.read())

        is_live, reason = check_liveness(
            selfie_bytes, frame2_bytes, face_model,
            intermediate_frames=intermediate_frames
        )
        if not is_live:
            return Response({"error": reason}, status=403)

        q_vecs = _extract_face_features(selfie_bytes)
        if not q_vecs:
            return Response({"error": "No face detected in selfie. Please try again with a clearer photo."}, status=400)

        results = []
        probes = [np.array(x) for x in q_vecs]
        
        for p in event.photos.all():
            stored = [np.array(x) for x in p.get_vectors()]
            match = False
            best = 1.0
            for pr in probes:
                for st in stored:
                    d = cosine_distance(pr, st)
                    if d < best: best = d
                    if d <= MATCH_THRESHOLD: match = True
            if match:
                results.append({"photo": PhotoSerializer(p).data, "distance": best, "is_match": True})
        
        # Use GuestEventSerializer to respect show_photographer setting
        return Response({
            "matches": sorted(results, key=lambda x: x["distance"]),
            "event": GuestEventSerializer(event).data,
            "threshold": MATCH_THRESHOLD,
            "total_checked": event.photos.count()
        })

@method_decorator(csrf_exempt, name='dispatch')
class DownloadZipAPI(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        ids = request.data.get("photo_ids", [])
        event_code = request.data.get("event_code", "")
        
        if not isinstance(ids, list) or not ids:
            return Response({"error": "No photo IDs provided."}, status=400)
        
        if not event_code:
            return Response({"error": "Event code is required."}, status=400)
        
        event_code = _sanitize_string(event_code, 64)
        
        # Verify event exists
        try:
            event = Event.objects.get(code=event_code)
        except Event.DoesNotExist:
            return Response({"error": "Invalid event code."}, status=404)
        
        # Access PIN check for download too
        if event.access_pin:
            provided_pin = _sanitize_string(request.data.get("access_pin", ""), 32)
            if provided_pin != decrypt_pin(event.access_pin):
                return Response({"error": "Invalid access PIN for this event."}, status=403)
        
        # Validate IDs are integers
        try:
            ids = [int(i) for i in ids]
        except (ValueError, TypeError):
            return Response({"error": "Invalid photo ID format."}, status=400)
        
        # Only allow downloading photos that belong to this event
        photos = Photo.objects.filter(id__in=ids, event=event)
        if not photos.exists():
            return Response({"error": "No photos found for this event."}, status=404)
        
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            for p in photos:
                # Decrypt photo before adding to zip
                raw_image = p.get_raw_image()
                z.writestr(f"photo_{p.id}.jpg", raw_image)
        buf.seek(0)
        res = HttpResponse(buf, content_type="application/zip")
        res["Content-Disposition"] = "attachment; filename=memories.zip"
        return res