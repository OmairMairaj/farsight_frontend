import axios from 'axios';
import { getStoredCompany } from '@/utils/companies';

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000',
    headers: {
        'Content-Type': 'application/json'
    },
    withCredentials: true // ✅ Ensure credentials are included
});

// Endpoints where a 401 means "wrong credentials/password", not "session expired".
const NO_AUTO_LOGOUT = ['/api/user', '/api/user/change-password', '/api/verify-admin'];

const getToken = () => {
    if (typeof window === 'undefined') return null;
    try {
        return JSON.parse(window.localStorage.getItem('User'))?.token || null;
    } catch {
        return null;
    }
};

// ✅ Every request: Bearer token + selected company
api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    config.headers['X-Company'] = getStoredCompany();
    return config;
});

// ✅ 401 => session expired: clear user and go back to login
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const url = (error.config?.url || '').split('?')[0];
        if (
            error.response?.status === 401 &&
            typeof window !== 'undefined' &&
            !NO_AUTO_LOGOUT.includes(url)
        ) {
            window.localStorage.removeItem('User');
            if (window.location.pathname !== '/admin') {
                window.location.assign('/admin');
            }
        }
        return Promise.reject(error);
    }
);

export default api;
