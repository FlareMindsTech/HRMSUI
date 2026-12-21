import React from "react";
import { Container } from "react-bootstrap";
import { LuDoorOpen } from "react-icons/lu";
import PageHeader from "../../Components/Common/PageHeader";
import ResignationPanel from "./MyResignation";

/** Menu page: Attendance > Resignation > My Resignation (employees only). */
export default function MyResignationPage() {
  return (
    <Container fluid className="py-3">
      <PageHeader
        title="My Resignation"
        subtitle="Submit your resignation, follow its approval and notice period, or withdraw it."
        icon={<LuDoorOpen size={20} />}
      />
      <ResignationPanel />
    </Container>
  );
}
