import { useState, useEffect, useContext } from 'react';
import api from '../api/axios';
import AuthContext from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

const Profile = () => {
    const { user, logoutUser, updateGlobalUser } = useContext(AuthContext);
    const [profile, setProfile] = useState({ username: '', email: '', profile: { avatar_url: null } });
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(false);
    // variables for changing password
    const [pwCurrent, setPwCurrent] = useState('');
    const [pwNew, setPwNew] = useState('');
    const [pwConfirm, setPwConfirm] = useState('');
    const [pwSaving, setPwSaving] = useState(false);
    const [pwMessage, setPwMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        api.get('profile/').then(res => setProfile(res.data));
    }, []);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage({ type: '', text: '' });

        const fd = new FormData();
        fd.append('email', e.target.email.value);
        if (e.target.avatar.files[0]) {
            fd.append('avatar', e.target.avatar.files[0]);
        }

        try {
            const res = await api.put('profile/', fd, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setProfile(res.data);
            if (updateGlobalUser) updateGlobalUser(res.data);
            setMessage({ type: 'success', text: 'Profile updated successfully' });
        } catch (err) {
            setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to update profile' });
        }
        setSaving(false);
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword) {
            setDeleteError('Please enter your password.');
            return;
        }
        setDeleting(true);
        setDeleteError('');
        try {
            await api.delete('account/delete/', { data: { password: deletePassword } });
            logoutUser();
        } catch (err) {
            setDeleteError(err.response?.data?.error || 'Failed to delete account.');
            setDeleting(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        setPwMessage({ type: '', text: '' });
        if (pwNew !== pwConfirm) {
            setPwMessage({ type: 'error', text: 'New passwords do not match.' });
            return;
        }
        if (pwNew.length < 8) {
            setPwMessage({ type: 'error', text: 'New password must be at least 8 characters.' });
            return;
        }
        setPwSaving(true);
        try {
            const res = await api.post('profile/change-password/', {
                current_password: pwCurrent,
                new_password: pwNew,
            });
            // the backend handles setting the new auth cookies
            setPwMessage({ type: 'success', text: 'Password changed successfully.' });
            setPwCurrent(''); setPwNew(''); setPwConfirm('');
        } catch (err) {
            setPwMessage({ type: 'error', text: err.response?.data?.error || 'Failed to change password.' });
        }
        setPwSaving(false);
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ width: "100%" }}
        >
            <motion.div initial={{ y: -15, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <h2>Profile</h2>
                <p className="muted" style={{ fontSize: '0.9rem', marginBottom: '24px' }}>Manage your account settings</p>
            </motion.div>

            <div className="form-row">
                {/* form to change profile info */}
                <motion.div
                    className="panel"
                    style={{ padding: '36px' }}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.1 }}
                >
                    <form onSubmit={handleUpdate}>
                        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                            <motion.div
                                style={{
                                    width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)',
                                    margin: '0 auto 16px', overflow: 'hidden', position: 'relative',
                                    border: '2px solid var(--glass-highlight)'
                                }}
                                whileHover={{ scale: 1.05 }}
                            >
                                {profile.profile && profile.profile.avatar_url ? (
                                    <img
                                        src={profile.profile.avatar_url}
                                        alt="Avatar"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        key={Date.now()}
                                    />
                                ) : (
                                    <div style={{ fontSize: '2.5rem', lineHeight: '100px', textAlign: 'center' }}>👤</div>
                                )}
                            </motion.div>

                            <motion.label
                                className="btn-secondary"
                                style={{ padding: '6px 14px', fontSize: '0.78rem', cursor: 'pointer', display: 'inline-block', borderRadius: '20px' }}
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                Change Photo
                                <input type="file" name="avatar" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.form.requestSubmit()} />
                            </motion.label>
                        </div>

                        {message.text && (
                            <div className={message.type === 'success' ? '' : 'error-text'} style={message.type === 'success' ? {
                                background: 'rgba(52, 211, 153, 0.08)', color: 'var(--success)', padding: '12px 16px',
                                borderRadius: 'var(--radius-sm)', marginBottom: '16px', border: '1px solid rgba(52, 211, 153, 0.15)', fontSize: '0.875rem'
                            } : undefined}>
                                {message.text}
                            </div>
                        )}

                        <div className="form-group">
                            <label>Username</label>
                            <input type="text" value={profile.username} readOnly style={{ opacity: 0.5, cursor: 'not-allowed' }} />
                        </div>
                        <div className="form-group">
                            <label>Email</label>
                            <motion.input
                                whileFocus={{ borderColor: "var(--primary)" }}
                                type="email"
                                name="email"
                                defaultValue={profile.email}
                                key={profile.email}
                                required
                            />
                        </div>

                        <motion.button
                            type="submit"
                            className="primary"
                            style={{ width: '100%', marginTop: '8px' }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={saving}
                        >
                            {saving ? 'Saving...' : 'Save Changes'}
                        </motion.button>
                    </form>
                </motion.div>

                {/* section to change password */}
                <motion.div
                    className="panel"
                    style={{ padding: '36px' }}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.15 }}
                >
                    <h4 style={{ marginBottom: '16px' }}>Change Password</h4>

                    {pwMessage.text && (
                        <div className={pwMessage.type === 'success' ? '' : 'error-text'} style={pwMessage.type === 'success' ? {
                            background: 'rgba(52, 211, 153, 0.08)', color: 'var(--success)', padding: '12px 16px',
                            borderRadius: 'var(--radius-sm)', marginBottom: '16px', border: '1px solid rgba(52, 211, 153, 0.15)', fontSize: '0.875rem'
                        } : undefined}>
                            {pwMessage.text}
                        </div>
                    )}

                    <form onSubmit={handlePasswordChange}>
                        <div className="form-group">
                            <label>Current Password</label>
                            <input type="password" value={pwCurrent} onChange={(e) => setPwCurrent(e.target.value)} placeholder="Enter current password" required autoComplete="current-password" />
                        </div>
                        <div className="form-group">
                            <label>New Password</label>
                            <input type="password" value={pwNew} onChange={(e) => setPwNew(e.target.value)} placeholder="Minimum 8 characters" required autoComplete="new-password" />
                        </div>
                        <div className="form-group">
                            <label>Confirm New Password</label>
                            <input type="password" value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} placeholder="Repeat new password" required autoComplete="new-password" />
                        </div>
                        <motion.button
                            type="submit"
                            className="primary"
                            style={{ width: '100%', marginTop: '8px' }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={pwSaving}
                        >
                            {pwSaving ? 'Changing...' : 'Change Password'}
                        </motion.button>
                    </form>
                </motion.div>

                {/* scary delete account stuff */}
                <motion.div
                    className="panel"
                    style={{ padding: '36px', borderColor: 'rgba(248, 113, 113, 0.15)', height: 'fit-content' }}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                >
                    <h4 style={{ color: 'var(--danger)', marginBottom: '12px' }}>Danger Zone</h4>
                    <p className="muted" style={{ marginBottom: '20px', fontSize: '0.85rem', lineHeight: 1.6 }}>
                        Permanently delete your account and all events, photos, and data associated with it. This action cannot be undone.
                    </p>

                    <motion.button
                        onClick={() => { setShowDeleteModal(true); setDeletePassword(''); setDeleteError(''); }}
                        style={{
                            width: '100%', padding: '12px', background: 'rgba(248, 113, 113, 0.08)',
                            color: 'var(--danger)', border: '1px solid rgba(248, 113, 113, 0.2)',
                            borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontWeight: '600',
                            fontFamily: 'var(--font)', fontSize: '0.875rem'
                        }}
                        whileHover={{ scale: 1.02, backgroundColor: 'rgba(248, 113, 113, 0.12)' }}
                        whileTap={{ scale: 0.98 }}
                    >
                        Delete Account
                    </motion.button>
                </motion.div>
            </div>

            {/* popup to confirm deletion */}
            <AnimatePresence>
                {showDeleteModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                            background: 'rgba(0,0,0,0.8)', zIndex: 100000,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            backdropFilter: 'blur(8px)', padding: '24px'
                        }}
                        onClick={() => !deleting && setShowDeleteModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                            className="panel"
                            style={{ padding: '36px', maxWidth: '420px', width: '100%' }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                                <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>⚠️</div>
                                <h3 style={{ margin: '0 0 8px' }}>Confirm Account Deletion</h3>
                                <p className="muted" style={{ fontSize: '0.85rem', lineHeight: 1.6 }}>
                                    Enter your password to permanently delete your account. This cannot be undone.
                                </p>
                            </div>

                            {deleteError && <div className="error-text" style={{ marginBottom: '16px' }}>{deleteError}</div>}

                            <div className="form-group">
                                <label>Your Password</label>
                                <input
                                    type="password"
                                    value={deletePassword}
                                    onChange={(e) => setDeletePassword(e.target.value)}
                                    placeholder="Enter your current password"
                                    autoFocus
                                    autoComplete="current-password"
                                    onKeyDown={(e) => e.key === 'Enter' && handleDeleteAccount()}
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                                <motion.button
                                    onClick={() => setShowDeleteModal(false)}
                                    className="btn-secondary"
                                    style={{ flex: 1, padding: '12px' }}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    disabled={deleting}
                                >
                                    Cancel
                                </motion.button>
                                <motion.button
                                    onClick={handleDeleteAccount}
                                    style={{
                                        flex: 1, padding: '12px', background: 'var(--danger)',
                                        color: 'white', border: 'none', borderRadius: 'var(--radius-sm)',
                                        cursor: 'pointer', fontWeight: '700', fontFamily: 'var(--font)', fontSize: '0.875rem'
                                    }}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    disabled={deleting}
                                >
                                    {deleting ? 'Deleting...' : 'Delete Forever'}
                                </motion.button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};
export default Profile;