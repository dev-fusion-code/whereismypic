import { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useToast } from '../context/ToastContext';
import Loader from '../components/Loader';
import ConfirmModal from '../components/ConfirmModal';

const containerVar = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const cardVar = {
    hidden: { opacity: 0, y: 30 },
    show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 100 } }
};

// a nice little counter animation
const CountUp = ({ end, duration = 600 }) => {
    const [value, setValue] = useState(0);
    const startTime = useRef(null);
    const rafId = useRef(null);

    useEffect(() => {
        if (end === 0) { setValue(0); return; }
        startTime.current = performance.now();

        const animate = (now) => {
            const elapsed = now - startTime.current;
            const progress = Math.min(elapsed / duration, 1);
            // ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.round(eased * end));
            if (progress < 1) {
                rafId.current = requestAnimationFrame(animate);
            }
        };
        rafId.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(rafId.current);
    }, [end, duration]);

    return <>{value}</>;
};

// fake cards to show while loading
const SkeletonStatCard = () => (
    <div className="stat-card skeleton-card" style={{ minHeight: '84px' }}>
        <div className="skeleton skeleton-text" style={{ width: '60px', height: '28px', marginBottom: '6px' }}></div>
        <div className="skeleton skeleton-text" style={{ width: '80px', height: '14px' }}></div>
    </div>
);

const SkeletonEventCard = () => (
    <div className="event-card skeleton-card">
        <div className="event-card-header" style={{ padding: '20px' }}>
            <div className="skeleton skeleton-text" style={{ width: '80px', height: '20px', marginBottom: '10px' }}></div>
            <div className="skeleton skeleton-text" style={{ width: '150px', height: '18px' }}></div>
        </div>
        <div className="event-card-meta" style={{ padding: '0 20px 12px' }}>
            <div className="skeleton skeleton-text" style={{ width: '100px', height: '14px' }}></div>
        </div>
        <div className="event-card-actions" style={{ padding: '0 20px 20px' }}>
            <div className="skeleton skeleton-text" style={{ width: '100%', height: '40px', borderRadius: '8px' }}></div>
        </div>
    </div>
);

const Dashboard = () => {
    const { showToast } = useToast();
    const [data, setData] = useState({ events: [], gallery: [], stats: { total_events: 0, total_photos: 0 } });
    const [loading, setLoading] = useState(true);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, eventId: null, eventName: '' });

    useEffect(() => {
        const start = Date.now();
        api.get('dashboard/').then(res => {
            const elapsed = Date.now() - start;
            const delay = Math.max(0, 800 - elapsed);
            setTimeout(() => {
                setData(res.data);
                setLoading(false);
            }, delay);
        }).catch(() => {
            const elapsed = Date.now() - start;
            setTimeout(() => setLoading(false), Math.max(0, 800 - elapsed));
        });
    }, []);

    const handleDeleteClick = (id, name) => {
        setConfirmModal({ isOpen: true, eventId: id, eventName: name });
    };

    const confirmDelete = async () => {
        const { eventId } = confirmModal;
        if (!eventId) return;

        await api.delete(`event/${eventId}/`);
        setData(prev => ({
            ...prev,
            events: prev.events.filter(e => e.id !== eventId),
            stats: { ...prev.stats, total_events: prev.stats.total_events - 1 }
        }));
        showToast('Event deleted', 'success');
        setConfirmModal({ isOpen: false, eventId: null, eventName: '' }); // Close modal after deletion
    };

    if (loading) {
        return <Loader message="Loading dashboard" fullPage />;
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ width: "100%" }}
        >
            {/* top of page */}
            <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                style={{ marginBottom: '8px' }}
            >
                <h2>Dashboard</h2>
                <p className="muted" style={{ fontSize: '0.9rem' }}>Manage your events and photos</p>
            </motion.div>

            {/* some quick numbers */}
            <motion.div
                className="stats-row"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
            >
                <div className="stat-card">
                    <div className="stat-value"><CountUp end={data.stats.total_events} /></div>
                    <div className="stat-label">Events</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value"><CountUp end={data.stats.total_photos} /></div>
                    <div className="stat-label">Total Photos</div>
                </div>
                <Link to="/event/new" style={{ flex: 1, textDecoration: 'none', minWidth: '140px', display: 'flex' }}>
                    <motion.div
                        className="stat-card"
                        style={{ cursor: 'pointer', borderColor: 'rgba(99, 102, 241, 0.2)', flex: 1 }}
                        whileHover={{ scale: 1.02, borderColor: 'var(--primary)' }}
                        whileTap={{ scale: 0.98 }}
                    >
                        <div className="stat-value">+</div>
                        <div className="stat-label">New Event</div>
                    </motion.div>
                </Link>
            </motion.div>

            {/* list of events */}
            <h3>Your Events</h3>
            <motion.div
                className="grid"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}
                variants={containerVar}
                initial="hidden"
                animate="show"
            >
                {data.events.map(event => (
                    <motion.div key={event.id} className="event-card" variants={cardVar}>
                        <div className="event-card-header">
                            <div>
                                <span className="badge" style={{ marginBottom: '8px', display: 'inline-block' }}>{event.code}</span>
                                <h4>{event.name || "Untitled Event"}</h4>
                            </div>
                        </div>
                        <div className="event-card-meta">
                            <span>{event.photo_count} photos</span>
                            <span>•</span>
                            <span>{new Date(event.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="event-card-actions" style={{ alignItems: 'stretch' }}>
                            <Link to={`/event/${event.id}`} style={{ flex: 1, display: 'flex' }}>
                                <motion.button
                                    className="btn-primary"
                                    style={{ width: '100%', fontSize: '0.85rem', padding: '12px' }}
                                    whileTap={{ scale: 0.95 }}
                                >
                                    Open Album
                                </motion.button>
                            </Link>
                            <motion.button
                                onClick={() => handleDeleteClick(event.id, event.name || 'Untitled Event')}
                                className="btn-secondary"
                                style={{ background: 'rgba(248, 113, 113, 0.08)', borderColor: 'rgba(248, 113, 113, 0.2)', color: 'var(--danger)', padding: '12px 14px', fontSize: '0.85rem' }}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                            >
                                🗑
                            </motion.button>
                        </div>
                    </motion.div>
                ))}

                {data.events.length === 0 && (
                    <div className="panel" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '48px' }}>
                        <div style={{ fontSize: '2.5rem', marginBottom: '12px', opacity: 0.5 }}>📷</div>
                        <h4 style={{ marginBottom: '8px' }}>No events yet</h4>
                        <p className="muted" style={{ marginBottom: '20px', fontSize: '0.9rem' }}>Create your first event to start uploading photos</p>
                        <Link to="/event/new">
                            <motion.button className="btn-primary" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                                Create Event
                            </motion.button>
                        </Link>
                    </div>
                )}
            </motion.div>

            {/* photos uploaded recently */}
            {data.gallery.length > 0 && (
                <>
                    <h3 style={{ marginTop: '40px' }}>Recent Uploads</h3>
                    <div className="grid">
                        {data.gallery.map((item, i) => (
                            <motion.div
                                key={item.id}
                                className="card"
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.03 * i, type: "spring", damping: 20 }}
                                whileHover={{ scale: 1.03 }}
                            >
                                <div style={{ height: '160px', width: '100%', overflow: 'hidden' }}>
                                    <img
                                        src={item.data_uri}
                                        alt="Recent upload"
                                        loading="lazy"
                                        decoding="async"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                </div>
                                <div className="meta" style={{ padding: '10px 14px' }}>
                                    <div className="muted" style={{ fontSize: '0.75rem' }}>{item.event_code}</div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </>
            )}
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title="Delete Event"
                message={`Are you sure you want to delete event "${confirmModal.eventName}"? All photos associated with this event will be permanently removed.`}
                confirmText="Delete Event"
                onConfirm={confirmDelete}
                onCancel={() => setConfirmModal({ isOpen: false, eventId: null, eventName: '' })}
            />
        </motion.div>
    );
};
export default Dashboard;