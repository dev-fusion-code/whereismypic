import { motion } from 'framer-motion';

const Loader = ({ message = 'Loading...', fullPage = false, compact = false }) => {
    const dotCount = 3;
    const dots = Array.from({ length: dotCount });

    const content = (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: compact ? '16px' : '24px',
                padding: compact ? '24px' : '48px',
                ...(fullPage ? { minHeight: '60vh' } : {}),
            }}
        >
            {/* spinning rings */}
            <div style={{ position: 'relative', width: compact ? '48px' : '64px', height: compact ? '48px' : '64px' }}>
                {/* outside ring */}
                <motion.div
                    style={{
                        position: 'absolute', inset: 0,
                        borderRadius: '50%',
                        border: `${compact ? 2 : 3}px solid transparent`,
                        borderTopColor: 'var(--primary)',
                        borderRightColor: 'var(--primary-light)',
                    }}
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                />
                {/* middle ring */}
                <motion.div
                    style={{
                        position: 'absolute',
                        inset: compact ? '6px' : '8px',
                        borderRadius: '50%',
                        border: `${compact ? 2 : 3}px solid transparent`,
                        borderBottomColor: 'var(--accent)',
                        borderLeftColor: 'rgba(236, 72, 153, 0.5)',
                    }}
                    animate={{ rotate: -360 }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                />
                {/* glowing center */}
                <motion.div
                    style={{
                        position: 'absolute',
                        inset: compact ? '14px' : '18px',
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, var(--primary-glow) 0%, transparent 70%)',
                    }}
                    animate={{ scale: [1, 1.4, 1], opacity: [0.6, 1, 0.6] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                />
            </div>

            {/* loading text and dots */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                <span style={{
                    fontSize: compact ? '0.85rem' : '0.95rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    letterSpacing: '0.02em',
                }}>
                    {message}
                </span>
                <span style={{ display: 'flex', gap: '2px', width: '20px' }}>
                    {dots.map((_, i) => (
                        <motion.span
                            key={i}
                            style={{
                                width: '4px', height: '4px',
                                borderRadius: '50%',
                                background: 'var(--text-muted)',
                                display: 'block',
                            }}
                            animate={{ opacity: [0.2, 1, 0.2] }}
                            transition={{
                                repeat: Infinity,
                                duration: 1.2,
                                delay: i * 0.2,
                                ease: 'easeInOut',
                            }}
                        />
                    ))}
                </span>
            </div>
        </motion.div>
    );

    return content;
};

export default Loader;
