import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Builds a payslip PDF from the payslip API data and downloads it.
 * Text based (small file, searchable, fine for banks and visa offices).
 * The built-in PDF fonts have no rupee sign, so amounts use "Rs.".
 */

const money = (value) =>
  `Rs. ${(Number(value) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`);
const threeDigits = (n) => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? twoDigits(rest) : ""].filter(Boolean).join(" ");
};

/** 123456 -> "One Lakh Twenty Three Thousand Four Hundred Fifty Six" (Indian system). */
export const amountInWords = (value) => {
  let n = Math.floor(Math.abs(Number(value) || 0));
  if (n === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${crore > 99 ? amountInWords(crore) : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(" ");
};

const monthName = (key) => {
  const [y, m] = String(key || "").split("-").map(Number);
  if (!y || !m) return key || "";
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

const dateText = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const buildPayslipPdf = ({ data, organizationName = "" }) => {
  const { employee = {}, payslip = {} } = data || {};
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  const ink = [15, 23, 42];
  const muted = [100, 116, 139];
  let y = margin;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...ink);
  doc.text(organizationName || "Payslip", margin, y + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...muted);
  doc.text(`Payslip for ${monthName(payslip.month)}`, margin, y + 26);
  if (payslip.status !== "PUBLISHED") {
    doc.setTextColor(180, 83, 9);
    doc.text("Estimate - final after payroll is locked", pageWidth - margin, y + 26, { align: "right" });
  }
  y += 40;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  // Employee details (two columns)
  const meta = [
    ["Employee", employee.name || "-", "Employee ID", employee.employeeCode || "-"],
    ["Designation", employee.designation || "-", "Department", employee.department || "-"],
    ["Branch", employee.branch || "-", "Date of joining", dateText(employee.joiningDate)],
    [
      "Paid days",
      `${payslip.paidDays ?? payslip.payableDays ?? "-"} of ${payslip.daysInMonth ?? "-"}`,
      "Loss of pay",
      payslip.lopDays ? `${payslip.lopDays} day(s)` : "None",
    ],
  ];
  autoTable(doc, {
    startY: y,
    body: meta,
    theme: "plain",
    styles: { fontSize: 9.5, cellPadding: { top: 3, bottom: 3, left: 0, right: 6 }, textColor: ink },
    columnStyles: {
      0: { textColor: muted, cellWidth: 90 },
      1: { fontStyle: "bold", cellWidth: 167 },
      2: { textColor: muted, cellWidth: 90 },
      3: { fontStyle: "bold" },
    },
    margin: { left: margin, right: margin },
  });
  y = doc.lastAutoTable.finalY + 14;

  // Earnings and deductions side by side
  const earnings = payslip.earnings || [];
  const deductions = payslip.deductions || [];
  const rows = [];
  for (let i = 0; i < Math.max(earnings.length, deductions.length, 1); i += 1) {
    const e = earnings[i];
    const d = deductions[i];
    rows.push([e ? e.label : "", e ? money(e.amount) : "", d ? d.label : i === 0 ? "No deductions" : "", d ? money(d.amount) : ""]);
  }
  autoTable(doc, {
    startY: y,
    head: [["Earnings", "Amount", "Deductions", "Amount"]],
    body: rows,
    foot: [["Gross earnings", money(payslip.gross), "Total deductions", money(payslip.totalDeductions)]],
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 6, lineColor: [226, 232, 240], textColor: ink },
    headStyles: { fillColor: [241, 245, 249], textColor: ink, fontStyle: "bold" },
    footStyles: { fillColor: [248, 250, 252], textColor: ink, fontStyle: "bold" },
    columnStyles: { 1: { halign: "right" }, 3: { halign: "right" } },
    didParseCell: (cell) => {
      if (cell.column.index === 1 || cell.column.index === 3) cell.cell.styles.halign = "right";
    },
    margin: { left: margin, right: margin },
  });
  y = doc.lastAutoTable.finalY + 10;

  const adjustments = payslip.adjustments || [];
  if (adjustments.length) {
    autoTable(doc, {
      startY: y,
      head: [["Adjustments", "Amount"]],
      body: adjustments.map((a) => [`${a.label}${a.reason ? ` (${a.reason})` : ""}`, money(a.amount)]),
      theme: "grid",
      styles: { fontSize: 9.5, cellPadding: 6, lineColor: [226, 232, 240], textColor: ink },
      headStyles: { fillColor: [241, 245, 249], textColor: ink, fontStyle: "bold" },
      columnStyles: { 1: { halign: "right" } },
      didParseCell: (cell) => {
        if (cell.column.index === 1) cell.cell.styles.halign = "right";
      },
      margin: { left: margin, right: margin },
    });
    y = doc.lastAutoTable.finalY + 10;
  }

  // Net pay
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 52, 6, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...ink);
  doc.text("Net pay", margin + 14, y + 21);
  doc.setFontSize(15);
  doc.setTextColor(21, 128, 61);
  doc.text(money(payslip.netPay), pageWidth - margin - 14, y + 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text(`Rupees ${amountInWords(payslip.netPay)} only`, margin + 14, y + 40);
  y += 70;

  // Notes
  const notes = [];
  if (payslip.employerContributions?.pf > 0) notes.push(`Employer PF contribution: ${money(payslip.employerContributions.pf)}.`);
  if (payslip.lopDays > 0) notes.push(`Salary reduced for ${payslip.lopDays} loss-of-pay day(s).`);
  notes.push("This is a computer-generated payslip and does not need a signature.");
  doc.setFontSize(8.5);
  notes.forEach((line) => {
    doc.text(line, margin, y);
    y += 13;
  });

  return doc;
};

export const payslipFileName = (data) => {
  const code = data?.employee?.employeeCode || data?.employee?.name || "employee";
  return `payslip-${String(code).replace(/[^A-Za-z0-9_-]+/g, "-")}-${data?.payslip?.month || ""}.pdf`;
};

export const downloadPayslipPdf = ({ data, organizationName }) => {
  const doc = buildPayslipPdf({ data, organizationName });
  doc.save(payslipFileName(data));
};
