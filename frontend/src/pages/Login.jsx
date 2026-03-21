import { useContext, useState } from 'react';
import AuthContext from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

const Login = () => {
    const { loginUser } = useContext(AuthContext);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const success = await loginUser(e);
        if (success) navigate('/dashboard');
        else setError("Invalid credentials. Please try again.");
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
                        📸
                    </motion.div>
                    <h2>Welcome back</h2>
                    <p className="muted" style={{ fontSize: '0.9rem' }}>Sign in to your photographer dashboard</p>
                </div>

                {error && <p className="error-text">{error}</p>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Username</label>
                        <motion.input
                            whileFocus={{ borderColor: "var(--primary)" }}
                            type="text" name="username" placeholder="Enter your username" required
                            autoComplete="username"
                        />
                    </div>
                    <div className="form-group">
                        <label>Password</label>
                        <motion.input
                            whileFocus={{ borderColor: "var(--primary)" }}
                            type="password" name="password" placeholder="••••••••" required
                            autoComplete="current-password"
                        />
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
                            {loading ? 'Signing in...' : 'Sign In'}
                        </motion.button>
                    </div>
                </form>

                <div className="auth-footer">
                    <span className="muted">New here? <Link to="/signup">Create an account</Link></span>
                </div>
            </div>
        </motion.div>
    );
};
export default Login;