import React from "react";
import PageShell from "../../Components/Common/PageShell";
import ReportingHierarchySection from "../../Components/Organisation/ReportingHierarchySection";
import "./Organisation.css";

/** Standalone People → Reporting Hierarchy workspace (without the Organization hero wrapper). */
export default function PeopleHierarchyPage() {
  return (
    <PageShell className="org-dashboard-container bg-white">
      <ReportingHierarchySection />
    </PageShell>
  );
}
