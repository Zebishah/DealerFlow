// Deliberately fictional, immutable demonstration records. No database or live tenant reads.
export const viewerPreviewPaths = new Set(["/app/overview","/app/leads","/app/sales","/app/my-day","/app/appointments","/app/follow-ups","/app/inbox","/app/my-performance","/app/va-operations","/app/commissions","/app/targets","/app/analytics","/app/performance-board","/app/team","/app/audit","/app/acquisition","/app/scraping-results"]);
export const previewSections = [
  { key: "leads", title: "Lead pipeline", description: "Qualify customer interest and hand opportunities to sales.", columns: ["Lead", "Vehicle", "Assigned to", "Stage"], rows: [
    ["Sample customer A", "2024 Toyota RAV4", "Demo salesperson A", "Qualified"],
    ["Sample customer B", "2023 Honda Civic", "Demo salesperson B", "New"],
    ["Sample customer C", "2024 Mazda CX-5", "Demo salesperson A", "Contacted"],
    ["Sample customer D", "2023 Hyundai Tucson", "Demo salesperson B", "Converted"],
    ["Sample customer E", "2024 Ford Escape", "Demo salesperson A", "Qualified"],
    ["Sample customer F", "2022 Kia Sportage", "Demo salesperson B", "New"],
    ["Sample customer G", "2023 Subaru Outback", "Demo salesperson A", "Converted"],
    ["Sample customer H", "2024 Nissan Rogue", "Demo salesperson B", "Contacted"],
  ] },
  { key: "sales", title: "Sales workspace", description: "Review the lifecycle of a deal from submission to funding.", columns: ["Deal", "Vehicle", "Salesperson", "Status", "Sale value (CAD)", "Gross profit (CAD)"], rows: [
    ["DEMO-101", "2023 Hyundai Tucson", "Demo salesperson B", "Funded", "28500", "2800"],
    ["DEMO-102", "2023 Subaru Outback", "Demo salesperson A", "Funded", "32600", "3500"],
    ["DEMO-103", "2024 Toyota RAV4", "Demo salesperson A", "Submitted", "34900", "3200"],
    ["DEMO-104", "2024 Ford Escape", "Demo salesperson B", "Draft", "31000", "2900"],
  ] },
  { key: "appointments", title: "Appointments", description: "Coordinate test drives and sales consultations.", columns: ["Appointment", "Customer", "Owner", "Status"], rows: [
    ["Test drive", "Sample customer A", "Demo assistant", "Confirmed"], ["Consultation", "Sample customer E", "Demo assistant", "Scheduled"], ["Test drive", "Sample customer C", "Demo salesperson A", "Completed"],
  ] },
  { key: "follow-ups", title: "Follow-ups", description: "Track the next action and prioritize outstanding customer work.", columns: ["Action", "Customer", "Owner", "Status"], rows: [
    ["Confirm test drive", "Sample customer A", "Demo assistant", "Due today"], ["Send vehicle details", "Sample customer B", "Demo salesperson B", "Overdue"], ["Check financing interest", "Sample customer E", "Demo assistant", "Scheduled"],
  ] },
  { key: "inbox", title: "Operations inbox", description: "Review customer handoffs and manager requests.", columns: ["Handoff", "From", "To", "Status"], rows: [
    ["Qualified SUV inquiry", "Demo assistant", "Demo salesperson A", "Open"], ["Financing follow-up", "Demo salesperson B", "Demo manager", "In review"], ["Appointment confirmation", "Demo assistant", "Demo salesperson B", "Resolved"],
  ] },
  { key: "team", title: "Team overview", description: "Explore the responsibilities of each dealership role.", columns: ["Team member", "Role", "Focus", "Status"], rows: [
    ["Demo manager", "Administrator", "Team, targets and approvals", "Active"], ["Demo salesperson A", "Employee", "Assigned leads and sales", "Active"], ["Demo salesperson B", "Employee", "Customer consultations", "Active"], ["Demo assistant", "Virtual assistant", "Intake and follow-ups", "Active"],
  ] },
  { key: "commissions", title: "Commissions", description: "Illustrative commission on funded gross profit at a 10% example rate.", columns: ["Salesperson", "Funded deal", "Gross profit (CAD)", "Commission (CAD)"], rows: [
    ["Demo salesperson A", "DEMO-102", "3500", "350"], ["Demo salesperson B", "DEMO-101", "2800", "280"],
  ] },
  { key: "targets", title: "Monthly targets", description: "Compare funded deals against sample monthly goals.", columns: ["Salesperson", "Funded deals", "Target deals"], rows: [
    ["Demo salesperson A", "1", "4"], ["Demo salesperson B", "1", "4"],
  ] },
  { key: "acquisition", title: "Scraping results", description: "Illustrative acquisition lifecycle showing normalized, deduplicated vehicle records. These are not live job results.", columns: ["Run", "Source", "Discovered", "Normalized", "Status"], rows: [
    ["DEMO-RUN-01", "Example dealer source A", "42", "38", "Succeeded"], ["DEMO-RUN-02", "Example dealer source B", "26", "24", "Succeeded"], ["DEMO-RUN-03", "Example dealer source C", "0", "0", "Failed · retryable"],
  ] },
  { key: "audit", title: "Audit history", description: "Sanitized examples of traceable operational actions.", columns: ["Actor", "Action", "Entity", "Result"], rows: [
    ["Demo assistant", "lead.created", "Sample customer A", "Recorded"], ["Demo salesperson A", "sale.submitted", "DEMO-103", "Recorded"], ["Demo manager", "sale.funded", "DEMO-102", "Recorded"], ["Demo manager", "target.updated", "Monthly target", "Recorded"],
  ] },
] as const;

export function viewerPreview() {
  const leads = previewSections[0].rows;
  const funded = previewSections[1].rows.filter(row => row[3] === "Funded");
  const grossProfit = funded.reduce((sum, row) => sum + Number(row[5]), 0);
  return {
    label: "Synthetic portfolio demonstration",
    currency: "CAD",
    metrics: { leads: leads.length, qualified: leads.filter(row => row[3] === "Qualified").length, funded: funded.length, revenue: funded.reduce((sum, row) => sum + Number(row[4]), 0), grossProfit, commission: Math.round(grossProfit * 0.1), team: previewSections[5].rows.length, target: 8 },
    stages: ["New", "Contacted", "Qualified", "Converted"].map(stage => ({ stage, count: leads.filter(row => row[3] === stage).length })),
    sections: previewSections,
  };
}
