import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { resolveMediaUrl } from "../config/brand";

/**
 * Builds an HR letter PDF (offer, appointment, experience, relieving) from a
 * letter the backend issued. Text based, A4, company letterhead at the top.
 * The built-in PDF fonts have no rupee sign, so amounts use "Rs.".
 */

// The built-in PDF fonts cover Latin only. Text in other scripts (for example a
// Tamil address from the map lookup) is dropped instead of printing as junk.
export const pdfSafe = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, "")
    .replace(/\s+,/g, ",")
    .replace(/,(\s*,)+/g, ",")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

const money = (value) => `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const letterDateText = (key) => {
  const [y, m, d] = String(key || "").split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : "";
};

/** Loads the logo as a data URL; resolves null when it can't be read (no logo is fine). */
export const loadLogo = async (logo) => {
  const url = resolveMediaUrl(logo);
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!/^image\/(png|jpe?g|webp)$/i.test(blob.type)) return null;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    // Convert to PNG through a canvas so jsPDF accepts every format, and read the size.
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img, 0, 0);
        resolve({ data: canvas.toDataURL("image/png"), width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  } catch {
    return null;
  }
};

export const buildHrLetterPdf = ({ letter: rawLetter, organization: rawOrg = {}, logo = null }) => {
  const organization = Object.fromEntries(Object.entries(rawOrg || {}).map(([k, v]) => [k, typeof v === "string" ? pdfSafe(v) : v]));
  const letter = {
    ...rawLetter,
    title: pdfSafe(rawLetter.title),
    salutation: pdfSafe(rawLetter.salutation),
    paragraphs: (rawLetter.paragraphs || []).map(pdfSafe).filter(Boolean),
    signatoryName: pdfSafe(rawLetter.signatoryName),
    signatoryDesignation: pdfSafe(rawLetter.signatoryDesignation),
    employee: Object.fromEntries(Object.entries(rawLetter.employee || {}).map(([k, v]) => [k, pdfSafe(v)])),
    salaryRows: (rawLetter.salaryRows || []).map((r) => ({ ...r, label: pdfSafe(r.label) })),
  };
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 56;
  const width = pageWidth - margin * 2;
  const ink = [15, 23, 42];
  const muted = [100, 116, 139];
  let y = 44;

  // Letterhead: logo on the left, company name and contact on the right.
  let textRight = pageWidth - margin;
  if (logo?.data) {
    const h = 44;
    const w = Math.min(140, (logo.width / logo.height) * h || h);
    doc.addImage(logo.data, "PNG", margin, y, w, h);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...ink);
  doc.text(organization.name || "", textRight, y + 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  const contact = [organization.address, [organization.phone, organization.email, organization.website].filter(Boolean).join("  |  ")]
    .filter(Boolean);
  let cy = y + 28;
  contact.forEach((line) => {
    doc.splitTextToSize(line, 300).forEach((part) => {
      doc.text(part, textRight, cy, { align: "right" });
      cy += 11;
    });
  });
  y = Math.max(y + 54, cy + 4);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 24;

  // Reference and date
  doc.setFontSize(9.5);
  doc.setTextColor(...ink);
  doc.text(`Ref: ${letter.letterNumber}`, margin, y);
  doc.text(`Date: ${letterDateText(letter.letterDate)}`, pageWidth - margin, y, { align: "right" });
  y += 28;

  // Addressee (not on a "to whom it may concern" certificate)
  const emp = letter.employee || {};
  if (letter.type !== "EXPERIENCE") {
    doc.setFont("helvetica", "bold");
    doc.text(emp.name || "", margin, y);
    doc.setFont("helvetica", "normal");
    y += 13;
    [emp.employeeCode ? `Employee Code: ${emp.employeeCode}` : "", emp.designation].filter(Boolean).forEach((line) => {
      doc.text(line, margin, y);
      y += 13;
    });
    y += 10;
  }

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(String(letter.title || "").toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 26;

  const ensureSpace = (needed) => {
    if (y + needed > pageHeight - 60) {
      doc.addPage();
      y = 60;
    }
  };

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  const lineHeight = 15;
  if (letter.salutation) {
    doc.text(letter.salutation, margin, y);
    y += lineHeight + 6;
  }
  (letter.paragraphs || []).forEach((para) => {
    const lines = doc.splitTextToSize(para, width);
    ensureSpace(lines.length * lineHeight);
    lines.forEach((line) => {
      doc.text(line, margin, y);
      y += lineHeight;
    });
    y += 8;
  });

  // Sign-off
  ensureSpace(90);
  y += 6;
  doc.text(`For ${organization.name || ""}`, margin, y);
  y += 46;
  doc.setFont("helvetica", "bold");
  doc.text(letter.signatoryName || "", margin, y);
  doc.setFont("helvetica", "normal");
  if (letter.signatoryDesignation) {
    y += 13;
    doc.text(letter.signatoryDesignation, margin, y);
  }
  y += 24;

  // Acceptance block for offer and appointment letters
  if (letter.type === "OFFER" || letter.type === "APPOINTMENT") {
    ensureSpace(60);
    doc.setFontSize(9.5);
    doc.setTextColor(...muted);
    doc.text("I have read and accept the terms of this letter.", margin, y);
    y += 30;
    doc.text("Signature: ____________________", margin, y);
    doc.text("Date: ______________", pageWidth - margin, y, { align: "right" });
    doc.setTextColor(...ink);
    y += 20;
  }

  // Salary annexure
  if (letter.salaryRows?.length) {
    doc.addPage();
    y = 60;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Annexure A: Salary Break-up", margin, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text(`${emp.name || ""}${emp.designation ? `, ${emp.designation}` : ""}`, margin, y + 15);
    doc.setTextColor(...ink);
    autoTable(doc, {
      startY: y + 26,
      head: [["Component", "Monthly", "Annual"]],
      body: letter.salaryRows.map((r) => [r.label, r.monthly ? money(r.monthly) : "-", money(r.annual)]),
      theme: "grid",
      styles: { fontSize: 9.5, cellPadding: 6, lineColor: [226, 232, 240], textColor: ink },
      headStyles: { fillColor: [241, 245, 249], textColor: ink, fontStyle: "bold" },
      didParseCell: (cell) => {
        if (cell.column.index > 0) cell.cell.styles.halign = "right";
        const row = letter.salaryRows[cell.row.index];
        if (cell.section === "body" && row?.bold) {
          cell.cell.styles.fontStyle = "bold";
          cell.cell.styles.fillColor = [248, 250, 252];
        }
      },
      margin: { left: margin, right: margin },
    });
    y = doc.lastAutoTable.finalY + 14;
    doc.setFontSize(8.5);
    doc.setTextColor(...muted);
    doc.text("Statutory deductions (PF, ESI, professional tax, TDS) are made from the monthly salary as per law.", margin, y);
  }

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(`${letter.letterNumber}  |  Page ${i} of ${pages}`, pageWidth / 2, pageHeight - 28, { align: "center" });
  }
  return doc;
};

export const hrLetterFileName = (letter) => {
  const who = letter?.employee?.employeeCode || letter?.employee?.name || "employee";
  const kind = String(letter?.title || "letter").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `${kind}-${String(who).replace(/[^A-Za-z0-9_-]+/g, "-")}.pdf`;
};

export const downloadHrLetterPdf = async ({ letter, organization }) => {
  const logo = await loadLogo(organization?.logo);
  const doc = buildHrLetterPdf({ letter, organization, logo });
  doc.save(hrLetterFileName(letter));
};
