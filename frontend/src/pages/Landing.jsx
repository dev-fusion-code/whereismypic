import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import logo from '../assets/logo.png';

const Landing = () => {
    return (
        <div className="landing-fullscreen">
            <div className="landing-grid-bg" />

            {/* top banner */}
            <motion.div
                className="landing-content"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
                {/* logo */}
                <motion.img
                    src={logo}
                    alt="whereismypic?"
                    className="landing-brand-logo"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1, duration: 0.7 }}
                />

                {/* catchy text */}
                <motion.p
                    className="landing-subtitle"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35, duration: 0.6 }}
                >
                    Effortlessly find your photos from any event
                </motion.p>

                {/* call to action buttons */}
                <motion.div
                    className="landing-buttons"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.55, duration: 0.6 }}
                >
                    <Link to="/guest">
                        <motion.button
                            className="btn-landing-primary"
                            whileHover={{ scale: 1.04, boxShadow: "0 14px 40px rgba(99, 102, 241, 0.55)" }}
                            whileTap={{ scale: 0.97 }}
                        >
                            Find My Photos
                        </motion.button>
                    </Link>
                    <Link to="/login">
                        <motion.button
                            className="btn-landing-secondary"
                            whileHover={{ scale: 1.04, background: 'rgba(255,255,255,0.08)' }}
                            whileTap={{ scale: 0.97 }}
                        >
                            Photographer Login
                        </motion.button>
                    </Link>
                </motion.div>
            </motion.div>

            {/* instructions section */}
            <motion.div
                className="landing-steps-section"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85, duration: 0.8 }}
            >
                <div className="landing-steps-label">How it Works</div>
                <div className="landing-steps-row">
                    {[
                        { icon: '📸', title: 'Take a Selfie', desc: 'Quick live capture verifies your identity' },
                        { icon: '🧠', title: 'AI Matches You', desc: 'Face recognition scans the entire album' },
                        { icon: '📥', title: 'Download & Share', desc: 'Get all your photos as a zip file' },
                    ].map((step, i) => (
                        <motion.div
                            key={step.title}
                            className="landing-step-card"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.05 + i * 0.1 }}
                            whileHover={{ y: -6, borderColor: 'rgba(99,102,241,0.3)' }}
                        >
                            <div className="landing-step-icon">{step.icon}</div>
                            <div className="landing-step-title">{step.title}</div>
                            <div className="landing-step-desc">{step.desc}</div>
                            {i < 2 && <div className="landing-step-connector" />}
                        </motion.div>
                    ))}
                </div>
            </motion.div>

            {/* security text at the bottom */}
            <motion.div
                className="landing-trust"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.4, duration: 0.8 }}
            >
                🔒 Secure & Private · Photos never stored after processing
            </motion.div>
        </div>
    );
};
export default Landing;