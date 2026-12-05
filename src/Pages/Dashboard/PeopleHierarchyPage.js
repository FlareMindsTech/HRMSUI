import React from "react";
import PageShell from "../../Components/Common/PageShell";
import ReportingHierarchySection from "../../Components/Organisation/ReportingHierarchySection";
import "./Organisation.css";

/** Standalone People → Reporting Hierarchy workspace (without the Organization hero wrapper). */
export default function PeopleHierarchyPage() {
  return (
    <PageShell className="org-dashboard-container">
      <div className="org-header-breadcrumb mb-3" aria-label="Breadcrumb">
        <span className="org-breadcrumb-root">Staff &amp; Roles</span>
        <span className="org-breadcrumb-sep">/</span>
        <span className="org-breadcrumb-active">Reporting Hierarchy</span>
      </div>
      <ReportingHierarchySection />
    </PageShell>
  );
}
