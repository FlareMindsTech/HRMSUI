import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Form, Modal, Table } from "react-bootstrap";
import { FaFileDownload, FaFileSignature, FaPlus, FaTrashAlt } from "react-icons/fa";
import Button from "../Common/Button";
import LoadingSpinner from "../Common/LoadingSpinner";
import { toast } from "../Common/StateToast";
import {
  fetchEmployeeLettersApi,
  fetchLetterApi,
  fetchLetterDraftsApi,
  issueLetterApi,
} from "../../Api/Letters/hrLetters";
import { downloadHrLetterPdf, letterDateText } from "../../utils/hrLetterPdf";
import "./HrLetters.css";

const money = (value) => `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

/** Downloads one issued letter as a PDF. */
export const downloadIssuedLetter = async (letterId) => {
  const { letter, organization } = await fetchLetterApi(letterId);
  await downloadHrLetterPdf({ letter, organization });
};

/**
 * HR letters for one employee: issued letters (download again) and a form to
 * issue a new offer, appointment, experience or relieving letter.
 */
export default function HrLettersModal({ show, onHide, userId, employeeName }) {
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState(null);
  const [issued, setIssued] = useState([]);
  const [type, setType] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [drafts, letters] = await Promise.all([fetchLetterDraftsApi(userId), fetchEmployeeLettersApi(userId)]);
      setInfo(drafts);
      setIssued(letters || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (show && userId) {
      setType("");
      setForm(null);
      load();
    }
  }, [show, userId, load]);

  const selected = useMemo(() => info?.types?.find((t) => t.type === type) || null, [info, type]);

  const pickType = (value) => {
    setType(value);
    const option = info?.types?.find((t) => t.type === value);
    if (!option?.ok) {
      setForm(null);
      return;
    }
    setForm({
      letterDate: info.today,
      title: option.draft.title,
      salutation: option.draft.salutation,
      paragraphs: [...option.draft.paragraphs],
      includeSalary: option.draft.salaryRows.length > 0,
      signatoryName: info.signatory?.name || "",
      signatoryDesignation: info.signatory?.designation || "",
    });
  };

  const setParagraph = (index, value) =>
    setForm((f) => ({ ...f, paragraphs: f.paragraphs.map((p, i) => (i === index ? value : p)) }));

  const handleIssue = async () => {
    if (!form || saving) return;
    setSaving(true);
    try {
      const { letter, organization } = await issueLetterApi(userId, {
        type,
        ...form,
        paragraphs: form.paragraphs.map((p) => p.trim()).filter(Boolean),
      });
      toast.success(`${letter.title} issued`, `Number ${letter.letterNumber}. The PDF is downloading.`);
      await downloadHrLetterPdf({ letter, organization });
      setType("");
      setForm(null);
      setIssued(await fetchEmployeeLettersApi(userId));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (letterId) => {
    setDownloadingId(letterId);
    try {
      await downloadIssuedLetter(letterId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDownloadingId("");
    }
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2 fs-5">
          <FaFileSignature /> Letters for {employeeName || "employee"}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {loading ? (
          <LoadingSpinner message="Loading letters..." />
        ) : (
          <>
            <section className="hrl-section">
              <h6 className="hrl-heading">Issued letters</h6>
              {issued.length === 0 ? (
                <p className="text-muted small mb-0">No letters issued yet.</p>
              ) : (
                <Table size="sm" className="hrl-table mb-0" responsive>
                  <thead>
                    <tr>
                      <th>Letter</th>
                      <th>Number</th>
                      <th>Date</th>
                      <th>Issued by</th>
                      <th aria-label="Download" />
                    </tr>
                  </thead>
                  <tbody>
                    {issued.map((l) => (
                      <tr key={l._id}>
                        <td className="fw-semibold">{l.title}</td>
                        <td>{l.letterNumber}</td>
                        <td>{letterDateText(l.letterDate)}</td>
                        <td>{l.issuedByName || "-"}</td>
                        <td className="text-end">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={FaFileDownload}
                            disabled={downloadingId === l._id}
                            onClick={() => handleDownload(l._id)}
                          >
                            {downloadingId === l._id ? "Preparing..." : "PDF"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </section>

            <section className="hrl-section">
              <h6 className="hrl-heading">Issue a new letter</h6>
              <div className="hrl-types">
                {(info?.types || []).map((t) => (
                  <button
                    key={t.type}
                    type="button"
                    className={`hrl-type ${type === t.type ? "active" : ""} ${t.ok ? "" : "disabled"}`}
                    onClick={() => pickType(t.type)}
                    aria-pressed={type === t.type}
                  >
                    <span className="hrl-type-label">{t.label}</span>
                    {!t.ok && <span className="hrl-type-note">{t.reason}</span>}
                  </button>
                ))}
              </div>

              {selected && !selected.ok && <p className="text-muted small mt-3 mb-0">{selected.reason}</p>}

              {form && (
                <div className="hrl-form">
                  <div className="row g-3">
                    <Form.Group className="col-md-4" controlId="hrl-date">
                      <Form.Label>Letter date</Form.Label>
                      <Form.Control
                        type="date"
                        value={form.letterDate}
                        onChange={(e) => setForm({ ...form, letterDate: e.target.value })}
                      />
                    </Form.Group>
                    <Form.Group className="col-md-4" controlId="hrl-sign-name">
                      <Form.Label>Signed by</Form.Label>
                      <Form.Control
                        value={form.signatoryName}
                        onChange={(e) => setForm({ ...form, signatoryName: e.target.value })}
                      />
                    </Form.Group>
                    <Form.Group className="col-md-4" controlId="hrl-sign-role">
                      <Form.Label>Signer's designation</Form.Label>
                      <Form.Control
                        value={form.signatoryDesignation}
                        onChange={(e) => setForm({ ...form, signatoryDesignation: e.target.value })}
                      />
                    </Form.Group>
                    <Form.Group className="col-12" controlId="hrl-salutation">
                      <Form.Label>Opening line</Form.Label>
                      <Form.Control
                        value={form.salutation}
                        onChange={(e) => setForm({ ...form, salutation: e.target.value })}
                      />
                    </Form.Group>
                  </div>

                  <div className="hrl-paragraphs">
                    <div className="hrl-paragraphs-head">
                      <Form.Label className="mb-0">Letter text</Form.Label>
                      <span className="text-muted small">Edit any paragraph. Empty paragraphs are left out.</span>
                    </div>
                    {form.paragraphs.map((p, i) => (
                      <div className="hrl-paragraph" key={i}>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          value={p}
                          aria-label={`Paragraph ${i + 1}`}
                          onChange={(e) => setParagraph(i, e.target.value)}
                        />
                        <button
                          type="button"
                          className="hrl-remove"
                          aria-label={`Remove paragraph ${i + 1}`}
                          onClick={() => setForm({ ...form, paragraphs: form.paragraphs.filter((_, j) => j !== i) })}
                        >
                          <FaTrashAlt />
                        </button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={FaPlus}
                      onClick={() => setForm({ ...form, paragraphs: [...form.paragraphs, ""] })}
                    >
                      Add paragraph
                    </Button>
                  </div>

                  {selected.draft.salaryRows.length > 0 && (
                    <div className="hrl-salary">
                      <Form.Check
                        type="switch"
                        id="hrl-include-salary"
                        label="Attach salary break-up (Annexure A)"
                        checked={form.includeSalary}
                        onChange={(e) => setForm({ ...form, includeSalary: e.target.checked })}
                      />
                      {form.includeSalary && (
                        <Table size="sm" className="hrl-table mt-2 mb-0">
                          <thead>
                            <tr>
                              <th>Component</th>
                              <th className="text-end">Monthly</th>
                              <th className="text-end">Annual</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selected.draft.salaryRows.map((r) => (
                              <tr key={r.label} className={r.bold ? "fw-semibold" : ""}>
                                <td>{r.label}</td>
                                <td className="text-end">{r.monthly ? money(r.monthly) : "-"}</td>
                                <td className="text-end">{money(r.annual)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      )}
                      <div className="text-muted small mt-1">From the current salary record. Change it in Salary revisions.</div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide} disabled={saving}>
          Close
        </Button>
        {form && (
          <Button variant="primary" icon={FaFileSignature} onClick={handleIssue} disabled={saving || !form.signatoryName.trim()}>
            {saving ? "Issuing..." : "Issue and download"}
          </Button>
        )}
      </Modal.Footer>
    </Modal>
  );
}
