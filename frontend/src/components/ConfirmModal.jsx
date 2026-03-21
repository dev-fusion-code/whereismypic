import { motion, AnimatePresence } from 'framer-motion';

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel, confirmText = 'Confirm', confirmType = 'danger' }) => {
    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                    position: 'fixed', inset: 0,
                    background: 'rgba(0, 0, 0, 0.75)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    zIndex: 200000, backdropFilter: 'blur(8px)',
                    padding: '24px'
                }}
                onClick={onCancel}
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="glass-panel"
                    style={{
                        padding: '32px',
                        maxWidth: '400px',
                        width: '100%',
                        textAlign: 'center',
                        position: 'relative'
                    }}
                    onClick={e => e.stopPropagation()}
                >
                    <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>
                        {confirmType === 'danger' ? '⚠️' : '❓'}
                    </div>
                    <h3 style={{ marginTop: 0, justifyContent: 'center' }}>{title}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '32px', lineHeight: 1.6 }}>
                        {message}
                    </p>

                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        <button className="btn-secondary" onClick={onCancel} style={{ flex: 1, padding: '12px' }}>
                            Cancel
                        </button>
                        <button
                            className={confirmType === 'danger' ? 'danger-btn' : 'btn-primary'}
                            onClick={() => {
                                onConfirm();
                                onCancel();
                            }}
                            style={{ flex: 1, padding: '12px' }}
                        >
                            {confirmText}
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default ConfirmModal;
