import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

const SocketContext = createContext(null);

export function SocketProvider({ children, authToken }) {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  // Offset between the server's clock and ours, derived once from the first
  // server-stamped payload we see. Every countdown adds this to Date.now()
  // instead of trusting the client clock directly.
  const [serverTimeOffset, setServerTimeOffset] = useState(0);

  useEffect(() => {
    const s = io(SOCKET_URL, {
      auth: authToken ? { token: authToken } : undefined,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('ticket:counts', (payload) => {
      if (payload?.serverTime) {
        setServerTimeOffset(new Date(payload.serverTime).getTime() - Date.now());
      }
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [authToken]);

  return (
    <SocketContext.Provider value={{ socket, connected, serverTimeOffset }}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within a SocketProvider');
  return ctx;
}
