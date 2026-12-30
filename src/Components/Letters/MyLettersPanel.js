import React, { useEffect, useState } from "react";
import { FaFileDownload } from "react-icons/fa";
import Button from "../Common/Button";
import LoadingSpinner from "../Common/LoadingSpinner";
import { toast } from "../Common/StateToast";
import { fetchMyLettersApi } from "../../Api/Letters/hrLetters";
import { letterDateText } from "../../utils/hrLetterPdf";
import { downloadIssuedLetter } from "./HrLettersModal";
import "./HrLetters.css";

/** The signed-in employee's own HR letters (offer, appointment, experience, relieving). */
export default function MyLettersPanel() {
  const [letters, setLetters] = useState(null);
  const [downloadingId, setDownloadingId] = useState("");

  useEffect(() => {
    let alive = true;
    fetchMyLettersApi()
      .then((rows) => alive && setLetters(rows || []))
      .catch((err) => {
        if (alive) setLetters([]);
        toast.error(err.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleDownload = async (id) => {
    setDownloadingId(id);
    try {
      await downloadIssuedLetter(id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDownloadingId("");
    }
  };

  return (
    <div>
      <h5 className="fw-bold text-dark mb-1">My letters</h5>
      <p className="text-muted small mb-4">Letters HR has issued to you. Download them any time.</p>
      {letters === null ? (
        <LoadingSpinner message="Loading your letters..." />
      ) : letters.length === 0 ? (
        <p className="text-muted small">No letters yet. Your offer, appointment and other letters will appear here when HR issues them.</p>
      ) : (
        <div className="hrl-my-list">
          {letters.map((l) => (
            <div className="hrl-my-row" key={l._id}>
              <div>
                <div className="fw-semibold">{l.title}</div>
                <div className="text-muted small">
                  {l.letterNumber} | {letterDateText(l.letterDate)}
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                icon={FaFileDownload}
                disabled={downloadingId === l._id}
                onClick={() => handleDownload(l._id)}
              >
                {downloadingId === l._id ? "Preparing..." : "Download PDF"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
