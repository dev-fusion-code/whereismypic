import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../context/ToastContext';

import Loader from '../components/Loader';
import ConfirmModal from '../components/ConfirmModal';

const containerVar = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.04 } }
};

const cardVar = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 100 } }
};

const EventDetail = () => {
    const { id } = useParams();
    const { showToast } = useToast();
    const [event, setEvent] = useState(null);
    const [photos, setPhotos] = useState([]);
    const [selected, setSelected] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [editingName, setEditingName] = useState(false);
    const [editName, setEditName] = useState('');
    const [lightboxIndex, setLightboxIndex] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const fileInputRef = useRef(null);
    const editInputRef = useRef(null);
    const dragCounter = useRef(0);
    // passwords and stuff
    const [localPin, setLocalPin] = useState('');
    const [localShowPhotographer, setLocalShowPhotographer] = useState(true);
    const [savingSettings, setSavingSettings] = useState(false);

    // use keyboard to look through photos
    useEffect(() => {
        if (lightboxIndex === null) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setLightboxIndex(null);
            else if (e.key === 'ArrowLeft' && lightboxIndex > 0) setLightboxIndex(prev => prev - 1);
            else if (e.key === 'ArrowRight' && lightboxIndex < photos.length - 1) setLightboxIndex(prev => prev + 1);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [lightboxIndex, photos.length]);

    useEffect(() => {
        const start = Date.now();
        api.get(`event/${id}/`).then(res => {
            const elapsed = Date.now() - start;
            const delay = Math.max(0, 800 - elapsed);
            setTimeout(() => {
                setEvent(res.data.event);
                setPhotos(res.data.photos);
                setLocalPin(res.data.event.access_pin || '');
                setLocalShowPhotographer(res.data.event.show_photographer !== false);
            }, delay);
        });
    }, [id]);

    const toggleSelect = (pid) => {
        setSelected(prev => prev.includes(pid) ? prev.filter(x => x !== pid) : [...prev, pid]);
    };

    const confirmDelete = async () => {
        await api.post('photos/delete/', { photo_ids: selected });
        setPhotos(prev => prev.filter(p => !selected.includes(p.id)));
        showToast(`${selected.length} photo${selected.length > 1 ? 's' : ''} deleted`, 'success');
        setSelected([]);
        setIsDeleteModalOpen(false);
    };

    const uploadFiles = async (files) => {
        if (!files || files.length === 0) return;

        setUploading(true);
        setUploadProgress(0);

        const fd = new FormData();
        fd.append('event_id', id);
        for (let f of files) fd.append('photos', f);

        try {
            await api.post('photos/upload/', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setUploadProgress(percent);
                }
            });
            const res = await api.get(`event/${id}/`);
            setPhotos(res.data.photos);
            showToast(`${files.length} photo${files.length > 1 ? 's' : ''} uploaded successfully`, 'success');
        } catch (err) {
            showToast(err.response?.data?.error || 'Upload failed. Please try again.', 'error');
        }
        setUploading(false);
        setUploadProgress(0);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleUpload = (e) => uploadFiles(e.target.files);

    // let users drag photos onto the page
    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current++;
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            setDragging(true);
        }
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current--;
        if (dragCounter.current === 0) {
            setDragging(false);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        dragCounter.current = 0;
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            uploadFiles(e.dataTransfer.files);
            e.dataTransfer.clearData();
        }
    };

    // renaming the event
    const startEditing = () => {
        setEditName(event.name || '');
        setEditingName(true);
        setTimeout(() => editInputRef.current?.focus(), 50);
    };

    const saveEventName = async () => {
        setEditingName(false);
        if (editName === (event.name || '')) return;
        try {
            const res = await api.put(`event/${id}/`, { name: editName });
            setEvent(res.data);
            showToast('Event renamed', 'success');
        } catch {
            showToast('Failed to rename event', 'error');
        }
    };

    const saveSecuritySettings = async () => {
        setSavingSettings(true);
        try {
            const res = await api.put(`event/${id}/`, {
                name: event.name,
                access_pin: localPin,
                show_photographer: localShowPhotographer,
            });
            setEvent(res.data);
            showToast('Security settings saved', 'success');
        } catch {
            showToast('Failed to save settings', 'error');
        }
        setSavingSettings(false);
    };

    if (!event) {
        return <Loader message="Loading event" fullPage />;
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ width: "100%", position: 'relative' }}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            {/* big target when dragging photos */}
            <AnimatePresence>
                {dragging && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                            background: 'rgba(99, 102, 241, 0.12)', zIndex: 99999,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            backdropFilter: 'blur(4px)', border: '3px dashed var(--primary)',
                            pointerEvents: 'none'
                        }}
                    >
                        <motion.div
                            initial={{ scale: 0.8 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', bounce: 0.4 }}
                            style={{
                                padding: '40px 60px', background: 'var(--glass-bg)',
                                borderRadius: 'var(--radius-xl)', textAlign: 'center',
                                border: '1px solid var(--glass-border)',
                                boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
                            }}
                        >
                            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📸</div>
                            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main)' }}>Drop photos here</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>Release to start uploading</div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* the top part with event info */}
            <motion.div
                className="glass-panel"
                style={{ padding: '28px', marginBottom: '28px', display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", damping: 20 }}
            >
                <motion.div
                    style={{ background: 'white', padding: '12px', borderRadius: 'var(--radius-md)', flexShrink: 0 }}
                    whileHover={{ scale: 1.03 }}
                >
                    {event.qr_uri ? (
                        <img src={event.qr_uri} alt="Event QR Code" style={{ width: '120px', height: '120px', display: 'block' }} />
                    ) : (
                        <div style={{ width: '120px', height: '120px', background: '#eee', borderRadius: '8px' }}></div>
                    )}
                </motion.div>

                <div style={{ flex: 1, minWidth: '200px' }}>
                    <span className="badge" style={{ marginBottom: '8px', display: 'inline-block' }}>{event.code}</span>

                    {/* clicking name lets you change it */}
                    {editingName ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <input
                                ref={editInputRef}
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                onBlur={saveEventName}
                                onKeyDown={(e) => e.key === 'Enter' && saveEventName()}
                                style={{ fontSize: '1.5rem', fontWeight: 800, padding: '4px 8px', marginBottom: 0 }}
                                placeholder="Event name"
                            />
                        </div>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginBottom: '8px' }}>
                            <h2 style={{ marginBottom: 0 }}>{event.name || "Untitled Event"}</h2>
                            <motion.button
                                onClick={startEditing}
                                style={{
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    fontSize: '1.4rem', opacity: 0.8, padding: 0,
                                    transform: 'translateY(-2px)'
                                }}
                                whileHover={{ opacity: 1, scale: 1.15 }}
                                whileTap={{ scale: 0.9 }}
                                title="Rename event"
                            >
                                ✏️
                            </motion.button>
                        </div>
                    )}
                    <p className="muted" style={{ fontSize: '0.85rem' }}>
                        {new Date(event.created_at).toLocaleDateString()} • {photos.length} photos
                    </p>

                    <div style={{ marginTop: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <motion.a
                            href={event.qr_uri}
                            download={`Event-${event.code}-QR.png`}
                            className="btn-secondary"
                            style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: 'var(--radius-sm)' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            ⬇ Download QR
                        </motion.a>

                        <motion.button
                            onClick={() => fileInputRef.current?.click()}
                            className="primary"
                            style={{ fontSize: '0.8rem', padding: '8px 16px', borderRadius: 'var(--radius-sm)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={uploading}
                        >
                            {uploading ? 'Uploading...' : '+ Add Photos'}
                        </motion.button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleUpload}
                            style={{ display: 'none' }}
                        />
                    </div>

                    {/* settings for pins and showing name */}
                    <div style={{ width: '100%', display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap', marginTop: '12px', paddingTop: '16px', borderTop: '1px solid var(--glass-border)' }}>
                        <div style={{ flex: '1 1 160px' }}>
                            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Guest Access PIN</label>
                            <input
                                type="text" value={localPin} onChange={(e) => setLocalPin(e.target.value)}
                                placeholder="No PIN set" maxLength={32} autoComplete="off"
                                style={{ fontSize: '0.85rem', letterSpacing: '2px', padding: '8px 12px', marginBottom: 0 }}
                            />
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-muted)', paddingBottom: '10px' }}>
                            <input
                                type="checkbox" checked={localShowPhotographer}
                                onChange={(e) => setLocalShowPhotographer(e.target.checked)}
                                style={{ accentColor: 'var(--primary)' }}
                            />
                            Show my name to guests
                        </label>
                        <motion.button
                            onClick={saveSecuritySettings}
                            className="btn-secondary"
                            style={{ fontSize: '0.78rem', padding: '8px 16px', borderRadius: 'var(--radius-sm)', flexShrink: 0, marginBottom: '2px' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={savingSettings}
                        >
                            {savingSettings ? 'Saving...' : 'Save Settings'}
                        </motion.button>
                    </div>
                </div>
            </motion.div>

            {/* shows upload progress */}
            <AnimatePresence>
                {uploading && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        style={{
                            marginBottom: '20px', padding: '16px 20px',
                            background: 'var(--glass-bg)', border: '1px solid var(--glass-border)',
                            borderRadius: 'var(--radius-md)'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Uploading photos...</span>
                            <span style={{ fontSize: '0.85rem', color: 'var(--primary-light)', fontWeight: 700 }}>{uploadProgress}%</span>
                        </div>
                        <div style={{
                            width: '100%', height: '6px', borderRadius: '3px',
                            background: 'rgba(255,255,255,0.06)', overflow: 'hidden'
                        }}>
                            <motion.div
                                initial={{ width: '0%' }}
                                animate={{ width: `${uploadProgress}%` }}
                                transition={{ duration: 0.3, ease: 'easeOut' }}
                                style={{
                                    height: '100%', borderRadius: '3px',
                                    background: 'linear-gradient(90deg, var(--primary), var(--primary-light))',
                                    boxShadow: '0 0 12px var(--primary-glow)'
                                }}
                            />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* buttons to delete */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3>Event Photos</h3>

                <AnimatePresence>
                    {selected.length > 0 && (
                        <motion.button
                            onClick={() => setIsDeleteModalOpen(true)}
                            className="danger-btn"
                            style={{ background: 'rgba(248, 113, 113, 0.08)', color: 'var(--danger)', borderColor: 'rgba(248, 113, 113, 0.2)', padding: '8px 16px', fontSize: '0.85rem' }}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            Delete ({selected.length})
                        </motion.button>
                    )}
                </AnimatePresence>
            </div>

            {/* all the event photos */}
            <motion.div
                className="grid"
                variants={containerVar}
                initial="hidden"
                animate="show"
            >
                {photos.map((p) => {
                    const isSelected = selected.includes(p.id);
                    return (
                        <motion.div
                            key={p.id}
                            className={`pro-card ${isSelected ? 'selected' : ''}`}
                            variants={cardVar}
                            style={{ border: isSelected ? '2px solid var(--primary)' : undefined }}
                        >
                            <div
                                style={{ height: '220px', width: '100%', overflow: 'hidden', cursor: 'pointer' }}
                                onClick={() => setLightboxIndex(photos.indexOf(p))}
                            >
                                <motion.img
                                    src={p.data_uri}
                                    alt={`Photo ${p.id}`}
                                    loading="lazy"
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    animate={{ scale: isSelected ? 1.03 : 1 }}
                                />
                            </div>

                            <div
                                className="meta"
                                style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px', background: isSelected ? 'rgba(99, 102, 241, 0.06)' : 'transparent', cursor: 'pointer' }}
                                onClick={() => toggleSelect(p.id)}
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
                                <span className="muted" style={{ fontSize: '0.78rem' }}>
                                    {isSelected ? 'Selected' : 'Select'}
                                </span>
                            </div>
                        </motion.div>
                    );
                })}
                {photos.length === 0 && (
                    <div className="panel" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '48px' }}>
                        <div style={{ fontSize: '2.5rem', marginBottom: '12px', opacity: 0.5 }}>📷</div>
                        <h4 style={{ marginBottom: '8px' }}>No photos yet</h4>
                        <p className="muted" style={{ fontSize: '0.9rem', marginBottom: '20px' }}>Upload photos or drag and drop them here</p>
                        <motion.button
                            onClick={() => fileInputRef.current?.click()}
                            className="primary"
                            style={{ padding: '12px 28px' }}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                        >
                            + Add Photos
                        </motion.button>
                    </div>
                )}
            </motion.div>

            {/* big photo viewer */}
            <AnimatePresence>
                {lightboxIndex !== null && photos[lightboxIndex] && (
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
                        {/* close big photo */}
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

                        {/* shows which photo we're on */}
                        <div style={{
                            position: 'absolute', top: '24px', left: '50%', transform: 'translateX(-50%)',
                            color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', fontWeight: 600,
                            background: 'rgba(0,0,0,0.4)', padding: '6px 16px', borderRadius: '20px',
                            zIndex: 2,
                        }}>
                            {lightboxIndex + 1} / {photos.length}
                        </div>

                        {/* go back a photo */}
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
                                    paddingBottom: '4px', paddingRight: '2px', // optical centering for ‹
                                    zIndex: 2,
                                }}
                                whileHover={{ scale: 1.1, background: 'rgba(255,255,255,0.2)' }}
                                whileTap={{ scale: 0.9 }}
                            >
                                ‹
                            </motion.button>
                        )}

                        {/* go to next photo */}
                        {lightboxIndex < photos.length - 1 && (
                            <motion.button
                                className="lightbox-next lightbox-nav-btn"
                                onClick={(e) => { e.stopPropagation(); setLightboxIndex(prev => prev + 1); }}
                                style={{
                                    position: 'absolute', right: '16px', top: 'calc(50% - 24px)',
                                    background: 'rgba(255,255,255,0.1)', border: 'none',
                                    color: 'white', fontSize: '1.5rem', cursor: 'pointer',
                                    width: '48px', height: '48px', borderRadius: '50%',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    paddingBottom: '4px', paddingLeft: '2px', // optical centering for ›
                                    zIndex: 2,
                                }}
                                whileHover={{ scale: 1.1, background: 'rgba(255,255,255,0.2)' }}
                                whileTap={{ scale: 0.9 }}
                            >
                                ›
                            </motion.button>
                        )}

                        {/* the actual photo */}
                        <motion.img
                            key={lightboxIndex}
                            src={photos[lightboxIndex].data_uri}
                            alt={`Photo ${photos[lightboxIndex].id}`}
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
                    </motion.div>
                )}
            </AnimatePresence>

            <ConfirmModal
                isOpen={isDeleteModalOpen}
                title="Delete Photos"
                message={`Are you sure you want to delete ${selected.length} selected photo${selected.length > 1 ? 's' : ''}? This action cannot be undone.`}
                confirmText="Delete"
                onConfirm={confirmDelete}
                onCancel={() => setIsDeleteModalOpen(false)}
            />
        </motion.div>
    );
};
export default EventDetail;