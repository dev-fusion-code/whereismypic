import { Link, useNavigate } from 'react-router-dom';
import { useContext, useState } from 'react';
import AuthContext from '../context/AuthContext';
import { motion } from 'framer-motion';

import logoImg from '../assets/logo.png';

const Navbar = () => {
    let { user, logoutUser } = useContext(AuthContext);
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        logoutUser();
        navigate('/guest');
    };

    const MotionLink = motion(Link);

    const navItem = {
        hidden: { opacity: 0, y: -10 },
        show: { opacity: 1, y: 0 }
    };

    return (
        <header>
            <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
                <motion.div
                    className="brand"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                >
                    <img
                        src={logoImg}
                        alt="WhereIsMyPic"
                        style={{
                            height: '68px',
                            width: 'auto',
                            objectFit: 'contain',
                            filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.15))'
                        }}
                    />
                </motion.div>
            </Link>

            {/* mobile menu button */}
            <button
                className="mobile-menu-btn"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Toggle menu"
            >
                {menuOpen ? '✕' : '☰'}
            </button>

            <motion.nav
                className={`nav ${menuOpen ? 'open' : ''}`}
                initial="hidden"
                animate="show"
                variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } }}
            >
                {user ? (
                    <>
                        <motion.div variants={navItem}>
                            <MotionLink
                                to="/dashboard"
                                className="btn"
                                onClick={() => setMenuOpen(false)}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Dashboard
                            </MotionLink>
                        </motion.div>

                        <motion.div variants={navItem}>
                            <MotionLink
                                to="/event/new"
                                className="btn"
                                onClick={() => setMenuOpen(false)}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                New Event
                            </MotionLink>
                        </motion.div>

                        <motion.div variants={navItem}>
                            <MotionLink
                                to="/profile"
                                className="btn"
                                onClick={() => setMenuOpen(false)}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                <span>Profile</span>
                                {user.profile && user.profile.avatar_url ? (
                                    <div className="profile-thumb-nav" style={{ backgroundImage: `url('${user.profile.avatar_url}')` }}></div>
                                ) : (
                                    <span>👤</span>
                                )}
                            </MotionLink>
                        </motion.div>

                        <motion.div variants={navItem}>
                            <motion.button
                                onClick={() => { handleLogout(); setMenuOpen(false); }}
                                className="btn danger-btn"
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Logout
                            </motion.button>
                        </motion.div>
                    </>
                ) : (
                    <>
                        <motion.div variants={navItem}>
                            <MotionLink
                                to="/login"
                                className="btn"
                                onClick={() => setMenuOpen(false)}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Login
                            </MotionLink>
                        </motion.div>

                        <motion.div variants={navItem}>
                            <MotionLink
                                to="/guest"
                                className="btn"
                                onClick={() => setMenuOpen(false)}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                                style={{ background: 'linear-gradient(135deg, var(--primary), #7c3aed)', color: 'white' }}
                            >
                                Find My Photos
                            </MotionLink>
                        </motion.div>
                    </>
                )}
            </motion.nav>
        </header>
    );
};
export default Navbar;