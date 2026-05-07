import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SOCKET_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace('/api/v1', '');

let socket = null;
let connectPromise = null;

export function connectSocket() {
  if (socket) return Promise.resolve(socket);
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    const token = await AsyncStorage.getItem('accessToken');
    if (!token) {
      connectPromise = null;
      return null;
    }
    socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
    });
    return socket;
  })();

  return connectPromise;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  connectPromise = null;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
