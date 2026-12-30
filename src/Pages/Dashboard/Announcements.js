import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Form, Modal } from "react-bootstrap";
import { MdAdd, MdArchive, MdCampaign, MdEdit, MdPushPin, MdUnarchive } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { toast } from "../../Components/Common/StateToast";
import { useBranch } from "../../context/BranchContext";
import {
  createAnnouncementApi,
  fetchManagedAnnouncementsApi,
  setAnnouncementStatusApi,
  updateAnnouncementApi,
} from "../../Api/Announcements/announcements";
import { CATEGORY_META, shortDate } from "../../Components/Announcements/announcementMeta";
import "../../Components/Announcements/Announcements.css";

const EMPTY = { title: "", body: "", category: "GENERAL", pinned: false, expiresOn: "", branchIds: [], notify: true };

const statusOf = (a, today) => {
  if (a.status === "ARCHIVED") return "archived";
  if (a.expiresOn && a.expiresOn < today) return "expired";
  return "active";
};
const STATUS_LABEL = { active: "Showing", expired: "Ended", archived: "Archived" };

/** Control > Announcements: post, edit and archive notices for the dashboard. */
export default function Announcements() {
  const { branches = [], primaryBranchId } = useBranch();
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState({ today: "", orgWide: false });
  const [editing, setEditing] = useState(null); // null | "new" | announcement
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchManagedAnnouncementsApi();
      setRows(res.data || []);
      setMeta(res.meta || {});
    } catch (err) {
      toast.error(err.message);
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const branchOptions = useMemo(
    () => branches.map((b) => ({ id: String(b._id || b.id), name: b.branchName || b.name || "Branch" })),
    [branches]
  );

  const openNew = () => {
    setForm({ ...EMPTY, branchIds: meta.orgWide ? [] : [String(primaryBranchId || branchOptions[0]?.id || "")].filter(Boolean) });
    setEditing("new");
  };
  const openEdit = (a) => {
    setForm({
      title: a.title,
      body: a.body,
      category: a.category,
      pinned: a.pinned,
      expiresOn: a.expiresOn || "",
      branchIds: (a.branchIds || []).map(String),
      notify: false,
    });
    setEditing(a);
  };

  const toggleBranch = (id) =>
    setForm((f) => ({ ...f, branchIds: f.branchIds.includes(id) ? f.branchIds.filter((b) => b !== id) : [...f.branchIds, id] }));

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const body = { ...form, expiresOn: form.expiresOn || null };
      if (editing === "new") {
        await createAnnouncementApi(body);
        toast.success("Announcement posted", form.notify ? "Everyone it is for got a notification." : "It is now on the dashboard.");
      } else {
        await updateAnnouncementApi(editing._id, body);
        toast.success("Announcement updated");
      }
      setEditing(null);
      window.dispatchEvent(new CustomEvent("teamhub:announcements-changed"));
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (a, status) => {
    try {
      await setAnnouncementStatusApi(a._id, status);
      toast.success(status === "ARCHIVED" ? "Announcement archived" : "Announcement restored");
      window.dispatchEvent(new CustomEvent("teamhub:announcements-changed"));
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const valid = form.title.trim().length >= 3 && form.body.trim().length >= 3 && (meta.orgWide || form.branchIds.length > 0);

  return (
    <PageShell>
      <PageHeader
        icon={<MdCampaign />}
        title="Announcements"
        subtitle="Notices shown on everyone's dashboard, like holidays, policy changes and events."
        actions={
          <Button variant="primary" icon={MdAdd} onClick={openNew}>
            New announcement
          </Button>
        }
      />

      {rows === null ? (
        <LoadingSpinner message="Loading announcements..." />
      ) : rows.length === 0 ? (
        <div className="ann-card">
          <p className="ann-empty">No announcements yet. Click New announcement to post the first one.</p>
        </div>
      ) : (
        <div className="ann-card">
          <ul className="ann-list">
            {rows.map((a) => {
              const cat = CATEGORY_META[a.category] || CATEGORY_META.GENERAL;
              const Icon = cat.icon;
              const status = statusOf(a, meta.today);
              return (
                <li key={a._id} className={`ann-item ann-tone-${cat.tone}`}>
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
                      <span className="ann-chip">{cat.label}</span>
                      <span className={`ann-status ann-status-${status}`}>{STATUS_LABEL[status]}</span>
                    </div>
                    <p className="ann-text">{a.body}</p>
                    <div className="ann-meta">
                      {[
                        a.createdByName,
                        `Posted ${shortDate(a.createdAt)}`,
                        a.expiresOn ? `Shown until ${shortDate(a.expiresOn)}` : "No end date",
                        a.branchNames?.length ? a.branchNames.join(", ") : "All branches",
                      ]
                        .filter(Boolean)
                        .join("  ·  ")}
                    </div>
                  </div>
                  <div className="ann-manage-actions">
                    <Button size="sm" variant="secondary" icon={MdEdit} onClick={() => openEdit(a)}>
                      Edit
                    </Button>
                    {a.status === "ARCHIVED" ? (
                      <Button size="sm" variant="secondary" icon={MdUnarchive} onClick={() => handleStatus(a, "ACTIVE")}>
                        Restore
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon={MdArchive} onClick={() => handleStatus(a, "ARCHIVED")}>
                        Archive
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Modal show={editing !== null} onHide={() => !saving && setEditing(null)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">{editing === "new" ? "New announcement" : "Edit announcement"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="row g-3">
            <Form.Group className="col-md-8" controlId="ann-title">
              <Form.Label>Title</Form.Label>
              <Form.Control
                value={form.title}
                maxLength={120}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="col-md-4" controlId="ann-category">
              <Form.Label>Category</Form.Label>
              <Form.Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {Object.entries(CATEGORY_META).map(([key, m]) => (
                  <option key={key} value={key}>
                    {m.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="col-12" controlId="ann-body">
              <Form.Label>Message</Form.Label>
              <Form.Control
                as="textarea"
                rows={5}
                maxLength={3000}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
              <Form.Text>{form.body.length} / 3000</Form.Text>
            </Form.Group>
            <Form.Group className="col-md-6" controlId="ann-expires">
              <Form.Label>Show until (optional)</Form.Label>
              <Form.Control
                type="date"
                min={meta.today}
                value={form.expiresOn}
                onChange={(e) => setForm({ ...form, expiresOn: e.target.value })}
              />
              <Form.Text>Leave empty to keep it until you archive it.</Form.Text>
            </Form.Group>
            <div className="col-md-6 d-flex flex-column gap-2 justify-content-center">
              <Form.Check
                type="switch"
                id="ann-pinned"
                label="Pin to the top"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              {editing === "new" && (
                <Form.Check
                  type="switch"
                  id="ann-notify"
                  label="Send a bell notification"
                  checked={form.notify}
                  onChange={(e) => setForm({ ...form, notify: e.target.checked })}
                />
              )}
            </div>
            <div className="col-12">
              <Form.Label className="d-block">Who sees it</Form.Label>
              {meta.orgWide && (
                <Form.Check
                  type="radio"
                  id="ann-all"
                  name="ann-audience"
                  label="Everyone in all branches"
                  checked={form.branchIds.length === 0}
                  onChange={() => setForm({ ...form, branchIds: [] })}
                />
              )}
              {meta.orgWide && (
                <Form.Check
                  type="radio"
                  id="ann-some"
                  name="ann-audience"
                  label="Only some branches"
                  checked={form.branchIds.length > 0}
                  onChange={() => setForm({ ...form, branchIds: branchOptions[0] ? [branchOptions[0].id] : [] })}
                />
              )}
              {(!meta.orgWide || form.branchIds.length > 0) && (
                <div className="d-flex flex-wrap gap-3 mt-2 ms-md-4">
                  {branchOptions.map((b) => (
                    <Form.Check
                      key={b.id}
                      type="checkbox"
                      id={`ann-branch-${b.id}`}
                      label={b.name}
                      checked={form.branchIds.includes(b.id)}
                      onChange={() => toggleBranch(b.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEditing(null)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving || !valid}>
            {saving ? "Saving..." : editing === "new" ? "Post" : "Save"}
          </Button>
        </Modal.Footer>
      </Modal>
    </PageShell>
  );
}
