import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { createApp } from "./app.js";
import { hashPassword } from "./auth/password.js";
import { pool } from "./db/client.js";

interface TestServer {
  baseUrl: string;
  close(): Promise<void>;
}

async function startTestServer(): Promise<TestServer> {
  const server: Server = createServer(createApp());
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not expose a TCP address");
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

async function withServer(
  assertion: (server: TestServer) => Promise<void>,
): Promise<void> {
  const server = await startTestServer();
  try {
    await assertion(server);
  } finally {
    await server.close();
  }
}

void test("liveness and public capabilities expose stable API contracts", async () => {
  await withServer(async ({ baseUrl }) => {
    const rootResponse = await fetch(baseUrl);
    assert.equal(rootResponse.status, 200);
    assert.deepEqual(await rootResponse.json(), {
      service: "Dealer Flow API",
      message: "Dealer Flow backend is running.",
      apiBase: "/api/v1",
      health: "/health/live",
      readiness: "/health/ready",
    });

    const liveResponse = await fetch(`${baseUrl}/health/live`);
    assert.equal(liveResponse.status, 200);
    assert.deepEqual(await liveResponse.json(), { status: "ok" });

    const capabilitiesResponse = await fetch(
      `${baseUrl}/api/v1/auth/capabilities`,
    );
    assert.equal(capabilitiesResponse.status, 200);
    assert.deepEqual(await capabilitiesResponse.json(), {
      data: {
        demoMode: true,
        liveScrapingAllowed: false,
        defaultScrapeMode: "fixture",
        recruiterDemoAvailable: Boolean(process.env.DEMO_RECRUITER_PASSWORD),
      },
    });
  });
});

void test("CORS accepts configured origins and request IDs round-trip", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/capabilities`, {
      headers: {
        origin: "http://localhost:5173",
        "x-request-id": "contract-test-request",
      },
    });
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      "http://localhost:5173",
    );
    assert.equal(
      response.headers.get("access-control-allow-credentials"),
      "true",
    );
    assert.equal(response.headers.get("x-request-id"), "contract-test-request");
  });
});

void test("CORS rejects unknown browser origins with a safe 403 contract", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/capabilities`, {
      headers: { origin: "https://untrusted.example" },
    });
    assert.equal(response.status, 403);
    const payload = (await response.json()) as {
      error: { code: string };
    };
    assert.equal(payload.error.code, "CORS_ORIGIN_DENIED");
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});

void test("unknown endpoints return the documented safe error envelope", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/not-a-route`);
    assert.equal(response.status, 404);
    const payload = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.equal(payload.error.code, "ROUTE_NOT_FOUND");
    assert.match(payload.error.message, /GET \/api\/v1\/not-a-route/);
  });
});

void test("access requests reject malformed public submissions before persistence", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/access-requests`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", reason: "too short" }),
    });
    assert.equal(response.status, 400);
  });
});

void test("public assistant answers from curated knowledge without authentication", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/assistant/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "How is the platform secured?", context: { route: "/login" } }),
    });
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { data: { answer: string; sources: Array<{ kind: string }> } };
    assert.match(payload.data.answer, /security|access|session/i);
    assert.ok(payload.data.sources.some((source) => source.kind === "product"));
  });
});

void test("intelligence and acquisition endpoints reject unauthenticated access", async () => {
  await withServer(async ({ baseUrl }) => {
    const endpoints = [
      "/api/v1/dashboard/summary",
      "/api/v1/dealership/analytics",
      "/api/v1/dealership/viewer-preview",
      "/api/v1/vehicles",
      "/api/v1/scrape-runs",
      "/api/v1/sources",
      "/api/v1/customer-operations/my-day",
      "/api/v1/customer-operations/appointments",
      "/api/v1/customer-operations/follow-ups",
      "/api/v1/customer-operations/inbox",
      "/api/v1/customer-operations/inbox/00000000-0000-0000-0000-000000000000",
      "/api/v1/customer-operations/inbox/00000000-0000-0000-0000-000000000000/accept",
      "/api/v1/customer-operations/performance",
      "/api/v1/customer-operations/admin-overview",
      "/api/v1/customer-operations/notifications",
    ];

    for (const endpoint of endpoints) {
      const response = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(response.status, 401, endpoint);
      const payload = (await response.json()) as { error: { code: string } };
      assert.equal(payload.error.code, "AUTH_REQUIRED", endpoint);
    }

    const createRun = await fetch(`${baseUrl}/api/v1/scrape-runs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filters: {}, mode: "fixture" }),
    });
    assert.equal(createRun.status, 401);
    const payload = (await createRun.json()) as { error: { code: string } };
    assert.equal(payload.error.code, "AUTH_REQUIRED");
  });
});

void test("public inventory validates live-source filters without requiring a session", async () => {
  await withServer(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/scraping-results/public?siteKey=pakwheels`);
    assert.equal(response.status, 400);
    const payload = (await response.json()) as { error: { code: string } };
    assert.notEqual(payload.error.code, "AUTH_REQUIRED");
  });
});

void test(
  "login endpoint applies a stricter failed-attempt limit",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    await withServer(async ({ baseUrl }) => {
      for (let attempt = 1; attempt <= 10; attempt += 1) {
        const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "missing-user@rta.test",
            password: "incorrect-password",
          }),
        });
        assert.equal(response.status, 401);
      }

      const blocked = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "missing-user@rta.test",
          password: "incorrect-password",
        }),
      });
      assert.equal(blocked.status, 429);
      const payload = (await blocked.json()) as {
        error: { code: string };
      };
      assert.equal(payload.error.code, "LOGIN_RATE_LIMITED");
    });
  },
);

void test(
  "authenticated lead creation is idempotent through the HTTP boundary",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    const workspaceId = crypto.randomUUID();
    const userId = crypto.randomUUID();
    const email = `integration-${crypto.randomUUID()}@rta.test`;
    const password = "Integration-password-123";

    await pool.query(
      `insert into workspaces (id, slug, name, mode)
       values ($1, $2, $3, 'demo')`,
      [workspaceId, `integration-${workspaceId}`, "HTTP integration"],
    );
    await pool.query(
      `insert into users
         (id, workspace_id, email, password_hash, first_name, last_name, role, email_verified_at)
       values ($1, $2, $3, $4, 'API', 'Tester', 'admin', now())`,
      [userId, workspaceId, email, hashPassword(password)],
    );

    try {
      await withServer(async ({ baseUrl }) => {
        const loginResponse = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(loginResponse.status, 200);

        const cookie = loginResponse.headers.get("set-cookie")?.split(";")[0];
        assert.ok(cookie);
        const loginPayload = (await loginResponse.json()) as {
          data: { csrfToken: string };
        };

        const leadBody = {
          firstName: "Ida",
          lastName: "Potent",
          email: "ida.potent@example.test",
          vehicleInterest: "2024 Volkswagen Golf",
          status: "qualified",
        };
        const idempotencyKey = `lead-${crypto.randomUUID()}`;
        const createLead = () =>
          fetch(`${baseUrl}/api/v1/dealership/leads`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              cookie,
              "x-csrf-token": loginPayload.data.csrfToken,
              "idempotency-key": idempotencyKey,
            },
            body: JSON.stringify(leadBody),
          });

        const createdResponse = await createLead();
        assert.equal(createdResponse.status, 201);
        const created = (await createdResponse.json()) as {
          data: { id: string };
          meta: { idempotentReplay: boolean };
        };
        assert.equal(created.meta.idempotentReplay, false);

        const replayResponse = await createLead();
        assert.equal(replayResponse.status, 200);
        const replayed = (await replayResponse.json()) as {
          data: { id: string };
          meta: { idempotentReplay: boolean };
        };
        assert.equal(replayed.data.id, created.data.id);
        assert.equal(replayed.meta.idempotentReplay, true);

        const count = await pool.query<{ count: number }>(
          `select count(*)::int as count
             from leads
            where workspace_id = $1 and email = $2`,
          [workspaceId, leadBody.email],
        );
        assert.equal(count.rows[0]?.count, 1);
      });
    } finally {
      await pool.query("delete from sessions where user_id = $1", [userId]);
      await pool.query("delete from idempotency_records where workspace_id = $1", [
        workspaceId,
      ]);
      await pool.query("delete from audit_events where workspace_id = $1", [
        workspaceId,
      ]);
      await pool.query("delete from leads where workspace_id = $1", [workspaceId]);
      await pool.query("delete from users where id = $1", [userId]);
      await pool.query("delete from workspaces where id = $1", [workspaceId]);
    }
  },
);

void test(
  "employee document metadata lists without S3 configuration",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    const workspaceId = crypto.randomUUID();
    const userId = crypto.randomUUID();
    const documentId = crypto.randomUUID();
    const email = `documents-${crypto.randomUUID()}@rta.test`;
    const password = "Integration-password-123";
    await pool.query(
      `insert into workspaces (id, slug, name, mode) values ($1, $2, 'Document test', 'demo')`,
      [workspaceId, `documents-${workspaceId}`],
    );
    await pool.query(
      `insert into users (id, workspace_id, email, password_hash, role, email_verified_at)
       values ($1, $2, $3, $4, 'admin', now())`,
      [userId, workspaceId, email, hashPassword(password)],
    );
    await pool.query(
      `insert into employee_documents
         (id, workspace_id, user_id, uploaded_by_user_id, kind, file_name, mime_type, size_bytes, storage_key)
       values ($1, $2, $3, $3, 'insurance', 'sanitized.pdf', 'application/pdf', 1024, $4)`,
      [documentId, workspaceId, userId, `documents/${workspaceId}/${userId}/sanitized.pdf`],
    );
    try {
      await withServer(async ({ baseUrl }) => {
        const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie")?.split(";")[0];
        assert.ok(cookie);
        const response = await fetch(`${baseUrl}/api/v1/dealership/documents`, {
          headers: { cookie },
        });
        assert.equal(response.status, 200);
        const payload = (await response.json()) as { data: Array<{ id: string }> };
        assert.deepEqual(payload.data.map((document) => document.id), [documentId]);
      });
    } finally {
      await pool.query("delete from sessions where user_id = $1", [userId]);
      await pool.query("delete from employee_documents where id = $1", [documentId]);
      await pool.query("delete from users where id = $1", [userId]);
      await pool.query("delete from workspaces where id = $1", [workspaceId]);
    }
  },
);

void test(
  "viewer sessions cannot read CRM leads or financial summary data",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    const workspaceId = crypto.randomUUID();
    const viewerId = crypto.randomUUID();
    const salespersonId = crypto.randomUUID();
    const saleId = crypto.randomUUID();
    const viewerEmail = `viewer-${crypto.randomUUID()}@rta.test`;
    const password = "Integration-password-123";

    await pool.query(
      `insert into workspaces (id, slug, name, mode) values ($1, $2, 'Viewer boundary test', 'demo')`,
      [workspaceId, `viewer-boundary-${workspaceId}`],
    );
    await pool.query(
      `insert into users (id, workspace_id, email, password_hash, role, email_verified_at)
       values ($1, $2, $3, $4, 'viewer', now()), ($5, $2, $6, $4, 'employee', now())`,
      [viewerId, workspaceId, viewerEmail, hashPassword(password), salespersonId, `seller-${crypto.randomUUID()}@rta.test`],
    );
    await pool.query(
      `insert into sales
         (id, workspace_id, salesperson_id, external_sale_id, type, status, customer_name,
          vehicle_description, sale_price_cents, gross_profit_cents,
          commission_rate_basis_points, commission_amount_cents, sold_at)
       values ($1, $2, $3, $4, 'retail', 'funded', 'Private customer', 'Private vehicle',
               5000000, 700000, 500, 35000, now())`,
      [saleId, workspaceId, salespersonId, `viewer-boundary-sale-${saleId}`],
    );

    try {
      await withServer(async ({ baseUrl }) => {
        const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: viewerEmail, password }),
        });
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie")?.split(";")[0];
        assert.ok(cookie);

        const leads = await fetch(`${baseUrl}/api/v1/dealership/leads`, { headers: { cookie } });
        assert.equal(leads.status, 403);
        assert.equal((await leads.json() as { error: { code: string } }).error.code, "ROLE_REQUIRED");

        const preview = await fetch(`${baseUrl}/api/v1/dealership/viewer-preview`, { headers: { cookie } });
        assert.equal(preview.status, 200);
        const previewBody = await preview.text();
        assert.match(previewBody, /Synthetic portfolio demonstration/);
        assert.doesNotMatch(previewBody, /Private customer|Private vehicle/);
        const bootstrap = await fetch(`${baseUrl}/api/v1/dealership/bootstrap`, { headers: { cookie } });
        assert.equal(bootstrap.status, 200);
        assert.deepEqual((await bootstrap.json() as { data: { team: unknown[] } }).data.team, []);
        const summary = await fetch(`${baseUrl}/api/v1/dealership/summary`, { headers: { cookie } });
        assert.equal(summary.status, 200);
        const summaryPayload = await summary.json() as { data: { sales: { total: number; funded: number; revenueCents: number }; target: unknown } };
        assert.deepEqual(summaryPayload.data.sales, { total: 0, funded: 0, revenueCents: 0, grossProfitCents: 0, commissionCents: 0 });
        assert.equal(summaryPayload.data.target, null);
      });
    } finally {
      await pool.query("delete from sales where id = $1", [saleId]);
      await pool.query("delete from sessions where user_id in ($1, $2)", [viewerId, salespersonId]);
      await pool.query("delete from users where id in ($1, $2)", [viewerId, salespersonId]);
      await pool.query("delete from workspaces where id = $1", [workspaceId]);
    }
  },
);

void test(
  "customer-operation updates reject an assignee from another workspace",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    const workspaceId = crypto.randomUUID();
    const otherWorkspaceId = crypto.randomUUID();
    const employeeId = crypto.randomUUID();
    const otherEmployeeId = crypto.randomUUID();
    const leadId = crypto.randomUUID();
    const appointmentId = crypto.randomUUID();
    const email = `assignment-${crypto.randomUUID()}@rta.test`;
    const password = "Integration-password-123";

    await pool.query(
      `insert into workspaces (id, slug, name, mode) values
       ($1, $3, 'Assignment workspace', 'demo'), ($2, $4, 'Other workspace', 'demo')`,
      [workspaceId, otherWorkspaceId, `assignment-${workspaceId}`, `other-${otherWorkspaceId}`],
    );
    await pool.query(
      `insert into users (id, workspace_id, email, password_hash, role, email_verified_at)
       values ($1, $2, $3, $4, 'employee', now()), ($5, $6, $7, $4, 'employee', now())`,
      [employeeId, workspaceId, email, hashPassword(password), otherEmployeeId, otherWorkspaceId, `other-${crypto.randomUUID()}@rta.test`],
    );
    await pool.query(
      `insert into leads (id, workspace_id, assigned_to_user_id, first_name, last_name, status)
       values ($1, $2, $3, 'Assigned', 'Customer', 'new')`,
      [leadId, workspaceId, employeeId],
    );
    await pool.query(
      `insert into appointments (id, workspace_id, lead_id, assigned_user_id, created_by_user_id, scheduled_at, type, status)
       values ($1, $2, $3, $4, $4, now(), 'callback', 'scheduled')`,
      [appointmentId, workspaceId, leadId, employeeId],
    );

    try {
      await withServer(async ({ baseUrl }) => {
        const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie")?.split(";")[0];
        assert.ok(cookie);
        const loginPayload = await login.json() as { data: { csrfToken: string } };

        const response = await fetch(`${baseUrl}/api/v1/customer-operations/appointments/${appointmentId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json", cookie, "x-csrf-token": loginPayload.data.csrfToken },
          body: JSON.stringify({ version: 1, assignedUserId: otherEmployeeId }),
        });
        assert.equal(response.status, 400);
        assert.equal((await response.json() as { error: { code: string } }).error.code, "INVALID_ASSIGNEE");

        const createBody = { leadId, scheduledAt: new Date(Date.now() + 86_400_000).toISOString(), type: "callback", notes: "Retry-safe appointment" };
        const idempotencyKey = `appointment-${crypto.randomUUID()}`;
        const createAppointment = () => fetch(`${baseUrl}/api/v1/customer-operations/appointments`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie, "x-csrf-token": loginPayload.data.csrfToken, "idempotency-key": idempotencyKey },
          body: JSON.stringify(createBody),
        });
        const createdResponse = await createAppointment();
        assert.equal(createdResponse.status, 201);
        const created = await createdResponse.json() as { data: { id: string }; meta: { idempotentReplay: boolean } };
        assert.equal(created.meta.idempotentReplay, false);
        const replayResponse = await createAppointment();
        assert.equal(replayResponse.status, 200);
        const replayed = await replayResponse.json() as { data: { id: string }; meta: { idempotentReplay: boolean } };
        assert.equal(replayed.data.id, created.data.id);
        assert.equal(replayed.meta.idempotentReplay, true);
      });
    } finally {
      await pool.query("delete from appointments where id = $1", [appointmentId]);
      await pool.query("delete from leads where id = $1", [leadId]);
      await pool.query("delete from sessions where user_id in ($1, $2)", [employeeId, otherEmployeeId]);
      await pool.query("delete from users where id in ($1, $2)", [employeeId, otherEmployeeId]);
      await pool.query("delete from workspaces where id in ($1, $2)", [workspaceId, otherWorkspaceId]);
    }
  },
);

void test(
  "viewer evaluation transfer requires authenticated consent and stops access after expiry",
  { skip: process.env.RUN_DATABASE_TESTS !== "true" },
  async () => {
    const personal = crypto.randomUUID();
    const evaluation = crypto.randomUUID();
    const viewer = crypto.randomUUID();
    const admin = crypto.randomUUID();
    const email = `transfer-${viewer}@example.test`;
    const adminEmail = `transfer-${admin}@example.test`;
    const password = "Integration-transfer-password-123";
    const hash = hashPassword(password);
    await pool.query("insert into workspaces (id, slug, name, mode) values ($1, $2, 'Personal', 'demo'), ($3, $4, 'Evaluation', 'demo')", [personal, `rta-${personal}`, evaluation, `evaluation-${evaluation}`]);
    await pool.query("insert into users (id, workspace_id, email, password_hash, role, email_verified_at) values ($1, $2, $3, $4, 'viewer', now()), ($5, $6, $7, $4, 'admin', now())", [viewer, personal, email, hash, admin, evaluation, adminEmail]);
    await pool.query("insert into audit_events (workspace_id, actor_user_id, action, entity_type, entity_id) values ($1, $2, 'user.signup', 'user', $3)", [personal, viewer, viewer]);
    try {
      await withServer(async ({ baseUrl }) => {
        async function signIn(address: string) {
          const response = await fetch(`${baseUrl}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: address, password }) });
          assert.equal(response.status, 200);
          const cookie = response.headers.get("set-cookie")?.split(";")[0];
          assert.ok(cookie);
          const result = await response.json() as { data: { csrfToken: string } };
          return { cookie, "x-csrf-token": result.data.csrfToken, "content-type": "application/json" };
        }
        const adminHeaders = await signIn(adminEmail);
        const viewerHeaders = await signIn(email);
        const body = { fullName: "Sample Viewer", company: "Example Company", jobTitle: "Reviewer", email, reason: "I would like to evaluate the demonstration workspace and its customer operations.", platformScope: ["dealership"], requestedPermissions: ["view"], requestedDuration: "24_hours" };
        const submit = (headers: Record<string, string>) => fetch(`${baseUrl}/api/v1/access-requests`, { method: "POST", headers, body: JSON.stringify(body) });
        const publicRequest = await submit({ "content-type": "application/json" });
        assert.equal(publicRequest.status, 201);
        const unconsented = await publicRequest.json() as { data: { id: string } };
        const approve = (id: string) => fetch(`${baseUrl}/api/v1/dealership/admin/access-requests/${id}`, { method: "PATCH", headers: adminHeaders, body: JSON.stringify({ action: "approve", grantedPermissions: ["view"], duration: "24_hours" }) });
        const denied = await approve(unconsented.data.id);
        assert.equal(denied.status, 409);
        await pool.query("delete from access_requests where id = $1", [unconsented.data.id]);
        const request = await submit(viewerHeaders);
        assert.equal(request.status, 201);
        const consented = await request.json() as { data: { id: string } };
        const approval = await approve(consented.data.id);
        assert.equal(approval.status, 200);
        const moved = await pool.query<{ workspace_id: string; role: string }>("select workspace_id, role from users where id = $1", [viewer]);
        assert.deepEqual(moved.rows[0], { workspace_id: evaluation, role: "recruiter" });
        assert.equal((await fetch(`${baseUrl}/api/v1/auth/session`, { headers: viewerHeaders })).status, 401);
        const recruiterHeaders = await signIn(email);
        assert.equal((await fetch(`${baseUrl}/api/v1/auth/session`, { headers: recruiterHeaders })).status, 200);
        await pool.query("update access_requests set approved_until = now() - interval '1 minute' where id = $1", [consented.data.id]);
        assert.equal((await fetch(`${baseUrl}/api/v1/dealership/bootstrap`, { headers: recruiterHeaders })).status, 401);
        const expired = await fetch(`${baseUrl}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
        assert.equal(expired.status, 403);
        assert.equal((await expired.json() as { error: { code: string } }).error.code, "EVALUATION_ACCESS_EXPIRED");
      });
    } finally {
      await pool.query("delete from access_requests where email = $1", [email]);
      await pool.query("delete from sessions where user_id in ($1, $2)", [viewer, admin]);
      await pool.query("delete from audit_events where workspace_id in ($1, $2)", [personal, evaluation]);
      await pool.query("delete from users where id in ($1, $2)", [viewer, admin]);
      await pool.query("delete from workspaces where id in ($1, $2)", [personal, evaluation]);
    }
  },
);
