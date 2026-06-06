import assert from "node:assert/strict";
import test from "node:test";

import { KeyraNetworkError, KeyraServerError } from "../errors.js";
import { keyraJson } from "../http.js";

test("keyraJson: KeyraServerError includes error code in message", async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response(JSON.stringify({ error: "not_enrolled", message: "No active identity" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });

  await assert.rejects(
    () => keyraJson("/test", { fetchImpl }),
    (err: unknown) => {
      assert.ok(err instanceof KeyraServerError);
      const serverErr = err as KeyraServerError;
      assert.equal(serverErr.status, 404);
      assert.equal(serverErr.code, "not_enrolled");
      assert.equal(serverErr.message, "not_enrolled: No active identity");
      return true;
    },
  );
});

test("keyraJson: abort maps to KeyraNetworkError", async () => {
  const fetchImpl: typeof fetch = async (_input, init) => {
    const signal = init?.signal;
    await new Promise((resolve) => setTimeout(resolve, 10));
    if (signal?.aborted) {
      const err = new Error("The operation was aborted");
      err.name = "AbortError";
      throw err;
    }
    return new Response("{}", { status: 200 });
  };

  await assert.rejects(
    () => keyraJson("/test", { fetchImpl, timeoutMs: 1 }),
    (err: unknown) => {
      assert.ok(err instanceof KeyraNetworkError);
      const networkErr = err as KeyraNetworkError;
      assert.equal(networkErr.message, "Keyra request timed out");
      return true;
    },
  );
});
