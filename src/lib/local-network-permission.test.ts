import assert from "node:assert/strict";
import { test } from "node:test";
import { requireLocalNetworkPermission } from "./local-network-permission.ts";

test("skips the permission request outside native Android", async () => {
  let requestCount = 0;
  await requireLocalNetworkPermission(false, async () => {
    requestCount += 1;
    return { granted: false };
  });
  assert.equal(requestCount, 0);
});

test("continues when Android local-network access is granted", async () => {
  let requestCount = 0;
  await requireLocalNetworkPermission(true, async () => {
    requestCount += 1;
    return { granted: true };
  });
  assert.equal(requestCount, 1);
});

test("rejects with a settings hint when Android local-network access is denied", async () => {
  await assert.rejects(
    requireLocalNetworkPermission(true, async () => ({ granted: false })),
    /Allow Shekinah Remote to access nearby devices in Android Settings/,
  );
});
