import React from "react";
import PageShell from "../../Components/Common/PageShell";
import TeamsSection from "../../Components/Organisation/TeamsSection";
import "./Organisation.css";

/** Standalone People → Teams workspace (without the Organization hero wrapper). */
export default function PeopleTeamsPage() {
  return (
    <PageShell className="org-dashboard-container">
      <div className="org-header-breadcrumb mb-3" aria-label="Breadcrumb">
        <span className="org-breadcrumb-root">Staff &amp; Roles</span>
        <span className="org-breadcrumb-sep">/</span>
        <span className="org-breadcrumb-active">Teams</span>
      </div>
      <TeamsSection />
    </PageShell>
  );
}
