import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NavigationProvider } from "../router/Navigation";
import { ViewerPreviewPage } from "./ViewerPreviewPage";

const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("../lib/api", () => ({ api: mocks.api }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ user: { id: "viewer-1", role: "viewer", firstName: "Ada" } }) }));

afterEach(() => { cleanup(); mocks.api.mockReset(); window.history.replaceState({}, "", "/"); });

it("renders searchable fictional leads without calling real CRM routes", async () => {
  window.history.replaceState({}, "", "/app/leads");
  mocks.api.mockResolvedValue({ data: {
    label: "Synthetic portfolio demonstration", currency: "CAD", metrics: { leads: 2, qualified: 1, funded: 0, revenue: 0, grossProfit: 0, commission: 0, team: 1, target: 1 },
    stages: [], sections: [{ key: "leads", title: "Lead pipeline", description: "Sample lead intake", columns: ["Lead", "Stage"], rows: [["Sample customer A", "Qualified"], ["Sample customer B", "New"]] }],
  } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><NavigationProvider><ViewerPreviewPage /></NavigationProvider></QueryClientProvider>);
  expect(await screen.findByText("Read-only portfolio demonstration")).toBeVisible();
  expect(screen.getByText("Sample customer A")).toBeVisible();
  fireEvent.change(screen.getByRole("textbox", { name: "Filter Lead pipeline" }), { target: { value: "Qualified" } });
  expect(screen.queryByText("Sample customer B")).not.toBeInTheDocument();
  expect(mocks.api.mock.calls.map(call => call[0])).toEqual(["/dealership/viewer-preview"]);
  expect(screen.queryByRole("button", { name: /create lead|delete|edit/i })).not.toBeInTheDocument();
  client.clear();
});
