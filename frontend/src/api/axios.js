import axios from 'axios';

const api = axios.create({
    baseURL: '/api/',
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true,  // Send cookies with every request
});

// grab the csrf token from cookies
function getCSRFToken() {
    const name = 'csrftoken';
    const cookies = document.cookie.split(';');
    for (let cookie of cookies) {
        cookie = cookie.trim();
        if (cookie.startsWith(name + '=')) {
            return cookie.substring(name.length + 1);
        }
    }
    return '';
}

// add csrf token to requests that change things
api.interceptors.request.use((config) => {
    const method = (config.method || '').toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
        config.headers['X-CSRFToken'] = getCSRFToken();
    }
    return config;
});

// if the token expires, try to get a new one automatically
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, success = false) => {
    failedQueue.forEach(({ resolve, reject }) => {
        if (error) reject(error);
        else resolve();
    });
    failedQueue = [];
};

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // only try to refresh if we got a 401 and aren't already trying
        if (error.response?.status === 401 && !originalRequest._retry) {
            // don't try to refresh if the refresh itself failed
            if (originalRequest.url === 'auth/refresh/') {
                return Promise.reject(error);
            }

            // skip refresh if the request asked not to
            if (originalRequest._skipAuthRefresh) {
                return Promise.reject(error);
            }

            if (isRefreshing) {
                // wait in line until the new token comes back
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(() => {
                    return api(originalRequest);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                await api.post('auth/refresh/');
                processQueue(null, true);
                return api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError, false);
                // let react handle the redirect
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

export default api;