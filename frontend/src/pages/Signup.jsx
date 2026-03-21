import { useState } from 'react';
import api from '../api/axios';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const Signup = () => {
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const password = e.target.password.value;
        const confirmPassword = e.target.confirm_password.value;

        if (password !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }
        if (password.length < 8) {
            setError("Password must be at least 8 characters");
            return;
        }

        setLoading(true);
        try {
            await api.post('auth/signup/', {
                username: e.target.username.value,
                email: e.target.email.value,
                password: password
            });
            navigate('/login');
        } catch (err) {
            setError(err.response?.data?.error || "Registration failed. Please try again.");
        }
        setLoading(false);
    };

    return (
        <motion.div
            className="auth-container"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
            <div className="auth-panel">
                <div className="auth-header">
                    <motion.div
                        className="auth-icon"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", bounce: 0.5, delay: 0.2 }}
                    >
                        ✨
                    </motion.div>
                    <h2>Create Account</h2>
                    <p className="muted" style={{ fontSize: '0.9rem' }}>Set up your photographer profile</p>
                </div>

                {error && <div className="error-text">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Username</label>
                        <motion.input whileFocus={{ borderColor: "var(--primary)" }} type="text" name="username" placeholder="Choose a username" required autoComplete="username" />
                    </div>
                    <div className="form-group">
                        <label>Email</label>
                        <motion.input whileFocus={{ borderColor: "var(--primary)" }} type="email" name="email" placeholder="you@example.com" required autoComplete="email" />
                    </div>
                    <div className="form-group">
                        <label>Password</label>
                        <motion.input whileFocus={{ borderColor: "var(--primary)" }} type="password" name="password" placeholder="Minimum 8 characters" required autoComplete="new-password" />
                    </div>
                    <div className="form-group">
                        <label>Confirm Password</label>
                        <motion.input whileFocus={{ borderColor: "var(--primary)" }} type="password" name="confirm_password" placeholder="Repeat password" required autoComplete="new-password" />
                    </div>
                    <div style={{ marginTop: '8px' }}>
                        <motion.button
                            type="submit"
                            className="primary mobile-full-btn"
                            style={{ width: '100%' }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={loading}
                        >
                            {loading ? 'Creating account...' : 'Create Account'}
                        </motion.button>
                    </div>
                </form>

                <div className="auth-footer">
                    <span className="muted">Already have an account? <Link to="/login">Sign in</Link></span>
                </div>
            </div>
        </motion.div>
    );
};
export default Signup;