import type { UserRole } from "../types/domain";

export function displayRole(role: UserRole): string {
  return role === "recruiter" ? "Reviewer" : role.replace("_", " ");
}
