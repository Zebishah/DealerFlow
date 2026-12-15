import assert from "node:assert/strict";
import test from "node:test";
import { createOpaqueToken, hashOpaqueToken, splitFullName } from "./tokens.js";

void test("opaque auth tokens are unpredictable and only hashes are stable", () => {
  const first = createOpaqueToken();
  const second = createOpaqueToken();
  assert.notEqual(first, second);
  assert.ok(first.length >= 40);
  assert.equal(hashOpaqueToken(first), hashOpaqueToken(first));
  assert.notEqual(hashOpaqueToken(first), first);
  assert.notEqual(hashOpaqueToken(first), hashOpaqueToken(second));
});

void test("full names are split without losing the first name", () => {
  assert.deepEqual(splitFullName("  Ada Lovelace  "), { firstName: "Ada", lastName: "Lovelace" });
  assert.deepEqual(splitFullName("Grace"), { firstName: "Grace", lastName: null });
});

void test("verification codes are six digits and keyed to the normalized address", async () => {
  const { createVerificationCode, hashVerificationCode } = await import("./tokens.js");
  const code = createVerificationCode();
  assert.match(code, /^\d{6}$/);
  const hash = hashVerificationCode("test-secret", "Alice@example.com", code);
  assert.equal(hash, hashVerificationCode("test-secret", "alice@example.com", code));
  assert.notEqual(hash, hashVerificationCode("test-secret", "bob@example.com", code));
  assert.notEqual(hash, hashVerificationCode("another-secret", "alice@example.com", code));
});
