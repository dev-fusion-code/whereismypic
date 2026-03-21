from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Event, Photo, Profile, decrypt_pin

class ProfileSerializer(serializers.ModelSerializer):
    avatar_url = serializers.ReadOnlyField(source='get_avatar_uri')
    
    class Meta:
        model = Profile
        fields = ['avatar_url', 'mime_type']

class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'profile']

class PhotoSerializer(serializers.ModelSerializer):
    data_uri = serializers.ReadOnlyField(source='get_data_uri')
    
    class Meta:
        model = Photo
        fields = ['id', 'event', 'uploaded_at', 'data_uri']

class EventSerializer(serializers.ModelSerializer):
    """serializer for event owners, includes everything"""
    photo_count = serializers.IntegerField(source='photos.count', read_only=True)
    qr_uri = serializers.ReadOnlyField(source='get_qr_uri')
    photographer = serializers.SerializerMethodField()
    access_pin = serializers.SerializerMethodField()
    
    class Meta:
        model = Event
        fields = ['id', 'name', 'code', 'created_at', 'photo_count', 'qr_uri', 
                  'photographer', 'access_pin', 'show_photographer']

    def get_photographer(self, obj):
        user = obj.created_by
        avatar_uri = None
        if hasattr(user, 'profile'):
            avatar_uri = user.profile.get_avatar_uri
        return {
            'name': user.get_full_name() or user.username,
            'avatar': avatar_uri
        }

    def get_access_pin(self, obj):
        return decrypt_pin(obj.access_pin)

class GuestEventSerializer(serializers.ModelSerializer):
    """serializer for guests, hides photographer info if they turned it off"""
    photo_count = serializers.IntegerField(source='photos.count', read_only=True)
    photographer = serializers.SerializerMethodField()
    has_access_pin = serializers.SerializerMethodField()
    
    class Meta:
        model = Event
        fields = ['id', 'name', 'code', 'created_at', 'photo_count', 
                  'photographer', 'has_access_pin']

    def get_photographer(self, obj):
        if not obj.show_photographer:
            return None
        user = obj.created_by
        avatar_uri = None
        if hasattr(user, 'profile'):
            avatar_uri = user.profile.get_avatar_uri
        return {
            'name': user.get_full_name() or user.username,
            'avatar': avatar_uri
        }

    def get_has_access_pin(self, obj):
        return bool(obj.access_pin)