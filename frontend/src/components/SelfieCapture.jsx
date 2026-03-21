import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * 2-step selfie taker to make sure it's a real person
 *
 * first we take a normal selfie
 * then we ask them to turn their head and take a few quick pics while they move
 * 
 * we send all these pics to the server so it can check if the movement is real
 * and not just someone holding up two different photos
 */
const SelfieCapture = ({ onCapture, onClear }) => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    const burstIntervalRef = useRef(null);

    // idle | starting | active | captured_frame1 | challenge | captured_done | error
    const [cameraState, setCameraState] = useState('idle');
    const [frame1Image, setFrame1Image] = useState(null);
    const [frame2Image, setFrame2Image] = useState(null);
    const [frame1Blob, setFrame1Blob] = useState(null);
    const [frame2Blob, setFrame2Blob] = useState(null);
    const [intermediateBlobs, setIntermediateBlobs] = useState([]);
    const [burstCount, setBurstCount] = useState(0);
    const [errorMsg, setErrorMsg] = useState('');
    const [challengeDirection, setChallengeDirection] = useState('left');

    // clean up camera stuff when we leave the page
    useEffect(() => {
        return () => {
            stopCamera();
            stopBurst();
        };
    }, []);

    const stopBurst = useCallback(() => {
        if (burstIntervalRef.current) {
            clearInterval(burstIntervalRef.current);
            burstIntervalRef.current = null;
        }
    }, []);

    // this runs when the video player is ready on the screen
    const videoCallbackRef = useCallback((node) => {
        videoRef.current = node;
        if (node && streamRef.current) {
            node.srcObject = streamRef.current;
            node.play().catch(() => { });
        }
    }, []);

    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    }, []);

    const startCamera = async () => {
        setCameraState('starting');
        setErrorMsg('');
        setChallengeDirection(Math.random() > 0.5 ? 'left' : 'right');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            streamRef.current = stream;
            setCameraState('active');
        } catch (err) {
            let msg = 'Could not access camera.';
            if (err.name === 'NotAllowedError') msg = 'Camera permission denied. Please allow camera access in your browser settings.';
            else if (err.name === 'NotFoundError') msg = 'No camera found on this device. Use the "Upload Photo" tab instead.';
            else if (err.name === 'NotReadableError') msg = 'Camera is in use by another app. Please close it and try again.';
            setErrorMsg(msg);
            setCameraState('error');
        }
    };

    const _captureFrame = () => {
        if (!videoRef.current || !canvasRef.current) return null;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext('2d');
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Reset transform for next use
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        return { dataUrl };
    };

    const _captureBlobSync = () => {
        return new Promise((resolve) => {
            if (!canvasRef.current) return resolve(null);
            canvasRef.current.toBlob((blob) => resolve(blob), 'image/jpeg', 0.85);
        });
    };

    // take the first normal selfie
    const captureFrame1 = () => {
        const result = _captureFrame();
        if (!result) return;

        setFrame1Image(result.dataUrl);

        canvasRef.current.toBlob((blob) => {
            if (blob) setFrame1Blob(blob);
        }, 'image/jpeg', 0.92);

        setCameraState('captured_frame1');
    };

    // move from first preview to the head-turn challenge
    const startChallenge = () => {
        setCameraState('challenge');
        setIntermediateBlobs([]);
        setBurstCount(0);

        // grab a few quick frames while they turn their head so we can check if motion is smooth
        const intermediates = [];
        burstIntervalRef.current = setInterval(async () => {
            const result = _captureFrame();
            if (result) {
                const blob = await _captureBlobSync();
                if (blob && intermediates.length < 6) {
                    intermediates.push(blob);
                    setIntermediateBlobs([...intermediates]);
                    setBurstCount(intermediates.length);
                }
                if (intermediates.length >= 6) {
                    stopBurst();
                }
            }
        }, 400);
    };

    // take the second photo after they turned their head
    const captureFrame2 = () => {
        stopBurst();

        const result = _captureFrame();
        if (!result) return;

        setFrame2Image(result.dataUrl);

        canvasRef.current.toBlob((blob) => {
            if (blob) {
                setFrame2Blob(blob);
                if (onCapture && frame1Blob) {
                    onCapture({
                        frame1: frame1Blob,
                        frame2: blob,
                        intermediates: intermediateBlobs
                    });
                }
            }
        }, 'image/jpeg', 0.92);

        stopCamera();
        setCameraState('captured_done');
    };

    const retake = () => {
        stopBurst();
        setFrame1Image(null);
        setFrame2Image(null);
        setFrame1Blob(null);
        setFrame2Blob(null);
        setIntermediateBlobs([]);
        setBurstCount(0);
        if (onClear) onClear();
        startCamera();
    };

    const resetCamera = () => {
        stopBurst();
        stopCamera();
        setFrame1Image(null);
        setFrame2Image(null);
        setFrame1Blob(null);
        setFrame2Blob(null);
        setIntermediateBlobs([]);
        setBurstCount(0);
        if (onClear) onClear();
        setCameraState('idle');
        setErrorMsg('');
    };

    return (
        <div className="selfie-container">
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            <AnimatePresence mode="wait">
                {/* starting camera button */}
                {cameraState === 'idle' && (
                    <motion.div
                        key="idle"
                        className="selfie-idle"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        onClick={startCamera}
                    >
                        <div className="selfie-idle-icon">📸</div>
                        <div className="selfie-idle-text">Tap to Open Camera</div>
                        <div className="selfie-idle-hint">A live selfie is required for verification</div>
                    </motion.div>
                )}

                {/* loading state */}
                {cameraState === 'starting' && (
                    <motion.div
                        key="starting"
                        className="selfie-idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="selfie-idle-icon spinner">⏳</div>
                        <div className="selfie-idle-text">Starting Camera...</div>
                    </motion.div>
                )}

                {/* live preview for first photo */}
                {cameraState === 'active' && (
                    <motion.div
                        key="active"
                        className="selfie-active"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="selfie-step-label">
                            <span className="step-badge">Step 1 of 2</span>
                            Look straight at the camera
                        </div>
                        <div className="selfie-video-wrapper">
                            <video
                                ref={videoCallbackRef}
                                autoPlay
                                playsInline
                                muted
                                className="selfie-video"
                            />
                            <div className="selfie-face-guide"></div>
                        </div>
                        <div className="selfie-controls">
                            <motion.button
                                type="button"
                                className="selfie-capture-btn"
                                onClick={captureFrame1}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                title="Capture"
                            >
                                <div className="selfie-capture-inner" />
                            </motion.button>
                            <button
                                type="button"
                                className="selfie-cancel-btn"
                                onClick={resetCamera}
                            >
                                Cancel
                            </button>
                        </div>
                    </motion.div>
                )}

                {/* preview after first photo */}
                {cameraState === 'captured_frame1' && frame1Image && (
                    <motion.div
                        key="captured_frame1"
                        className="selfie-captured"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                    >
                        <div className="selfie-step-label">
                            <span className="step-badge">Step 1 of 2</span>
                            ✅ First frame captured
                        </div>
                        <div className="selfie-preview-wrapper">
                            <img src={frame1Image} alt="Frame 1" className="selfie-preview-img" />
                        </div>
                        <div className="selfie-controls" style={{ gap: '10px' }}>
                            <motion.button
                                type="button"
                                className="primary selfie-continue-btn"
                                onClick={startChallenge}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                                style={{ flex: 1 }}
                            >
                                Continue → Liveness Check
                            </motion.button>
                            <motion.button
                                type="button"
                                className="btn-secondary selfie-retake-btn"
                                onClick={retake}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                🔄 Retake
                            </motion.button>
                        </div>
                    </motion.div>
                )}

                {/* head turn challenge mode */}
                {cameraState === 'challenge' && (
                    <motion.div
                        key="challenge"
                        className="selfie-active"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="selfie-step-label">
                            <span className="step-badge step-badge-challenge">Step 2 of 2</span>
                            Turn your head slightly to the <strong>{challengeDirection}</strong>
                        </div>
                        <div className="selfie-video-wrapper">
                            <video
                                ref={videoCallbackRef}
                                autoPlay
                                playsInline
                                muted
                                className="selfie-video"
                            />
                            <div className="selfie-face-guide"></div>
                            {/* show which way to turn */}
                            <div className="selfie-direction-overlay">
                                <motion.div
                                    className="selfie-direction-arrow"
                                    initial={{ opacity: 0, x: 0 }}
                                    animate={{
                                        opacity: [0.4, 1, 0.4],
                                        x: challengeDirection === 'left' ? [0, -20, 0] : [0, 20, 0]
                                    }}
                                    transition={{ repeat: Infinity, duration: 1.5 }}
                                >
                                    {challengeDirection === 'left' ? '👈' : '👉'}
                                </motion.div>
                            </div>
                            {/* show we are recording motion */}
                            {burstCount > 0 && (
                                <div className="selfie-burst-indicator">
                                    <div className="burst-dots">
                                        {Array.from({ length: 6 }).map((_, i) => (
                                            <div
                                                key={i}
                                                className={`burst-dot ${i < burstCount ? 'active' : ''}`}
                                            />
                                        ))}
                                    </div>
                                    <span className="burst-label">Recording motion...</span>
                                </div>
                            )}
                        </div>
                        <div className="selfie-controls">
                            <motion.button
                                type="button"
                                className="selfie-capture-btn selfie-capture-btn-challenge"
                                onClick={captureFrame2}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                title="Capture"
                            >
                                <div className="selfie-capture-inner" />
                            </motion.button>
                            <button
                                type="button"
                                className="selfie-cancel-btn"
                                onClick={resetCamera}
                            >
                                Cancel
                            </button>
                        </div>
                    </motion.div>
                )}

                {/* final preview with both photos */}
                {cameraState === 'captured_done' && frame1Image && frame2Image && (
                    <motion.div
                        key="captured_done"
                        className="selfie-captured"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                    >
                        <div className="selfie-preview-wrapper">
                            <div className="selfie-dual-preview">
                                <div className="selfie-frame-preview">
                                    <img src={frame1Image} alt="Frame 1" className="selfie-preview-img" />
                                    <div className="selfie-frame-label">Frame 1</div>
                                </div>
                                <div className="selfie-frame-preview">
                                    <img src={frame2Image} alt="Frame 2" className="selfie-preview-img" />
                                    <div className="selfie-frame-label">Frame 2</div>
                                </div>
                            </div>
                            <div className="selfie-check-badge">
                                ✅ Liveness Capture Complete
                                {intermediateBlobs.length > 0 && (
                                    <span style={{ fontSize: '0.75em', opacity: 0.7, display: 'block', marginTop: '4px' }}>
                                        {intermediateBlobs.length + 2} frames captured for verification
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="selfie-controls">
                            <motion.button
                                type="button"
                                className="btn-secondary selfie-retake-btn"
                                onClick={retake}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                🔄 Retake
                            </motion.button>
                        </div>
                    </motion.div>
                )}

                {/* showing errors */}
                {cameraState === 'error' && (
                    <motion.div
                        key="error"
                        className="selfie-error"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="selfie-idle-icon">⚠️</div>
                        <div className="selfie-error-text">{errorMsg}</div>
                        <motion.button
                            type="button"
                            className="btn-secondary"
                            style={{ marginTop: '15px' }}
                            onClick={startCamera}
                            whileHover={{ scale: 1.03 }}
                        >
                            Try Again
                        </motion.button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default SelfieCapture;
