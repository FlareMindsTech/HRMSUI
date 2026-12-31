import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { MdRequestQuote } from "react-icons/md";
import AppModal from "../Common/AppModal";
import Button from "../Common/Button";
import { selectAuthUser } from "../../redux/slices/authSlice";
import { getPlatformPlanRequests } from "../../services/platformService";

const SEEN_KEY = "fmhrms:plan-requests-seen";
const POLL_MS = 60 * 1000;

const readSeen = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  } catch {
    return new Set();
  }
};

// For platform staff: pops up when a company sends a new plan request.
export default function PlatformRequestAlert() {
  const navigate = useNavigate();
  const user = useSelector(selectAuthUser);
  const isPlatformStaff = user?.isPlatformAdmin === true || user?.scope === "PLATFORM";
  const [fresh, setFresh] = useState([]);

  const check = useCallback(async () => {
    try {
      const res = await getPlatformPlanRequests({ status: "PENDING" });
      const list = Array.isArray(res?.data) ? res.data : [];
      const seen = readSeen();
      setFresh(list.filter((r) => !seen.has(String(r._id))));
    } catch {
      /* ignore: the page itself shows load errors */
    }
  }, []);

  useEffect(() => {
    if (!isPlatformStaff) return undefined;
    check();
    const timer = setInterval(check, POLL_MS);
    const onChanged = () => check();
    window.addEventListener("fmhrms:plan-requests-changed", onChanged);
    return () => {
      clearInterval(timer);
      window.removeEventListener("fmhrms:plan-requests-changed", onChanged);
    };
  }, [isPlatformStaff, check]);

  if (!isPlatformStaff || fresh.length === 0) return null;

  const markSeen = () => {
    const seen = readSeen();
    fresh.forEach((r) => seen.add(String(r._id)));
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-500)));
    setFresh([]);
  };
  const open = () => {
    markSeen();
    navigate("/platform/plan-requests");
  };

  return (
    <AppModal
      show
      onClose={markSeen}
      title={fresh.length === 1 ? "New plan request" : `${fresh.length} new plan requests`}
      icon={<MdRequestQuote />}
      footer={
        <div className="d-flex justify-content-end gap-2 w-100">
          <Button variant="secondary" size="sm" onClick={markSeen}>Later</Button>
          <Button variant="primary" size="sm" onClick={open}>Open requests</Button>
        </div>
      }
    >
      <ul className="list-unstyled mb-0">
        {fresh.slice(0, 5).map((r) => (
          <li key={r._id} className="py-2 border-bottom">
            <strong>{r.organizationName || "A company"}</strong> wants <strong>{r.requestedPlanName || r.requestedPlanCode}</strong>
            <div className="small text-muted">
              {[r.requestedByName, r.requestedByEmail, r.requestedByPhone].filter(Boolean).join(" · ")}
            </div>
            {r.note && <div className="small mt-1">"{r.note}"</div>}
          </li>
        ))}
      </ul>
      {fresh.length > 5 && <div className="small text-muted mt-2">And {fresh.length - 5} more.</div>}
    </AppModal>
  );
}
