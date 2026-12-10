import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { API_BASE_URL, getAuthToken } from '../config/api';
import { logout, selectIsAuthenticated } from '../redux/slices/authSlice';
import './SocketContext.css';

const SocketContext = createContext(null);

const AUTH_ERROR_CODES = ['AUTH_REQUIRED', 'AUTH_INVALID', 'AUTH_FAILED'];

// Socket.IO lives on the API origin. REACT_APP_SOCKET_URL can override the
// origin, and REACT_APP_SOCKET_PATH overrides the handshake path. When the API
// is mounted under a prefix such as /hrms, keep the prefix for Socket.IO too;
// the local /api segment is stripped because sockets are served at the root.
const resolveSocketConfig = () => {
  const configuredPath = process.env.REACT_APP_SOCKET_PATH;
  const explicitUrl = process.env.REACT_APP_SOCKET_URL;
  if (explicitUrl) {
    return {
      url: explicitUrl.replace(/\/+$/, ''),
      path: configuredPath || '/socket.io',
    };
  }
  if (!API_BASE_URL) {
    return { url: window.location.origin, path: configuredPath || '/socket.io' };
  }
  try {
    const parsed = new URL(API_BASE_URL, window.location.origin);
    const basePath = parsed.pathname.replace(/\/+$/, '');
    const prefix = basePath.endsWith('/api') ? basePath.slice(0, -4) : basePath;
    const derivedPath = `${prefix}/socket.io`.replace(/\/{2,}/g, '/');
    return {
      url: parsed.origin,
      path: configuredPath || derivedPath,
    };
  } catch {
    return { url: window.location.origin, path: configuredPath || '/socket.io' };
  }
};

export function SocketProvider({ children }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [suspension, setSuspension] = useState(null);
  const [tokenVersion, setTokenVersion] = useState(0);

  // Reconnect whenever the session token is rotated in this tab or another
  // one. Logout is handled by the isAuthenticated dependency below.
  useEffect(() => {
    const handleTokenChange = (event) => {
      if (event?.type === 'storage' && event.key !== 'token') return;
      setTokenVersion((version) => version + 1);
    };
    window.addEventListener('storage', handleTokenChange);
    window.addEventListener('hrms:token-changed', handleTokenChange);
    return () => {
      window.removeEventListener('storage', handleTokenChange);
      window.removeEventListener('hrms:token-changed', handleTokenChange);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setSocket(null);
      setConnected(false);
      setUnreadCount(0);
      return undefined;
    }

    const token = getAuthToken();
    if (!token) return undefined;

    const socketConfig = resolveSocketConfig();
    const client = io(socketConfig.url, {
      path: socketConfig.path,
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    setSocket(client);

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = (error) => {
      setConnected(false);
      if (AUTH_ERROR_CODES.includes(error?.data?.code)) {
        // A rejected handshake will never succeed by retrying with the same
        // token; let the HTTP auth layer own session recovery.
        client.disconnect();
      }
    };
    const handleNotification = () => {
      setUnreadCount((count) => (count >= 999 ? 999 : count + 1));
    };
    const handleTenantStatus = (payload) => {
      const status = String(payload?.status || '').toUpperCase();
      if (status !== 'SUSPENDED') return;

      setSuspension({
        status,
        reason: payload?.reason ? String(payload.reason) : '',
        changedAt: payload?.changedAt || null,
      });

      // Clear the tenant session exactly like a logout, then let the route
      // guard move the workspace to /login while the notice stays visible.
      // The thunk clears localStorage/Redux synchronously before its
      // fire-and-forget server ping.
      dispatch(logout());
    };

    client.on('connect', handleConnect);
    client.on('disconnect', handleDisconnect);
    client.on('connect_error', handleConnectError);
    client.on('notification:new', handleNotification);
    client.on('tenant:status_changed', handleTenantStatus);

    return () => {
      client.off('connect', handleConnect);
      client.off('disconnect', handleDisconnect);
      client.off('connect_error', handleConnectError);
      client.off('notification:new', handleNotification);
      client.off('tenant:status_changed', handleTenantStatus);
      client.disconnect();
      setSocket((current) => (current === client ? null : current));
      setConnected(false);
    };
  }, [dispatch, isAuthenticated, tokenVersion]);

  const clearUnread = useCallback(() => setUnreadCount(0), []);
  const acknowledgeSuspension = useCallback(() => {
    setSuspension(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      unreadCount,
      clearUnread,
      suspension,
      acknowledgeSuspension,
    }),
    [socket, connected, unreadCount, clearUnread, suspension, acknowledgeSuspension]
  );

  return (
    <SocketContext.Provider value={value}>
      {children}
      {suspension && (
        <div
          className="workspace-suspended-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="workspace-suspended-title"
          aria-describedby="workspace-suspended-description"
        >
          <div className="workspace-suspended-card">
            <span className="workspace-suspended-icon" aria-hidden="true">
              !
            </span>
            <h2 id="workspace-suspended-title">Workspace suspended</h2>
            <p id="workspace-suspended-description">
              Your organization&rsquo;s workspace has been suspended by the platform
              administrator. You have been signed out. Please contact platform support
              to restore access.
            </p>
            {suspension.reason && (
              <p className="workspace-suspended-reason">
                Reason: {suspension.reason}
              </p>
            )}
            <button
              type="button"
              className="workspace-suspended-action"
              onClick={acknowledgeSuspension}
            >
              Go to sign in
            </button>
          </div>
        </div>
      )}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
