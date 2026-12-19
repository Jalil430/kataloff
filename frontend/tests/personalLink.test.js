import assert from "node:assert/strict";
import test from "node:test";
import { readPersonalLink, validLookup } from "../src/lib/personalLink.js";

test("decodes a personal link with a Cyrillic name and leading zeros", () => {
  const data = "v1.WyLQotC10YHRgtC-0LIg0JjQstCw0L0g0KHQtdGA0LPQtdC10LLQuNGHIiwiMDAxMjM0Il0";
  assert.deepEqual(readPersonalLink(data), {
    name: "Тестов Иван Сергеевич",
    number: "001234",
  });
});

test("rejects malformed, oversized and ambiguous links", () => {
  for (const value of ["", "v2.test", "v1.bad!", "v1." + "a".repeat(1201),
    "v1." + btoa(JSON.stringify(["X", 123])),
    "v1." + btoa(JSON.stringify(["X", "123", "4"]))]) {
    assert.equal(readPersonalLink(value), null);
  }
  for (const number of ["", "-1", "1e2", "5".repeat(33)]) {
    assert.equal(validLookup("Иванов Иван", number), false);
  }
  assert.equal(validLookup("  ", "001"), false);
  assert.equal(validLookup("https://example.test", "001"), false);
});
