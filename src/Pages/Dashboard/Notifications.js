import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdEventNote, MdOutlineWork, MdOutlineTask, MdDescription, MdOutlinePerson, MdNotificationsNone } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import EmptyState from "../../Components/Common/EmptyState";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import { useSocket } from "../../context/SocketContext";
import "./Notifications.css";

const getModuleIcon = (module) => {
  const key = String(module || "").toUpperCase();
  if (key === "LEAVE" || key === "ATTENDANCE") return <MdEventNote aria-hidden="true" />;
  if (key === "TASKS" || key === "PROJECTS") return <MdOutlineTask aria-hidden="true" />;
  if (key === "DOCUMENTS" || key === "ONBOARDING") return <MdDescription aria-hidden="true" />;
  if (key === "ACCOUNT") return <MdOutlinePerson aria-hidden="true" />;
  if (key === "RESIGNATION" || key === "OFFBOARDING") return <MdOutlineWork aria-hidden="true" />;
  return <MdNotificationsNone aria-hidden="true" />;
};

const formatTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
};

export default function Notifications() {
  const navigate = useNavigate();
  const {
    loadNotificationPage,
    markNotificationRead,
    markAllNotificationsRead,
  } = useSocket();
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await loadNotificationPage({
        page,
        limit: 20,
        unread: filter === "unread",
      });
      setRows(Array.isArray(result?.data) ? result.data : []);
      setTotalPages(Math.max(1, result?.totalPages || 1));
    } catch (loadError) {
      setError(loadError.message || "Failed to fetch notifications.");
    } finally {
      setLoading(false);
    }
  }, [filter, loadNotificationPage, page]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  const handleOpen = async (notification) => {
    if (!notification.isRead && notification._id) {
      try {
        await markNotificationRead(notification._id, true);
        setRows((current) => current.map((item) =>
          item._id === notification._id
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item
        ));
      } catch (markError) {
        setError(markError.message || "Failed to mark notification as read.");
      }
    }
    const target = typeof notification.link === "string" &&
      notification.link.startsWith("/") &&
      !notification.link.startsWith("//")
      ? notification.link
      : "/notifications";
    navigate(target);
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setRows((current) => current.map((item) => ({
        ...item,
        isRead: true,
        readAt: item.readAt || new Date().toISOString(),
      })));
    } catch (markError) {
      setError(markError.message || "Failed to mark notifications as read.");
    }
  };

  return (
    <PageShell className="notifications-page">
      <PageHeader
        title="Notifications"
        subtitle="Your recent HRMS updates."
        actions={<Button variant="outline" onClick={handleMarkAll}>Mark all as read</Button>}
      />
      {error && <FeedbackAlert variant="danger" message={error} onClose={() => setError("")} />}
      <div className="notifications-toolbar" role="tablist" aria-label="Notification filter">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          className={filter === "all" ? "is-active" : ""}
          onClick={() => { setPage(1); setFilter("all"); }}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "unread"}
          className={filter === "unread" ? "is-active" : ""}
          onClick={() => { setPage(1); setFilter("unread"); }}
        >
          Unread
        </button>
      </div>
      {loading ? (
        <LoadingSpinner variant="table" />
      ) : rows.length === 0 ? (
        <EmptyState message={filter === "unread" ? "No unread notifications." : "No notifications yet."} variant="table" />
      ) : (
        <div className="notifications-page-list">
          {rows.map((notification) => (
            <button
              type="button"
              key={notification._id}
              className={`notifications-page-item ${notification.isRead ? "" : "is-unread"}`}
              onClick={() => handleOpen(notification)}
            >
              <span className="notifications-page-icon">{getModuleIcon(notification.module)}</span>
              <span className="notifications-page-content">
                <span className="notifications-page-title">{notification.title || "Notification"}</span>
                <span className="notifications-page-message">{notification.message}</span>
                <time className="notifications-page-time" dateTime={notification.createdAt}>
                  {formatTime(notification.createdAt)}
                </time>
              </span>
              {!notification.isRead && <span className="notifications-page-unread" aria-label="Unread" />}
            </button>
          ))}
        </div>
      )}
      <div className="notifications-pagination">
        <Button variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
          Previous
        </Button>
        <span>Page {page} of {totalPages}</span>
        <Button variant="outline" disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)}>
          Next
        </Button>
      </div>
    </PageShell>
  );
}
