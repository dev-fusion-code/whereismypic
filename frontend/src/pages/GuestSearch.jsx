import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { motion, AnimatePresence } from 'framer-motion';
import SelfieCapture from '../components/SelfieCapture';
import { useToast } from '../context/ToastContext';
import Loader from '../components/Loader';

const GuestSearch = () => {
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [qrText, setQrText] = useState('Tap to upload QR Code');
    const [capturedBlob, setCapturedBlob] = useState(null);
    const [downloading, setDownloading] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(null);
    const [consent, setConsent] = useState(false);
    const [accessPin, setAccessPin] = useState('');
    const formRef = useRef(null);
    const { showToast } = useToast();

    // use keyboard to look through photos
    useEffect(() => {
        if (lightboxIndex === null) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setLightboxIndex(null);
            else if (e.key === 'ArrowLeft' && lightboxIndex > 0) setLightboxIndex(prev => prev - 1);
            else if (e.key === 'ArrowRight' && results && lightboxIndex < results.matches.length - 1) setLightboxIndex(prev => prev + 1);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [lightboxIndex, results]);

    const handleFile = (e, setText, def) => {
        setText(e.target.files[0] ? `✓ ${e.target.files[0].name}` : def);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true); setError('');
        if (!consent) {
            setError('Please accept the privacy terms before searching.');
            setLoading(false);
            return;
        }

        const fd = new FormData();
        fd.append('event_code', e.target.event_code.value);
        fd.append('consent', 'true');
        if (accessPin) fd.append('access_pin', accessPin);
        if (e.target.qr_upload && e.target.qr_upload.files[0]) fd.append('qr_upload', e.target.qr_upload.files[0]);

        if (!capturedBlob || !capturedBlob.frame1) {
            setError('Please capture a live selfie first.');
            setLoading(false);
            return;
        }

        fd.append('photo', capturedBlob.frame1, 'selfie.jpg');
        if (capturedBlob.frame2) {
            fd.append('photo_frame2', capturedBlob.frame2, 'selfie_frame2.jpg');
        }
        // Send intermediate burst frames for temporal consistency verification
        if (capturedBlob.intermediates && capturedBlob.intermediates.length > 0) {
            capturedBlob.intermediates.forEach((blob, idx) => {
                fd.append(`photo_intermediate_${idx}`, blob, `intermediate_${idx}.jpg`);
            });
            fd.append('intermediate_count', capturedBlob.intermediates.length.toString());
        }


        const start = Date.now();
        try {
            const res = await api.post('guest/search/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            const elapsed = Date.now() - start;
            const delay = Math.max(0, 1200 - elapsed);
            await new Promise(r => setTimeout(r, delay));
            setResults(res.data);
        } catch (err) {
            const elapsed = Date.now() - start;
            await new Promise(r => setTimeout(r, Math.max(0, 800 - elapsed)));
            setError(err.response?.data?.error || "Search failed. Please try again.");
        }
        setLoading(false);
    };

    const toggleSelect = (id) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedIds(next);
    };

    const selectAll = () => {
        if (selectedIds.size === results.matches.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(results.matches.map(m => m.photo.id)));
        }
    };

    const handleDownload = async (e) => {
        e.preventDefault();
        if (selectedIds.size === 0) return;
        setDownloading(true);
        try {
            const res = await api.post('photos/download/', {
                photo_ids: Array.from(selectedIds),
                event_code: results.event?.code,
                access_pin: accessPin || ''
            }, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'my-photos.zip');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            showToast('Download failed. Please try again.', 'error');
        }
        setDownloading(false);
    };


    // show loader while searching
    if (loading) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ width: '100%' }}
            >
                <Loader message="Searching for your photos" fullPage />
            </motion.div>
        );
    }

    // show the photos we found
    if (results) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ width: '100%' }}
            >
                {/* friendly looking header for matches */}
                {/* top info area for results */}
                <motion.div
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px',
                        padding: '24px 28px', marginBottom: '24px',
                        background: 'var(--glass-bg)', border: '1px solid var(--glass-border)',
                        borderRadius: 'var(--radius-lg)', flexWrap: 'wrap'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", bounce: 0.5, delay: 0.15 }}
                            style={{ fontSize: '2.5rem', lineHeight: 1, flexShrink: 0 }}
                        >
                            🎉
                        </motion.div>
                        <div>
                            <motion.div
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.2 }}
                                style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em' }}
                            >
                                We found {results.matches.length} {results.matches.length === 1 ? 'photo' : 'photos'} of you!
                            </motion.div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                Scanned {results.total_checked} photos from <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{results.event?.name || results.event?.code}</span>
                            </div>
                        </div>
                    </div>

                    {/* show who took the photos */}
                    {results.event?.photographer && (
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '12px',
                                padding: '12px 16px', borderRadius: '12px',
                                background: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid rgba(255, 255, 255, 0.05)'
                            }}
                        >
                            <div style={{
                                width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden',
                                background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold'
                            }}>
                                {results.event.photographer.avatar ? (
                                    <img src={results.event.photographer.avatar} alt={results.event.photographer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                    results.event.photographer.name?.charAt(0).toUpperCase() || 'P'
                                )}
                            </div>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>Photographer</div>
                                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>{results.event.photographer.name}</div>
                            </div>
                        </motion.div>
                    )}
                </motion.div>

                {results.matches.length > 0 ? (
                    <form onSubmit={handleDownload}>
                        {/* buttons for select and download */}
                        <motion.div
                            initial={{ y: 10, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.2 }}
                            style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                padding: '16px 20px', marginBottom: '20px',
                                background: 'var(--glass-bg)', border: '1px solid var(--glass-border)',
                                borderRadius: 'var(--radius-md)'
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                <motion.button
                                    type="button"
                                    onClick={selectAll}
                                    className="btn-secondary"
                                    style={{ padding: '8px 16px', fontSize: '0.8rem', borderRadius: '8px' }}
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.97 }}
                                >
                                    {selectedIds.size === results.matches.length ? 'Deselect All' : 'Select All'}
                                </motion.button>
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                    {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Click photos to select'}
                                </span>
                            </div>

                            <AnimatePresence>
                                {selectedIds.size > 0 && (
                                    <motion.button
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        whileHover={{ scale: 1.03 }}
                                        whileTap={{ scale: 0.97 }}
                                        type="submit"
                                        className="primary"
                                        style={{ padding: '10px 24px', fontSize: '0.85rem' }}
                                        disabled={downloading}
                                    >
                                        {downloading ? 'Preparing...' : `Download ${selectedIds.size} Photo${selectedIds.size > 1 ? 's' : ''}`}
                                    </motion.button>
                                )}
                            </AnimatePresence>
                        </motion.div>

                        {/* show all matches */}
                        <motion.div
                            className="grid"
                            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.3 }}
                        >
                            {results.matches.map((m, i) => {
                                const isSelected = selectedIds.has(m.photo.id);
                                return (
                                    <motion.div
                                        key={m.photo.id}
                                        className={`pro-card ${isSelected ? 'selected' : ''}`}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: i * 0.04 }}
                                        style={{ border: isSelected ? '2px solid var(--primary)' : undefined, position: 'relative' }}
                                    >
                                        <div
                                            style={{ height: '300px', width: '100%', overflow: 'hidden', position: 'relative', cursor: 'pointer' }}
                                            onClick={() => setLightboxIndex(i)}
                                        >
                                            <motion.img
                                                src={m.photo.data_uri}
                                                alt={`Match ${i + 1}`}
                                                loading="lazy"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                                animate={{ scale: isSelected ? 1.05 : 1 }}
                                                transition={{ duration: 0.3 }}
                                            />
                                        </div>

                                        {/* area to click to select photo */}
                                        <div
                                            className="meta"
                                            style={{
                                                padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px',
                                                background: isSelected ? 'rgba(99, 102, 241, 0.06)' : 'transparent', cursor: 'pointer'
                                            }}
                                            onClick={() => toggleSelect(m.photo.id)}
                                        >
                                            <div
                                                className="custom-check"
                                                style={{
                                                    width: '20px', height: '20px',
                                                    background: isSelected ? 'var(--primary)' : 'transparent',
                                                    borderColor: isSelected ? 'var(--primary)' : undefined
                                                }}
                                            >
                                                {isSelected && <span style={{ fontSize: '11px', color: 'white' }}>✓</span>}
                                            </div>
                                            <span style={{ fontSize: '0.85rem', fontWeight: isSelected ? 600 : 400, color: isSelected ? 'var(--primary-light)' : 'var(--text-muted)' }}>
                                                {isSelected ? 'Selected for Download' : 'Click to select'}
                                            </span>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </motion.div>
                    </form>
                ) : (
                    <motion.div
                        className="panel"
                        style={{ textAlign: 'center', padding: '60px 32px', maxWidth: '500px', margin: '0 auto' }}
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2 }}
                    >
                        <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🔍</div>
                        <h4 style={{ marginBottom: '8px' }}>No matches found</h4>
                        <p className="muted" style={{ fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '24px' }}>
                            We scanned all {results.total_checked} photos but couldn't find a match. Try again with a clearer selfie in good lighting.
                        </p>
                        <motion.button
                            onClick={() => { setResults(null); setSelectedIds(new Set()); }}
                            className="btn-secondary"
                            style={{ padding: '10px 24px', fontSize: '0.9rem' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            Try Another Photo
                        </motion.button>
                    </motion.div>
                )}

                {/* full screen photo viewer */}
                <AnimatePresence>
                    {lightboxIndex !== null && results && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            style={{
                                position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                                background: 'rgba(0,0,0,0.92)', zIndex: 100000,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                backdropFilter: 'blur(12px)',
                            }}
                            onClick={() => setLightboxIndex(null)}
                        >
                            {/* Close button */}
                            <motion.button
                                className="lightbox-close lightbox-nav-btn"
                                onClick={() => setLightboxIndex(null)}
                                style={{
                                    position: 'absolute', top: '20px', right: '20px',
                                    background: 'rgba(255,255,255,0.1)', border: 'none',
                                    color: 'white', fontSize: '1.5rem', cursor: 'pointer',
                                    width: '44px', height: '44px', borderRadius: '50%',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    zIndex: 2,
                                }}
                                whileHover={{ scale: 1.1, background: 'rgba(255,255,255,0.2)' }}
                                whileTap={{ scale: 0.9 }}
                            >
                                ✕
                            </motion.button>

                            {/* Counter */}
                            <div style={{
                                position: 'absolute', top: '24px', left: '50%', transform: 'translateX(-50%)',
                                color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', fontWeight: 600,
                                background: 'rgba(0,0,0,0.4)', padding: '6px 16px', borderRadius: '20px',
                                zIndex: 2,
                            }}>
                                {lightboxIndex + 1} / {results.matches.length}
                            </div>

                            {/* Prev button */}
                            {lightboxIndex > 0 && (
                                <motion.button
                                    className="lightbox-prev lightbox-nav-btn"
                                    onClick={(e) => { e.stopPropagation(); setLightboxIndex(prev => prev - 1); }}
                                    style={{
                                        position: 'absolute', left: '16px', top: 'calc(50% - 24px)',
                                        background: 'rgba(255,255,255,0.1)', border: 'none',
                                        color: 'white', fontSize: '1.5rem', cursor: 'pointer',
                                        width: '48px', height: '48px', borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        paddingBottom: '4px', paddingRight: '2px', // optical centering
                                        zIndex: 2,
                                    }}
                                    whileHover={{ scale: 1.1, background: 'rgba(255,255,255,0.2)' }}
                                    whileTap={{ scale: 0.9 }}
                                >
                                    ‹
                                </motion.button>
                            )}

                            {/* Next button */}
                            {lightboxIndex < results.matches.length - 1 && (
                                <motion.button
                                    className="lightbox-next lightbox-nav-btn"
                                    onClick={(e) => { e.stopPropagation(); setLightboxIndex(prev => prev + 1); }}
                                    style={{
                                        position: 'absolute', right: '16px', top: 'calc(50% - 24px)',
                                        background: 'rgba(255,255,255,0.1)', border: 'none',
                                        color: 'white', fontSize: '1.5rem', cursor: 'pointer',
                                        width: '48px', height: '48px', borderRadius: '50%',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        paddingBottom: '4px', paddingLeft: '2px', // optical centering
                                        zIndex: 2,
                                    }}
                                    whileHover={{ scale: 1.1, background: 'rgba(255,255,255,0.2)' }}
                                    whileTap={{ scale: 0.9 }}
                                >
                                    ›
                                </motion.button>
                            )}

                            {/* Image */}
                            <motion.img
                                key={lightboxIndex}
                                src={results.matches[lightboxIndex].photo.data_uri}
                                alt={`Photo ${lightboxIndex + 1}`}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                                style={{
                                    maxHeight: '85vh', maxWidth: '85vw',
                                    objectFit: 'contain', borderRadius: '12px',
                                    boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                                }}
                                onClick={(e) => e.stopPropagation()}
                            />

                            {/* buttons at the bottom of viewer */}
                            <div
                                style={{
                                    position: 'absolute', bottom: '32px', display: 'flex', gap: '16px',
                                    background: 'rgba(255,255,255,0.1)', padding: '12px 24px', borderRadius: '30px',
                                    backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.1)'
                                }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    onClick={() => {
                                        const currentId = results.matches[lightboxIndex].photo.id;
                                        toggleSelect(currentId);
                                    }}
                                    className={selectedIds.has(results.matches[lightboxIndex].photo.id) ? "btn-primary" : "btn-secondary"}
                                    style={{ padding: '8px 24px', fontSize: '0.9rem', border: 'none', borderRadius: '20px' }}
                                >
                                    {selectedIds.has(results.matches[lightboxIndex].photo.id) ? '✓ Selected' : 'Select for Download'}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* go back to search form */}
                {results.matches.length > 0 && (
                    <motion.div
                        style={{ textAlign: 'center', marginTop: '32px' }}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                    >
                        <motion.button
                            onClick={() => { setResults(null); setSelectedIds(new Set()); }}
                            className="btn-secondary"
                            style={{ padding: '10px 28px', fontSize: '0.85rem' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            ← Search Again
                        </motion.button>
                    </motion.div>
                )}
            </motion.div>
        );
    }

    // the main search form page
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: '100%' }}
        >
            <motion.div
                initial={{ y: -15, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                style={{ marginBottom: '24px' }}
            >
                <h2>Find Your Photos</h2>
                <p className="muted" style={{ fontSize: '0.9rem' }}>Enter the event code or scan the QR code, then take a selfie to find your photos.</p>
            </motion.div>

            {error && (
                <motion.div
                    className="error-text"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{ maxWidth: '100%', marginBottom: '20px' }}
                >
                    {error}
                </motion.div>
            )}

            <motion.div
                className="panel"
                style={{ padding: '36px' }}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
            >
                <form onSubmit={handleSubmit} ref={formRef}>
                    {/* where they type the code or upload qr */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '16px', alignItems: 'end', marginBottom: '24px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label>Event Code</label>
                            <input
                                type="text" name="event_code" placeholder="e.g. A1B2C3D4"
                                style={{ fontSize: '1rem', letterSpacing: '2px', textTransform: 'uppercase', marginBottom: 0 }}
                            />
                        </div>

                        <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600, paddingBottom: '14px' }}>OR</div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label>Scan QR Code</label>
                            <motion.div className="file-upload-wrapper" whileHover={{ scale: 1.01 }} style={{ marginTop: 0 }}>
                                <input type="file" name="qr_upload" accept="image/*" onChange={(e) => handleFile(e, setQrText, 'Tap to upload QR')} className="file-input-hidden" />
                                <div className="upload-zone" style={{ padding: '12px' }}>
                                    <span style={{ fontSize: '0.85rem', color: qrText.startsWith('✓') ? 'var(--success)' : 'var(--text-muted)' }}>{qrText}</span>
                                </div>
                            </motion.div>
                        </div>
                    </div>

                    {/* pin code if the photographer asked for one */}
                    <div className="form-group" style={{ marginBottom: '24px' }}>
                        <label>Access PIN <span className="muted" style={{ fontWeight: 400, fontSize: '0.78rem' }}>(if required by photographer)</span></label>
                        <input
                            type="text" name="access_pin" placeholder="Leave empty if not required"
                            value={accessPin} onChange={(e) => setAccessPin(e.target.value)}
                            style={{ fontSize: '1rem', letterSpacing: '2px' }}
                            autoComplete="off"
                        />
                    </div>

                    <div style={{ height: '1px', background: 'var(--glass-border)', marginBottom: '24px' }}></div>

                    {/* where they take a selfie */}
                    <div className="form-group">
                        <label>Your Photo</label>
                        <div style={{ marginTop: '12px' }}>
                            <SelfieCapture
                                onCapture={(frames) => setCapturedBlob(frames)}
                                onClear={() => setCapturedBlob(null)}
                            />
                        </div>
                    </div>

                    {/* checking the privacy box */}
                    <div style={{ marginTop: '20px', marginBottom: '20px' }}>
                        <label style={{
                            display: 'flex', alignItems: 'flex-start', gap: '10px',
                            cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5
                        }}>
                            <input
                                type="checkbox"
                                checked={consent}
                                onChange={(e) => setConsent(e.target.checked)}
                                style={{ marginTop: '3px', accentColor: 'var(--primary)', flexShrink: 0 }}
                            />
                            <span>
                                I consent to my photo being used <strong>solely</strong> for face-matching in this event.
                                My selfie will not be stored or shared.
                            </span>
                        </label>
                    </div>

                    <div style={{ marginTop: '8px' }}>
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={loading || !consent}
                            type="submit"
                            className="primary mobile-full-btn"
                            style={{ width: '100%', opacity: consent ? 1 : 0.5 }}
                        >
                            {loading ? 'Searching...' : 'Find My Photos'}
                        </motion.button>
                    </div>
                </form>
            </motion.div>
        </motion.div>
    );
};
export default GuestSearch;