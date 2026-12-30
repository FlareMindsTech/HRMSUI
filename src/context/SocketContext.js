import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { API_BASE_URL, getAuthToken } from '../config/api';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead as markNotificationReadApi,
} from '../services/notificationService';
import { logout, selectAuthUser, selectIsAuthenticated } from '../redux/slices/authSlice';
import { getPopupAlertsEnabled } from '../utils/notificationPrefs';
import { toast } from '../Components/Common/StateToast';
import './SocketContext.css';

export const SocketContext = createContext(null);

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
  // The socket effect must not re-run on every navigation, so the toast's
  // "Open" button reads navigate through a ref.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const authUser = useSelector(selectAuthUser);
  const userIdRef = useRef(null);
  userIdRef.current = authUser?.id || authUser?._id || null;

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const notificationIds = useRef(new Set());
  const [suspension, setSuspension] = useState(null);
  const [tokenVersion, setTokenVersion] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const [count, latest] = await Promise.all([
        getUnreadNotificationCount(),
        getNotifications({ page: 1, limit: 10 }),
      ]);
      setUnreadCount(count);
      const items = Array.isArray(latest?.data) ? latest.data : [];
      notificationIds.current = new Set(items.map((item) => String(item._id || item.id)));
      setNotifications(items);
    } catch (error) {
      // Before the first-login password change every API answers 403 by design.
      if (/change your password/i.test(String(error?.message || ''))) return;
      console.error('[Notifications] Refresh failed:', error);
    }
  }, []);

  const markRead = useCallback(async (id, wasUnreadHint = false) => {
    const updated = await markNotificationReadApi(id);
    const knownItem = notifications.find((item) => String(item._id) === String(id));
    const wasUnread = knownItem ? knownItem.isRead !== true : wasUnreadHint;
    setNotifications((current) => current.map((item) =>
      String(item._id) === String(id) ? { ...item, isRead: true, readAt: updated?.data?.readAt || new Date().toISOString() } : item
    ));
    if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1));
    return updated;
  }, [notifications]);

  const markAllRead = useCallback(async () => {
    await markAllNotificationsReadApi();
    setNotifications((current) => current.map((item) => ({
      ...item,
      isRead: true,
      readAt: item.readAt || new Date().toISOString(),
    })));
    setUnreadCount(0);
  }, []);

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
      setNotifications([]);
      notificationIds.current.clear();
      return undefined;
    }

    const token = getAuthToken();
    if (!token) return undefined;

    const socketConfig = resolveSocketConfig();
    const client = io(socketConfig.url, {
      path: socketConfig.path,
      auth: { token },
      withCredentials: true,
      // Websocket first; if a proxy blocks the upgrade, fall back to polling
      // instead of staying offline.
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      reconnection: true,
    });

    setSocket(client);

    const handleConnect = () => {
      setConnected(true);
      refreshNotifications();
    };
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = (error) => {
      setConnected(false);
      if (AUTH_ERROR_CODES.includes(error?.data?.code)) {
        // A rejected handshake will never succeed by retrying with the same
        // token; let the HTTP auth layer own session recovery.
        client.disconnect();
      }
    };
    const handleNotification = (notification) => {
      const id = notification?._id || notification?.id;
      if (!id) {
        refreshNotifications();
        return;
      }
      if (notificationIds.current.has(String(id))) return;
      notificationIds.current.add(String(id));
      setNotifications((current) => {
        return [notification, ...current].slice(0, 10);
      });
      if (notification.isRead !== true) {
        setUnreadCount((count) => Math.min(999, count + 1));
        // Live pop-up for every new notification (resignation, leave, ...),
        // with a shortcut to the page the bell item would open.
        const link = typeof notification.link === 'string' && notification.link.startsWith('/')
          ? notification.link
          : null;
        if (!getPopupAlertsEnabled(userIdRef.current)) return;
        toast.info(notification.title || 'New notification', notification.message || '', {
          id: `notification-${id}`,
          action: link ? { label: 'Open', onClick: () => navigateRef.current(link) } : undefined,
        });
      }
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
    refreshNotifications();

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
  }, [dispatch, isAuthenticated, tokenVersion, refreshNotifications]);

  const acknowledgeSuspension = useCallback(() => {
    setSuspension(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      unreadCount,
      notifications,
      refreshNotifications,
      loadNotificationPage: getNotifications,
      markNotificationRead: markRead,
      markAllNotificationsRead: markAllRead,
      suspension,
      acknowledgeSuspension,
    }),
    [socket, connected, unreadCount, notifications, refreshNotifications, markRead, markAllRead, suspension, acknowledgeSuspension]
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

/** Same context without the provider requirement (safe for isolated renders). */
export function useOptionalSocket() {
  return useContext(SocketContext);
}
