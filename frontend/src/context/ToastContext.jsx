import { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const ToastContext = createContext();

export const useToast = () => useContext(ToastContext);

let toastId = 0;

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const showToast = useCallback((message, type = 'info', duration = 3500) => {
        const id = ++toastId;
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, duration);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const styles = {
        success: {
            background: 'rgba(52, 211, 153, 0.15)',
            border: '1px solid rgba(52, 211, 153, 0.3)',
            color: '#34d399',
            icon: '✓'
        },
        error: {
            background: 'rgba(248, 113, 113, 0.15)',
            border: '1px solid rgba(248, 113, 113, 0.3)',
            color: '#f87171',
            icon: '✕'
        },
        info: {
            background: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            color: '#818cf8',
            icon: 'ℹ'
        }
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div style={{
                position: 'fixed', top: '88px', right: '24px',
                zIndex: 200000, display: 'flex', flexDirection: 'column',
                gap: '10px', pointerEvents: 'none', maxWidth: '400px'
            }}>
                <AnimatePresence>
                    {toasts.map(toast => {
                        const s = styles[toast.type] || styles.info;
                        return (
                            <motion.div
                                key={toast.id}
                                initial={{ opacity: 0, x: 80, scale: 0.9 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: 80, scale: 0.9 }}
                                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                                onClick={() => removeToast(toast.id)}
                                style={{
                                    padding: '14px 20px',
                                    borderRadius: '12px',
                                    background: s.background,
                                    border: s.border,
                                    backdropFilter: 'blur(16px)',
                                    WebkitBackdropFilter: 'blur(16px)',
                                    display: 'flex', alignItems: 'center', gap: '12px',
                                    cursor: 'pointer', pointerEvents: 'auto',
                                    boxShadow: '0 8px 32px -8px rgba(0,0,0,0.5)',
                                    fontFamily: 'var(--font)',
                                }}
                            >
                                <span style={{
                                    width: '24px', height: '24px', borderRadius: '50%',
                                    background: s.color, color: '#050510',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '0.75rem', fontWeight: 800, flexShrink: 0
                                }}>
                                    {s.icon}
                                </span>
                                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#f1f5f9', lineHeight: 1.4 }}>
                                    {toast.message}
                                </span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
};

export default ToastContext;
