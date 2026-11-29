import test from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../src/domain/errors.js";

test("DomainError exposes its code", () => {
  const error = new DomainError("VALIDATION", "Bad input");
  assert.equal(error.name, "DomainError");
  assert.equal(error.code, "VALIDATION");
  assert.equal(error.message, "Bad input");
});
