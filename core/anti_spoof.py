"""
anti-spoofing and liveness check stuff.
making sure people aren't just showing photos to the camera.

we do a bunch of checks on camera frames when they turn their head:
1. tracking eyes and nose movement
2. checking image sharpness to reject flat photos
3. looking at color saturation to catch lcd screens
4. frequency analysis for screen grids 
5. edge detection
6. finding screen glare
7. face box shape should change during a real head turn
8. movement should be smooth so they can't just swap two photos
9. background shouldn't change completely (which happens if they swap photos)
"""

import logging
import numpy as np
import cv2

logger = logging.getLogger(__name__)

# ── Thresholds ───────────────────────────────────────────────────────────────

# minimum movement distance for face landmarks
MIN_AVG_LANDMARK_MOVEMENT = 10.0

# Minimum Laplacian-variance for the face crop.
MIN_LAPLACIAN_VARIANCE = 15.0

# Minimum std-dev of the saturation channel inside the face crop.
MIN_SATURATION_STD = 22.0

# Maximum ratio of high-frequency energy in FFT magnitude spectrum.
MAX_HIGH_FREQ_RATIO = 0.70

# Maximum ratio of Canny edge pixels in the face crop.
MAX_EDGE_DENSITY = 0.18

# Maximum ratio of specular highlight pixels (high V, low S) in face crop.
MAX_SPECULAR_RATIO = 0.06

# Minimum change in face bounding-box aspect ratio between frames.
MIN_BBOX_ASPECT_CHANGE = 0.005

# if movement is too jerky between frames it's probably a photo swap
# checking if jump is way bigger than average movement
MAX_TEMPORAL_JERK_RATIO = 3.5

# need at least this many frames for motion check
MIN_INTERMEDIATE_FRAMES = 2

# making sure the background doesn't totally change between frames
# real head turns keep background, photo swaps change it
MIN_BACKGROUND_SIMILARITY = 0.25


def _decode_image(image_bytes):
    """turn raw bytes into an opencv image"""
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    return img


def _get_face(face_model, img_rgb):
    """find the biggest face in the image"""
    faces = face_model.get(img_rgb)
    if not faces:
        return None
    return max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))


def _crop_face(img_bgr, face):
    """cut out just the face part"""
    h, w = img_bgr.shape[:2]
    x1, y1, x2, y2 = [int(v) for v in face.bbox]
    x1, y1 = max(0, x1), max(0, y1)
    x2, y2 = min(w, x2), min(h, y2)
    if x2 <= x1 or y2 <= y1:
        return None
    return img_bgr[y1:y2, x1:x2]


def _get_landmarks(face):
    """get the 5 face landmarks"""
    if face.kps is not None and len(face.kps) >= 3:
        return face.kps
    return None


def _bbox_aspect_ratio(face):
    """calculate width/height of the face box"""
    x1, y1, x2, y2 = face.bbox
    w = x2 - x1
    h = y2 - y1
    if h <= 0:
        return 1.0
    return float(w) / float(h)


def _create_background_mask(img_bgr, face):
    """make a mask for everything but the face"""
    h, w = img_bgr.shape[:2]
    mask = np.ones((h, w), dtype=np.uint8) * 255

    x1, y1, x2, y2 = [int(v) for v in face.bbox]
    # Expand face region by 20% to exclude hair/neck
    fw, fh = x2 - x1, y2 - y1
    expand_x, expand_y = int(fw * 0.2), int(fh * 0.2)
    x1 = max(0, x1 - expand_x)
    y1 = max(0, y1 - expand_y)
    x2 = min(w, x2 + expand_x)
    y2 = min(h, y2 + expand_y)

    mask[y1:y2, x1:x2] = 0
    return mask


def _compute_background_similarity(img1, face1, img2, face2):
    """
    check how similar the backgrounds are between two frames.
    real head turns keep the same background but swapping photos changes it.
    returns a score from -1 to 1.
    """
    # Resize both to same dimensions for comparison
    target_h, target_w = 480, 640
    img1_resized = cv2.resize(img1, (target_w, target_h))
    img2_resized = cv2.resize(img2, (target_w, target_h))

    # Scale face bboxes to match resized images
    h1, w1 = img1.shape[:2]
    h2, w2 = img2.shape[:2]

    class FakeBox:
        def __init__(self, bbox):
            self.bbox = bbox

    scaled_face1 = FakeBox([
        face1.bbox[0] * target_w / w1, face1.bbox[1] * target_h / h1,
        face1.bbox[2] * target_w / w1, face1.bbox[3] * target_h / h1
    ])
    scaled_face2 = FakeBox([
        face2.bbox[0] * target_w / w2, face2.bbox[1] * target_h / h2,
        face2.bbox[2] * target_w / w2, face2.bbox[3] * target_h / h2
    ])

    mask1 = _create_background_mask(img1_resized, scaled_face1)
    mask2 = _create_background_mask(img2_resized, scaled_face2)

    gray1 = cv2.cvtColor(img1_resized, cv2.COLOR_BGR2GRAY)
    gray2 = cv2.cvtColor(img2_resized, cv2.COLOR_BGR2GRAY)

    # Compute histograms of background regions
    hist1 = cv2.calcHist([gray1], [0], mask1, [256], [0, 256])
    hist2 = cv2.calcHist([gray2], [0], mask2, [256], [0, 256])

    cv2.normalize(hist1, hist1)
    cv2.normalize(hist2, hist2)

    # Correlation: 1 = perfect match, -1 = inverse
    similarity = cv2.compareHist(hist1, hist2, cv2.HISTCMP_CORREL)
    return similarity


# ── Public API ───────────────────────────────────────────────────────────────

def check_liveness(frame1_bytes, frame2_bytes, face_model, intermediate_frames=None):
    """
    run all our anti-spoofing checks on the frames.
    returns (is_live: bool, reason: str)
    """
    if intermediate_frames is None:
        intermediate_frames = []

    try:
        # ── Decode images ────────────────────────────────────────────────
        img1 = _decode_image(frame1_bytes)
        img2 = _decode_image(frame2_bytes)
        if img1 is None or img2 is None:
            return False, "Could not decode one of the camera frames."

        img1_rgb = cv2.cvtColor(img1, cv2.COLOR_BGR2RGB)
        img2_rgb = cv2.cvtColor(img2, cv2.COLOR_BGR2RGB)

        # ── Detect faces ─────────────────────────────────────────────────
        face1 = _get_face(face_model, img1_rgb)
        face2 = _get_face(face_model, img2_rgb)

        if face1 is None:
            return False, "No face detected in the first frame. Please face the camera clearly."
        if face2 is None:
            return False, "No face detected in the second frame. Please follow the on-screen prompt and try again."

        # ── Check 1: Multi-landmark movement ─────────────────────────────
        lm1 = _get_landmarks(face1)
        lm2 = _get_landmarks(face2)

        if lm1 is not None and lm2 is not None:
            movements = [np.linalg.norm(lm1[i] - lm2[i]) for i in range(min(3, len(lm1), len(lm2)))]
            avg_movement = np.mean(movements)
            logger.info(f"Anti-spoof: avg landmark movement = {avg_movement:.2f}px (min={MIN_AVG_LANDMARK_MOVEMENT})")
            logger.info(f"Anti-spoof: individual = L_eye:{movements[0]:.1f} R_eye:{movements[1]:.1f} nose:{movements[2]:.1f}")

            if avg_movement < MIN_AVG_LANDMARK_MOVEMENT:
                return False, (
                    "Liveness check failed — insufficient head movement detected. "
                    "Please ensure you are using a live camera and follow the head-turn prompt."
                )
        else:
            logger.warning("Anti-spoof: could not extract landmarks, skipping movement check")

        # ── Crop face for image-analysis checks ──────────────────────────
        face_crop1 = _crop_face(img1, face1)
        if face_crop1 is None or face_crop1.size == 0:
            return False, "Could not extract face region for analysis."

        gray = cv2.cvtColor(face_crop1, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(face_crop1, cv2.COLOR_BGR2HSV)

        # ── Check 2: Texture sharpness (Laplacian) ───────────────────────
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        logger.info(f"Anti-spoof: Laplacian variance = {laplacian_var:.2f} (min={MIN_LAPLACIAN_VARIANCE})")
        if laplacian_var < MIN_LAPLACIAN_VARIANCE:
            return False, (
                "Liveness check failed — image appears to be from a screen or print. "
                "Please use a live camera with your real face."
            )

        # ── Check 3: Colour distribution (saturation std) ────────────────
        sat_std = hsv[:, :, 1].std()
        logger.info(f"Anti-spoof: saturation std = {sat_std:.2f} (min={MIN_SATURATION_STD})")
        if sat_std < MIN_SATURATION_STD:
            return False, (
                "Liveness check failed — unnatural colour distribution detected. "
                "Please ensure you are in a well-lit environment with a live camera."
            )

        # ── Check 4: Moiré / frequency domain analysis ───────────────────
        f_transform = np.fft.fft2(gray.astype(np.float32))
        f_shift = np.fft.fftshift(f_transform)
        magnitude = np.abs(f_shift)

        rows, cols = gray.shape
        crow, ccol = rows // 2, cols // 2
        r_low = int(min(crow, ccol) * 0.3)
        y_grid, x_grid = np.ogrid[:rows, :cols]
        dist_from_center = np.sqrt((y_grid - crow) ** 2 + (x_grid - ccol) ** 2)

        total_energy = magnitude.sum()
        if total_energy > 0:
            low_freq_energy = magnitude[dist_from_center <= r_low].sum()
            high_freq_energy = total_energy - low_freq_energy
            high_freq_ratio = high_freq_energy / total_energy
        else:
            high_freq_ratio = 0.0

        logger.info(f"Anti-spoof: high-freq energy ratio = {high_freq_ratio:.4f} (max={MAX_HIGH_FREQ_RATIO})")
        if high_freq_ratio > MAX_HIGH_FREQ_RATIO:
            return False, (
                "Liveness check failed — screen display pattern detected. "
                "Please use a live camera with your real face, not a phone screen."
            )

        # ── Check 5: Edge density analysis ───────────────────────────────
        edges = cv2.Canny(gray, 50, 150)
        edge_density = np.count_nonzero(edges) / edges.size
        logger.info(f"Anti-spoof: edge density = {edge_density:.4f} (max={MAX_EDGE_DENSITY})")
        if edge_density > MAX_EDGE_DENSITY:
            return False, (
                "Liveness check failed — unnatural edge patterns detected. "
                "Please use a live camera with your real face."
            )

        # ── Check 6: Specular highlight / screen glare detection ─────────
        v_channel = hsv[:, :, 2]
        s_channel = hsv[:, :, 1]
        specular_mask = (v_channel > 240) & (s_channel < 30)
        specular_ratio = np.count_nonzero(specular_mask) / specular_mask.size
        logger.info(f"Anti-spoof: specular highlight ratio = {specular_ratio:.4f} (max={MAX_SPECULAR_RATIO})")
        if specular_ratio > MAX_SPECULAR_RATIO:
            return False, (
                "Liveness check failed — screen glare or reflective surface detected. "
                "Please use a live camera in a well-lit environment without screen reflections."
            )

        # ── Check 7: Face bbox aspect-ratio change ───────────────────────
        ar1 = _bbox_aspect_ratio(face1)
        ar2 = _bbox_aspect_ratio(face2)
        ar_change = abs(ar1 - ar2)
        logger.info(f"Anti-spoof: bbox aspect ratio change = {ar_change:.4f} (min={MIN_BBOX_ASPECT_CHANGE})")
        if ar_change < MIN_BBOX_ASPECT_CHANGE:
            return False, (
                "Liveness check failed — no natural face shape change detected between frames. "
                "Please turn your head as prompted and try again."
            )

        # ── Check 8: Temporal consistency (intermediate frames) ──────────
        # Detects the "two different photos" attack: when someone shows a
        # front-facing photo then quickly switches to a side-facing photo,
        # the intermediate frames will show a sudden discontinuous jump in
        # landmark positions instead of smooth progressive movement.
        if len(intermediate_frames) >= MIN_INTERMEDIATE_FRAMES:
            all_landmarks = [lm1]  # Start with frame1 landmarks

            for idx, frame_bytes in enumerate(intermediate_frames):
                inter_img = _decode_image(frame_bytes)
                if inter_img is None:
                    continue
                inter_rgb = cv2.cvtColor(inter_img, cv2.COLOR_BGR2RGB)
                inter_face = _get_face(face_model, inter_rgb)
                if inter_face is None:
                    continue
                inter_lm = _get_landmarks(inter_face)
                if inter_lm is not None:
                    all_landmarks.append(inter_lm)

            all_landmarks.append(lm2)  # End with frame2 landmarks

            if len(all_landmarks) >= 3:
                # Calculate inter-frame landmark movements
                inter_movements = []
                for i in range(1, len(all_landmarks)):
                    frame_movements = [
                        np.linalg.norm(all_landmarks[i][j] - all_landmarks[i-1][j])
                        for j in range(min(3, len(all_landmarks[i]), len(all_landmarks[i-1])))
                    ]
                    inter_movements.append(np.mean(frame_movements))

                avg_inter_movement = np.mean(inter_movements)
                max_inter_movement = np.max(inter_movements)

                logger.info(
                    f"Anti-spoof: temporal check — {len(all_landmarks)} frames, "
                    f"avg inter-frame movement = {avg_inter_movement:.2f}px, "
                    f"max inter-frame movement = {max_inter_movement:.2f}px"
                )

                # If max movement between any two consecutive frames is much
                # larger than the average, there was a sudden jump (photo switch)
                if avg_inter_movement > 0:
                    jerk_ratio = max_inter_movement / avg_inter_movement
                    logger.info(f"Anti-spoof: temporal jerk ratio = {jerk_ratio:.2f} (max={MAX_TEMPORAL_JERK_RATIO})")

                    if jerk_ratio > MAX_TEMPORAL_JERK_RATIO:
                        return False, (
                            "Liveness check failed — discontinuous motion detected. "
                            "Please turn your head smoothly and continuously, "
                            "do not switch between photos."
                        )

                # Also check: if intermediate frames show near-zero movement
                # then a big jump at the end, it means someone held a still photo
                # then quickly swapped. Check if majority of frames show <2px movement.
                still_count = sum(1 for m in inter_movements[:-1] if m < 2.0)
                if still_count >= len(inter_movements) - 1 and max_inter_movement > 15.0:
                    logger.info(f"Anti-spoof: REJECTED — {still_count} still frames then sudden {max_inter_movement:.1f}px jump")
                    return False, (
                        "Liveness check failed — photo switch detected. "
                        "Please move your head naturally and continuously."
                    )
        else:
            logger.warning(
                f"Anti-spoof: only {len(intermediate_frames)} intermediate frames "
                f"(need {MIN_INTERMEDIATE_FRAMES}+), skipping temporal consistency check"
            )

        # ── Check 9: Background consistency ──────────────────────────────
        # When someone switches between two different photos, the background
        # changes completely. A real person turning their head keeps the same
        # background (room, wall, etc.).
        bg_similarity = _compute_background_similarity(img1, face1, img2, face2)
        logger.info(f"Anti-spoof: background similarity = {bg_similarity:.4f} (min={MIN_BACKGROUND_SIMILARITY})")
        if bg_similarity < MIN_BACKGROUND_SIMILARITY:
            return False, (
                "Liveness check failed — background changed between frames. "
                "Please keep the camera steady and turn only your head."
            )

        return True, "OK"

    except Exception as e:
        logger.error(f"Anti-spoof check error: {e}", exc_info=True)
        # if something crashes just reject it for safety
        return False, "Liveness verification encountered an error. Please try again."
