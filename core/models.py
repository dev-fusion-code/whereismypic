import json
import base64
import hashlib
import logging

from django.db import models
from django.conf import settings
from django.contrib.auth.models import User
from django.db.models.signals import post_save
from django.dispatch import receiver

logger = logging.getLogger(__name__)

# --- Face Vector Encryption Utilities ---
def _get_fernet():
    """load multifernet when needed"""
    from cryptography.fernet import Fernet, MultiFernet
    
    # Primary key from IMAGE_ENCRYPTION_KEY
    primary_key = settings.IMAGE_ENCRYPTION_KEY.encode()
    primary_fernet = Fernet(primary_key)
    
    # fallback key for older stuff generated from secret key
    fallback_key_bytes = hashlib.sha256(settings.SECRET_KEY.encode()).digest()
    fallback_fernet = Fernet(base64.urlsafe_b64encode(fallback_key_bytes))
    
    return MultiFernet([primary_fernet, fallback_fernet])

def encrypt_vectors(vectors_json):
    """encrypt the face vectors and add 'ENC:' prefix"""
    try:
        f = _get_fernet()
        encrypted = f.encrypt(vectors_json.encode('utf-8'))
        return 'ENC:' + encrypted.decode('utf-8')
    except Exception as e:
        logger.error(f"Face vector encryption failed: {e}")
        return vectors_json  # Fallback: store plaintext

def decrypt_vectors(stored_value):
    """decrypt face vectors, works for both old plaintext and new encrypted ones"""
    if not stored_value or not stored_value.startswith('ENC:'):
        return stored_value  # Legacy plaintext — return as-is
    try:
        f = _get_fernet()
        decrypted = f.decrypt(stored_value[4:].encode('utf-8'))
        return decrypted.decode('utf-8')
    except Exception as e:
        logger.error(f"Face vector decryption failed: {e}")
        return '[]'  # Safe fallback


# --- Photo Binary Encryption ---
_FERNET_PREFIX = b'gAAAAA'  # All Fernet tokens start with this

def encrypt_photo_data(raw_bytes):
    """encrypt raw photo data"""
    try:
        f = _get_fernet()
        return f.encrypt(raw_bytes)
    except Exception as e:
        logger.error(f"Photo encryption failed: {e}")
        return raw_bytes  # Fallback: store unencrypted

def decrypt_photo_data(stored_bytes):
    """decrypt photo, checks if it's fernet or just plain data"""
    if not stored_bytes:
        return stored_bytes
    raw = bytes(stored_bytes)
    # Fernet tokens always start with 'gAAAAA' — raw images never do
    if raw[:6] == _FERNET_PREFIX:
        try:
            f = _get_fernet()
            return f.decrypt(raw)
        except Exception as e:
            logger.error(f"Photo decryption failed: {e}")
            return raw  # Return as-is if decryption fails
    return raw  # Legacy unencrypted photo


# --- PIN Encryption ---
def encrypt_pin(pin):
    if not pin: return ""
    try:
        f = _get_fernet()
        return 'PIN:' + f.encrypt(pin.encode('utf-8')).decode('utf-8')
    except Exception as e:
        logger.error(f"PIN encryption failed: {e}")
        return pin

def decrypt_pin(stored_pin):
    if not stored_pin: return ""
    # used pbkdf2 briefly before, can't be reversed so just prompt reset
    if stored_pin.startswith('pbkdf2_'):
        return "[Reset Required]"
    if stored_pin.startswith('PIN:'):
        try:
            f = _get_fernet()
            return f.decrypt(stored_pin[4:].encode('utf-8')).decode('utf-8')
        except Exception as e:
            logger.error(f"PIN decryption failed: {e}")
            return ""
    return stored_pin  # legacy plaintext


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    avatar = models.BinaryField(null=True, blank=True)
    mime_type = models.CharField(max_length=50, default="image/jpeg")

    @property
    def get_avatar_uri(self):
        if self.avatar:
            raw = decrypt_photo_data(self.avatar)
            if raw:
                b64 = base64.b64encode(raw).decode("utf-8")
                return f"data:{self.mime_type};base64,{b64}"
        return None

class Event(models.Model):
    name = models.CharField(max_length=200, blank=True)
    code = models.CharField(max_length=64, unique=True)
    qr_code = models.BinaryField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name="events")
    created_at = models.DateTimeField(auto_now_add=True)
    # Security fields
    access_pin = models.CharField(max_length=128, blank=True, default='')
    show_photographer = models.BooleanField(default=True)

    def __str__(self):
        return f"Event {self.code} - {self.name or 'Unnamed'}"

    @property
    def get_qr_uri(self):
        if self.qr_code:
            b64 = base64.b64encode(bytes(self.qr_code)).decode("utf-8")
            return f"data:image/png;base64,{b64}"
        return ""

class Photo(models.Model):
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="photos")
    image = models.BinaryField()
    mime_type = models.CharField(max_length=50, default="image/jpeg")
    face_vectors = models.TextField(blank=True, default="[]")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def get_vectors(self):
        """decrypt face vectors into a list"""
        try:
            decrypted = decrypt_vectors(self.face_vectors)
            return json.loads(decrypted)
        except Exception:
            return []

    def set_vectors(self, vectors_list):
        """encrypt face vectors into string"""
        json_str = json.dumps(vectors_list)
        self.face_vectors = encrypt_vectors(json_str)

    def get_raw_image(self):
        """get the unencrypted image bytes"""
        return decrypt_photo_data(self.image)

    def __str__(self):
        return f"Photo {self.pk} (Event {self.event.code})"
    
    @property
    def get_data_uri(self):
        raw = self.get_raw_image()
        if raw:
            b64 = base64.b64encode(raw).decode("utf-8")
            return f"data:{self.mime_type};base64,{b64}"
        return ""

@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.create(user=instance)