# 📸 whereismypic?

> **Effortlessly find your photos from any event using AI-powered facial recognition.**

A full-stack web application that lets **photographers** upload event photos and **guests** find themselves in any album — just by taking a selfie. Built with Django, React, and InsightFace AI.

---

## ✨ Features

### For Photographers
- **Event Management** — Create events with unique codes and auto-generated QR codes
- **Bulk Photo Upload** — Upload multiple photos at once to any event
- **Access PIN Protection** — Optionally lock events with a PIN so only invited guests can search
- **Photographer Visibility Toggle** — Choose whether guests see your name and avatar
- **Dashboard** — Overview of all events, photo counts, and recent uploads
- **Profile Management** — Update avatar, email, and change password

### For Guests
- **Selfie-Based Search** — Take a live selfie and the AI scans the entire album to find your photos
- **QR Code Scanning** — Scan an event's QR code or enter the event code manually
- **Bulk Download** — Download all your matched photos as a ZIP file
- **No Account Required** — Guests don't need to sign up

### Security & Privacy
- **End-to-End Encryption** — All photos and face vectors are encrypted at rest using Fernet (AES-128-CBC)
- **Anti-Spoofing / Liveness Detection** — 9-layer liveness check prevents photos-of-photos and screen attacks:
  - Landmark movement tracking (eyes, nose)
  - Texture sharpness analysis (Laplacian variance)
  - Colour distribution analysis (saturation)
  - Moiré pattern / frequency domain analysis (FFT)
  - Edge density detection (Canny)
  - Specular highlight / screen glare detection
  - Face bounding-box shape change validation
  - Temporal consistency (smooth motion vs. photo swap)
  - Background consistency checks
- **JWT Authentication** — Secure cookie-based JWT tokens with automatic refresh
- **CSRF Protection** — Full CSRF validation on all state-changing requests
- **Input Validation** — Magic-byte file verification, username sanitisation, size limits
- **Access PIN Encryption** — Event PINs encrypted with Fernet

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Django 4.2, Django REST Framework, SimpleJWT |
| **Frontend** | React 19, Vite 7, Framer Motion, Axios |
| **AI / ML** | InsightFace (ArcFace), OpenCV, ONNX Runtime, NumPy |
| **Database** | MySQL 8+ |
| **Encryption** | Python `cryptography` (Fernet / MultiFernet) |
| **QR Codes** | `qrcode` + `Pillow` |

---

## 📁 Project Structure

```
whereismypic/
├── core/                    # Django app — models, views, API, AI logic
│   ├── models.py            # Event, Photo, Profile + encryption utilities
│   ├── api_views.py         # All REST API endpoints
│   ├── api_urls.py          # URL routing for API
│   ├── anti_spoof.py        # 9-layer liveness detection engine
│   ├── authentication.py    # Custom cookie-based JWT authentication
│   ├── serializers.py       # DRF serializers
│   └── admin.py             # Django admin configuration
├── whereismypic/            # Django project settings
│   ├── settings.py          # Configuration (reads from .env)
│   ├── urls.py              # Root URL routing
│   └── wsgi.py              # WSGI entry point
├── frontend/                # React + Vite frontend
│   ├── src/
│   │   ├── pages/           # Landing, Login, Signup, Dashboard, GuestSearch, etc.
│   │   ├── components/      # Navbar, SelfieCapture, ConfirmModal, Loader
│   │   ├── context/         # AuthContext, ToastContext
│   │   ├── api/             # Axios instance with interceptors
│   │   └── assets/          # Logo and icons
│   ├── package.json
│   └── vite.config.js
├── .env.example             # Template for environment variables
├── .gitignore
├── manage.py
├── requirements.txt         # Python dependencies
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Python 3.9+**
- **Node.js 18+ & npm**
- **MySQL 8+**

---

### 1. Clone the Repository

```bash
git clone https://github.com/dev-fusion-code/whereismypic.git
cd whereismypic
```

### 2. Set Up the Database

Open MySQL and create the database and user:

```sql
CREATE DATABASE whereismypic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'dev'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON whereismypic.* TO 'dev'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Create the `.env` File

Copy the example and fill in your values:

```bash
cp .env.example .env
```

Then edit `.env` and set each value:

```env
# Django
DJANGO_SECRET_KEY=<generate-a-new-one>
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

# Database
DB_NAME=whereismypic
DB_USER=dev
DB_PASSWORD=your_secure_password
DB_HOST=localhost
DB_PORT=3306

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000

# Security Keys
IMAGE_ENCRYPTION_KEY=<generate-a-new-one>
```

#### How to Generate Secret Keys

```bash
# Generate DJANGO_SECRET_KEY
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"

# Generate IMAGE_ENCRYPTION_KEY (Fernet key)
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### 4. Set Up the Backend

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate        # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations
python manage.py migrate

# Create a superuser (optional, for Django admin)
python manage.py createsuperuser
```

### 5. Set Up the Frontend

```bash
cd frontend
npm install
npm run build          # Build for production (served by Django)
cd ..
```

### 6. Run the Application

```bash
python manage.py runserver
```

Visit **http://localhost:8000** — Django serves the React frontend.

#### For Frontend Development (optional — only if editing React code)

If you want **live hot-reload** while editing frontend files (so you don't have to run `npm run build` after every change), run both servers side by side:

```bash
# Terminal 1 — Backend
python manage.py runserver       # Runs on :8000

# Terminal 2 — Frontend dev server
cd frontend
npm run dev                      # Runs on :5173 with hot-reload
```

---

## 🔐 Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DJANGO_SECRET_KEY` | ✅ | Django's cryptographic signing key. Must be unique and secret. |
| `DJANGO_DEBUG` | ❌ | Set to `True` for development, `False` for production. Default: `False` |
| `DJANGO_ALLOWED_HOSTS` | ❌ | Comma-separated list of allowed hostnames. Default: `localhost,127.0.0.1` |
| `DB_NAME` | ✅ | MySQL database name. Default: `whereismypic` |
| `DB_USER` | ✅ | MySQL username. Must match the user created in your MySQL setup. Default: `dev` |
| `DB_PASSWORD` | ✅ | MySQL password. Must match the password set for your DB user. |
| `DB_HOST` | ✅ | MySQL host. Default: `localhost` |
| `DB_PORT` | ✅ | MySQL port. Default: `3306` |
| `CORS_ALLOWED_ORIGINS` | ✅ | Comma-separated allowed origins for CORS (frontend ↔ backend communication). |
| `IMAGE_ENCRYPTION_KEY` | ✅ | Fernet encryption key for encrypting photos and face vectors at rest. |

> ⚠️ **Never commit your `.env` file.** It is already in `.gitignore`.

---

## 🧠 How It Works

1. **Photographer uploads photos** → Each photo is processed by InsightFace (ArcFace model) to extract 512-dimensional face embeddings → Both the photo and embeddings are encrypted with Fernet and stored in MySQL.

2. **Guest takes a selfie** → The app captures two frames + intermediate frames during a head-turn challenge → All frames pass through the 9-layer anti-spoofing engine → If verified as a live person, face embeddings are extracted from the selfie.

3. **AI matching** → The selfie's face embedding is compared against all stored embeddings in the event using cosine distance → Photos with distance ≤ 0.765 are returned as matches.

4. **Download** → Matched photos are decrypted on-the-fly, zipped, and sent to the guest. No unencrypted data is stored permanently.

---

---

> 📝 **Note:** This project was built as an academic mini-project. Contributions and suggestions are welcome!
