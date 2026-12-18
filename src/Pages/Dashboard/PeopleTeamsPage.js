import React from "react";
import PageShell from "../../Components/Common/PageShell";
import TeamsSection from "../../Components/Organisation/TeamsSection";
import "./Organisation.css";

/** Standalone People → Teams workspace (without the Organization hero wrapper). */
export default function PeopleTeamsPage() {
  return (
    <PageShell className="org-dashboard-container bg-white">
      <TeamsSection />
    </PageShell>
  );
}
