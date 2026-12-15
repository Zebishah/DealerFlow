import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, ApiError } from "../lib/api";
import { NavigationProvider } from "../router/Navigation";
import { VerifyEmailPage } from "./VerifyEmailPage";

vi.mock("../lib/api", async (importOriginal) => ({ ...await importOriginal<typeof import("../lib/api")>(), api: vi.fn() }));
beforeEach(() => {
  vi.mocked(api).mockReset();
  window.history.replaceState({}, "", "/verify-email#token=single-use-token");
});
afterEach(cleanup);

it("submits a single-use verification token once when Strict Mode restarts the effect", async () => {
  vi.mocked(api).mockResolvedValue({ data: { status: "verified" } });
  render(<StrictMode><NavigationProvider><VerifyEmailPage /></NavigationProvider></StrictMode>);
  expect(await screen.findByRole("heading", { name: "Email verified." })).toBeVisible();
  expect(api).toHaveBeenCalledExactlyOnceWith("/auth/verify-email", { method: "POST", body: JSON.stringify({ token: "single-use-token" }) });
  expect(window.location.href).not.toContain("single-use-token");
});

it("offers a retry for connection failures and preserves the verification token", async () => {
  vi.mocked(api).mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ data: { status: "verified" } });
  render(<NavigationProvider><VerifyEmailPage /></NavigationProvider>);
  expect(await screen.findByRole("heading", { name: "We couldn’t check your link." })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Email verified." })).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
});

it.each(["INVALID_VERIFICATION_TOKEN", "VERIFICATION_TOKEN_EXPIRED"])("offers a fresh email for %s", async (code) => {
  vi.mocked(api).mockRejectedValueOnce(new ApiError(400, code, "Link unavailable"));
  render(<NavigationProvider><VerifyEmailPage /></NavigationProvider>);
  expect(await screen.findByRole("link", { name: "Send a new email" })).toHaveAttribute("href", "/resend-verification");
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
});

it("verifies a six-digit code without visiting an email link", async () => {
  window.history.replaceState({}, "", "/verify-email?email=driver%40example.com");
  vi.mocked(api).mockResolvedValue({ data: { status: "verified" } });
  render(<NavigationProvider><VerifyEmailPage /></NavigationProvider>);
  const input = screen.getByLabelText("Verification code");
  fireEvent.change(input, { target: { value: "12x3456" } });
  expect(input).toHaveValue("123456");
  fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  expect(await screen.findByText("Email verified successfully. Sign in to open your workspace.")).toBeVisible();
  expect(api).toHaveBeenCalledExactlyOnceWith("/auth/verify-email-code", { method: "POST", body: JSON.stringify({ email: "driver@example.com", code: "123456" }) });
});

it("keeps incorrect code errors visible and lets the user retry", async () => {
  window.history.replaceState({}, "", "/verify-email?email=driver%40example.com");
  vi.mocked(api).mockRejectedValueOnce(new Error("This code is incorrect or expired."));
  render(<NavigationProvider><VerifyEmailPage /></NavigationProvider>);
  fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify email" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This code is incorrect or expired.");
  expect(screen.getByRole("button", { name: "Verify email" })).toBeEnabled();
});
