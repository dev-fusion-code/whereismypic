import { useState } from 'react';
import api from '../api/axios';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../context/ToastContext';

const CreateEvent = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [uploadText, setUploadText] = useState('Click or drag photos here');
    const [fileCount, setFileCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [error, setError] = useState('');
    const [accessPin, setAccessPin] = useState('');
    const [showPhotographer, setShowPhotographer] = useState(true);

    const handleFileChange = (e) => {
        const count = e.target.files.length;
        setFileCount(count);
        setUploadText(count > 0 ? `${count} photo${count > 1 ? 's' : ''} selected` : 'Click or drag photos here');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setUploadProgress(0);
        try {
            const res = await api.post('event/create/', {
                name: e.target.event_name.value,
                access_pin: accessPin,
                show_photographer: showPhotographer,
            });
            const eventId = res.data.id;

            if (e.target.photos.files.length > 0) {
                const fd = new FormData();
                fd.append('event_id', eventId);
                for (let file of e.target.photos.files) fd.append('photos', file);
                await api.post('photos/upload/', fd, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (progressEvent) => {
                        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                        setUploadProgress(percent);
                    }
                });
            }
            showToast('Event created successfully!', 'success');
            navigate(`/event/${eventId}`);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create event. Please try again.');
        }
        setLoading(false);
        setUploadProgress(0);
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: "100%" }}
        >
            <h2>Create New Event</h2>
            <p className="muted" style={{ fontSize: '0.9rem', marginBottom: '24px' }}>
                A unique event code and QR code will be generated automatically.
            </p>

            <motion.div
                className="panel"
                style={{ padding: '36px' }}
                initial={{ scale: 0.98, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1 }}
            >
                {error && <div className="error-text">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group" style={{ marginBottom: '20px' }}>
                        <label>Event Name</label>
                        <motion.input
                            whileFocus={{ borderColor: "var(--primary)" }}
                            type="text" name="event_name" placeholder="e.g. Wedding Reception 2024"
                        />
                        <p className="muted" style={{ fontSize: '0.78rem', marginTop: '-8px' }}>
                            Optional — you can name it later.
                        </p>
                    </div>

                    <div className="form-group">
                        <label>Upload Photos</label>
                        <motion.div
                            className="file-upload-wrapper"
                            whileHover={{ scale: 1.01 }}
                        >
                            <input type="file" name="photos" accept="image/*" onChange={handleFileChange} multiple required className="file-input-hidden" />
                            <div className="upload-zone">
                                <motion.div
                                    className="upload-icon"
                                    animate={{ y: [0, -6, 0] }}
                                    transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
                                >
                                    ☁️
                                </motion.div>
                                <div className="upload-text" style={{ color: fileCount > 0 ? 'var(--success)' : 'var(--text-main)' }}>
                                    {fileCount > 0 ? `✓ ${uploadText}` : uploadText}
                                </div>
                                <div className="upload-hint">Faces will be auto-detected during upload</div>
                            </div>
                        </motion.div>
                    </div>

                    {/* security stuff like passwords */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label>Guest Access PIN <span className="muted" style={{ fontWeight: 400, fontSize: '0.78rem' }}>(optional)</span></label>
                            <motion.input
                                whileFocus={{ borderColor: "var(--primary)" }}
                                type="text" value={accessPin} onChange={(e) => setAccessPin(e.target.value)}
                                placeholder="e.g. 1234" maxLength={32} autoComplete="off"
                                style={{ letterSpacing: '2px' }}
                            />
                            <p className="muted" style={{ fontSize: '0.78rem', marginTop: '-8px' }}>
                                If set, guests need this PIN to search photos.
                            </p>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                            <label>Photographer Visibility</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 0' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                                    <input
                                        type="checkbox" checked={showPhotographer}
                                        onChange={(e) => setShowPhotographer(e.target.checked)}
                                        style={{ accentColor: 'var(--primary)' }}
                                    />
                                    Show my name to guests
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* showing upload progress */}
                    <AnimatePresence>
                        {loading && uploadProgress > 0 && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                style={{ marginTop: '16px' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Uploading photos...</span>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--primary-light)', fontWeight: 700 }}>{uploadProgress}%</span>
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

                    <div style={{ marginTop: '28px' }}>
                        <motion.button
                            disabled={loading}
                            type="submit"
                            className="primary mobile-full-btn"
                            style={{ width: '100%' }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                        >
                            {loading ? (uploadProgress > 0 ? `Uploading... ${uploadProgress}%` : 'Creating event...') : 'Create & Upload'}
                        </motion.button>
                    </div>
                </form>
            </motion.div>
        </motion.div>
    );
};
export default CreateEvent;