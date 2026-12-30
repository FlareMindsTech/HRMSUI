import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MdCampaign, MdPushPin } from "react-icons/md";
import Button from "../Common/Button";
import { fetchAnnouncementFeedApi } from "../../Api/Announcements/announcements";
import { CATEGORY_META, shortDate } from "./announcementMeta";
import "./Announcements.css";

/** Dashboard card with the notices for this person. Hidden when there is nothing to show. */
export default function AnnouncementsCard({ canManage = false }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState({});

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchAnnouncementFeedApi()
        .then((rows) => alive && setItems(rows))
        .catch(() => alive && setItems([]));
    load();
    const onNotice = () => load();
    window.addEventListener("teamhub:announcements-changed", onNotice);
    return () => {
      alive = false;
      window.removeEventListener("teamhub:announcements-changed", onNotice);
    };
  }, []);

  if (items === null) return null;
  if (items.length === 0 && !canManage) return null;

  return (
    <section className="ann-card mb-4" aria-label="Announcements">
      <div className="ann-card-head">
        <h2 className="ann-card-title">
          <MdCampaign aria-hidden="true" /> Announcements
        </h2>
        {canManage && (
          <Button size="sm" variant="secondary" onClick={() => navigate("/announcements")}>
            {items.length ? "Manage" : "Post an announcement"}
          </Button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="ann-empty">No announcements right now. Post one to tell everyone about a holiday, a policy or an event.</p>
      ) : (
        <ul className="ann-list">
          {items.slice(0, 5).map((a) => {
            const meta = CATEGORY_META[a.category] || CATEGORY_META.GENERAL;
            const Icon = meta.icon;
            const long = a.body.length > 220;
            const expanded = open[a._id];
            return (
              <li key={a._id} className={`ann-item ann-tone-${meta.tone}`}>
                <span className="ann-icon" aria-hidden="true">
                  <Icon />
                </span>
                <div className="ann-body">
                  <div className="ann-item-head">
                    <span className="ann-item-title">{a.title}</span>
                    {a.pinned && (
                      <span className="ann-pin" title="Pinned">
                        <MdPushPin aria-label="Pinned" />
                      </span>
                    )}
                    <span className="ann-chip">{meta.label}</span>
                  </div>
                  <p className="ann-text">{long && !expanded ? `${a.body.slice(0, 220)}...` : a.body}</p>
                  {long && (
                    <button type="button" className="ann-more" onClick={() => setOpen({ ...open, [a._id]: !expanded })}>
                      {expanded ? "Show less" : "Read more"}
                    </button>
                  )}
                  <div className="ann-meta">
                    {[a.createdByName, shortDate(a.createdAt), a.branchNames?.length ? a.branchNames.join(", ") : "All branches"]
                      .filter(Boolean)
                      .join("  ·  ")}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
