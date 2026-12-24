/**
 * A save must refresh the cached record an edit form reopens with.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/resource-doc-key.test.ts
 *
 * The bug: edit a user, enter a Last Name, save — the table showed it, but
 * reopening Edit showed the field empty. The editor read the user through
 * `resourceKey("/api/users/<id>")` and the save invalidated
 * `resourceKey("/api/users")`; TanStack Query matches keys by PREFIX, and
 * ["resource", "/api/users/<id>"] does not start with ["resource", "/api/users"],
 * so the form was filled from the copy loaded before the save.
 *
 * Asserted with TanStack Query's own matcher, so this is the rule the cache
 * really applies, not a re-statement of it.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { QueryClient } from "@tanstack/react-query";

import { resourceDocKey, resourceKey } from "@/features/resources/use-resource.ts";

const ID = "6ae0493ac8ef97de4e253f00";

function cacheWith(key: readonly unknown[]) {
  const client = new QueryClient();
  client.setQueryData(key, { _id: ID, lastName: "" });
  return client;
}

test("saving a user invalidates the record the edit form reopens with", async () => {
  const client = cacheWith(resourceDocKey("/api/users", ID));
  await client.invalidateQueries({ queryKey: resourceKey("/api/users") });
  assert.equal(client.getQueryState(resourceDocKey("/api/users", ID))?.isInvalidated, true);
});

test("the old sibling key is exactly what the save missed", async () => {
  const client = cacheWith(resourceKey(`/api/users/${ID}`));
  await client.invalidateQueries({ queryKey: resourceKey("/api/users") });
  assert.equal(client.getQueryState(resourceKey(`/api/users/${ID}`))?.isInvalidated, false);
});

test("a save on another collection leaves the record alone", async () => {
  const client = cacheWith(resourceDocKey("/api/users", ID));
  await client.invalidateQueries({ queryKey: resourceKey("/api/jobs") });
  assert.equal(client.getQueryState(resourceDocKey("/api/users", ID))?.isInvalidated, false);
});

test("letters, internships and payslips get the same refresh", async () => {
  for (const endpoint of ["/api/employee-letters", "/api/internships", "/api/payslips"]) {
    const client = cacheWith(resourceDocKey(endpoint, ID));
    await client.invalidateQueries({ queryKey: resourceKey(endpoint) });
    assert.equal(client.getQueryState(resourceDocKey(endpoint, ID))?.isInvalidated, true, endpoint);
  }
});
