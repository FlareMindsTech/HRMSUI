import { MdCampaign, MdCelebration, MdEventAvailable, MdGavel, MdPriorityHigh } from "react-icons/md";

export const CATEGORY_META = {
  GENERAL: { label: "General", icon: MdCampaign, tone: "info" },
  HOLIDAY: { label: "Holiday", icon: MdEventAvailable, tone: "success" },
  POLICY: { label: "Policy", icon: MdGavel, tone: "neutral" },
  EVENT: { label: "Event", icon: MdCelebration, tone: "accent" },
  URGENT: { label: "Urgent", icon: MdPriorityHigh, tone: "danger" },
};

export const shortDate = (value) => {
  if (!value) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
