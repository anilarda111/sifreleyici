import { io } from 'socket.io-client';

const SESSION_KEY = 'sifreleyici_session_v1';

export const socket = io(undefined, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 800,
});

export function saveSession(roomCode, token, name) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomCode, token, name }));
  } catch {
    // ignore storage errors
  }
}

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function emitAck(event, payload = {}) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (response) => {
      resolve(response || {});
    });
  });
}
