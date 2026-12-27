import { io, type Socket } from 'socket.io-client';
import type { AckResult } from '../../../shared/types';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}

export function emitWithAck<T = undefined>(event: string, payload?: unknown): Promise<AckResult<T>> {
  const socket = getSocket();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve({ ok: false, error: 'Kết nối quá thời gian (timeout).' });
    }, 10000);

    const cb = (res: AckResult<T>) => {
      clearTimeout(timer);
      resolve(res);
    };

    if (payload === undefined) {
      socket.emit(event, cb);
    } else {
      socket.emit(event, payload, cb);
    }
  });
}
