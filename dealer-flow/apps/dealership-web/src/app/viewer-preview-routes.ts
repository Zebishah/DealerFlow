// These paths render separate synthetic views for Viewers, not privileged CRM pages.
export const viewerPreviewPaths = new Set(["/app/overview","/app/leads","/app/sales","/app/my-day","/app/appointments","/app/follow-ups","/app/inbox","/app/my-performance","/app/va-operations","/app/commissions","/app/targets","/app/analytics","/app/performance-board","/app/team","/app/audit","/app/acquisition","/app/scraping-results"]);
export function isViewerPreviewPath(path: string, role: string): boolean {
  return role === "viewer" && viewerPreviewPaths.has(path);
}
