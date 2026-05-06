import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// In-memory cache so interceptors can read tokens synchronously
let _access = null;
let _refresh = null;

export const loadTokens = async () => {
  const [a, r] = await Promise.all([
    AsyncStorage.getItem('accessToken'),
    AsyncStorage.getItem('refreshToken'),
  ]);
  _access = a;
  _refresh = r;
};

export const saveTokens = async (access, refresh) => {
  _access = access;
  if (refresh) _refresh = refresh;
  await AsyncStorage.setItem('accessToken', access);
  if (refresh) await AsyncStorage.setItem('refreshToken', refresh);
};

export const clearTokens = async () => {
  _access = null;
  _refresh = null;
  await Promise.all([
    AsyncStorage.removeItem('accessToken'),
    AsyncStorage.removeItem('refreshToken'),
  ]);
};

const client = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((config) => {
  if (_access) config.headers.Authorization = `Bearer ${_access}`;
  return config;
});

let refreshing = false;
let queue = [];

const processQueue = (error, token = null) => {
  queue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  queue = [];
};

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }
    if (refreshing) {
      return new Promise((resolve, reject) => {
        queue.push({ resolve, reject });
      }).then((token) => {
        original.headers.Authorization = `Bearer ${token}`;
        return client(original);
      });
    }
    original._retry = true;
    refreshing = true;
    try {
      if (!_refresh) throw new Error('No refresh token');
      const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken: _refresh });
      const newAccess = data.data.accessToken;
      await saveTokens(newAccess, data.data.refreshToken || _refresh);
      processQueue(null, newAccess);
      original.headers.Authorization = `Bearer ${newAccess}`;
      return client(original);
    } catch (err) {
      processQueue(err, null);
      await clearTokens();
      router.replace('/login');
      return Promise.reject(err);
    } finally {
      refreshing = false;
    }
  }
);

export const authApi = {
  login: (email, password) => client.post('/auth/login', { email, password }),
  register: (payload) => client.post('/auth/register', payload),
  logout: () => client.post('/auth/logout'),
  forgotPassword: (email) => client.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => client.post('/auth/reset-password', { token, password }),
  me: () => client.get('/users/me'),
};

export const userApi = {
  updateProfile: (data) => client.put('/users/me', data),
  changePassword: (currentPassword, newPassword) =>
    client.put('/users/me/password', { currentPassword, newPassword }),
};

export default client;
