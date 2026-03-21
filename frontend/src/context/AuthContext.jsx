import { createContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export default AuthContext;

export const AuthProvider = ({ children }) => {
    let [user, setUser] = useState(null);
    let [loading, setLoading] = useState(true);

    // check if we're logged in when page loads. cookies handle the auth part automatically.
    useEffect(() => {
        // don't try to refresh token right away. if cookie is bad, just act like we're logged out.
        api.get('profile/', { _skipAuthRefresh: true })
            .then(res => {
                setUser(res.data);
            })
            .catch(() => {
                setUser(null);
            })
            .finally(() => setLoading(false));
    }, []);

    let loginUser = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('auth/login/', {
                username: e.target.username.value,
                password: e.target.password.value
            });

            if (response.status === 200) {
                // get user info after logging in
                const profileRes = await api.get('profile/');
                setUser(profileRes.data);
                return true;
            }
        } catch (error) {
            console.error(error);
            return false;
        }
    };

    let logoutUser = async () => {
        try {
            await api.post('auth/logout/');
        } catch {
            // ignore if logout fails
        }
        setUser(null);
    };

    let updateGlobalUser = (newData) => {
        setUser(prev => ({ ...prev, ...newData }));
    };

    // reload user info (like when they change profile pic)
    let refreshUser = async () => {
        try {
            const res = await api.get('profile/');
            setUser(res.data);
        } catch {
            setUser(null);
        }
    };

    let contextData = {
        user: user,
        loginUser: loginUser,
        logoutUser: logoutUser,
        updateGlobalUser: updateGlobalUser,
        refreshUser: refreshUser,
    };

    return (
        <AuthContext.Provider value={contextData}>
            {loading ? null : children}
        </AuthContext.Provider>
    );
};