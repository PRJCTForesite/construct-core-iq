import { test } from "node:test";
import assert from "node:assert/strict";
import type { PlatformRecord } from "./platform";

test("sample records load when random IDs are disallowed at module scope", async () => {
  const original = crypto.randomUUID;
  Object.defineProperty(crypto, "randomUUID", {
    configurable: true,
    writable: true,
    value: () => { throw new Error("Random values are disallowed at module scope"); },
  });
  try {
    const modulePath = "./platform?ssr-sample-records";
    const { INITIAL_RECORDS } = await import(modulePath);
    assert.ok(INITIAL_RECORDS.length > 0);
    assert.ok(INITIAL_RECORDS.every((record: PlatformRecord) => /^demo-\d+$/.test(record.id)));
  } finally {
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      writable: true,
      value: original,
    });
  }
});

test("new records still receive unique random IDs", async () => {
  const { makeRecord } = await import("./platform");
  const first = makeRecord("Task", "First");
  const second = makeRecord("Task", "Second");
  assert.ok(first.id.length > 0);
  assert.ok(second.id.length > 0);
  assert.notEqual(first.id, second.id);
});
