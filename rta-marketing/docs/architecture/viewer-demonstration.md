# Viewer demonstration

Public registration creates a personal Viewer account. The Viewer-specific screen registry renders read-only demonstration views instead of mounting operational CRM pages. All sample rows and calculated metrics come from the authenticated `GET /dealership/viewer-preview` endpoint, backed by a fixed fictional dataset rather than live workspace data. The viewer AI branch uses that same server-owned dataset with no operational tools and a deterministic fallback. Real vehicle browsing, personal shortlist and comparison remain available.

Administrators create team accounts with a temporary password and a separate email verification code. The first authenticated session requires a password change. A failed email notification does not roll back account creation; the member can request a new code.

A signed-in personal Viewer can request evaluation access using the account's own email address and CSRF protection. Approval may transfer only an active verified Viewer with a self-signup audit record, a single-member demo workspace, and an audit record proving consent to that particular request. The destination must be an active demo workspace. Existing sessions are revoked and the user signs in again; no operational records are copied. Expired approved recruiter accounts cannot start or continue authenticated sessions. The existing administrative extension process remains available. Expiry/revocation does not automatically restore the old personal workspace; returning to Viewer access requires an administrator-managed workflow.

The demo uses fictional examples, not a writable copy of the CRM. Staff and recruiter demo previews remain separate. Do not use actual customer records in this dataset. No new deployment variables or migrations are required.
