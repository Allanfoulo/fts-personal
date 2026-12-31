import assert from "node:assert/strict";
import test from "node:test";
import { createDemo } from "./data.ts";
import {
  cacheRemoteWorkspace, clearActiveOfflineWorkspace, markOfflineSynced,
  readActiveOfflineWorkspace, readOfflineWorkspace, saveOfflineChange,
} from "./offlineWorkspace.ts";

class MemoryStorage {
  private rows = new Map<string, string>();
  getItem(key: string) { return this.rows.get(key) ?? null; }
  setItem(key: string, value: string) { this.rows.set(key, value); }
  removeItem(key: string) { this.rows.delete(key); }
}

test("offline copies stay separated by account and sign-out hides the active copy", () => {
  globalThis.localStorage = new MemoryStorage() as Storage;
  const personal = createDemo();
  personal.preferences.name = "Personal";
  const demo = createDemo();
  demo.preferences.name = "Demo";
  cacheRemoteWorkspace("personal-user", "personal@example.com", personal, 4);
  cacheRemoteWorkspace("demo-user", "demo@example.com", demo, 2);
  assert.equal(readActiveOfflineWorkspace()?.data.preferences.name, "Demo");
  assert.equal(readOfflineWorkspace("personal-user")?.data.preferences.name, "Personal");
  clearActiveOfflineWorkspace();
  assert.equal(readActiveOfflineWorkspace(), null);
  assert.equal(readOfflineWorkspace("personal-user")?.revision, 4);
});

test("offline edits survive stale server snapshots and concurrent local edits", () => {
  globalThis.localStorage = new MemoryStorage() as Storage;
  const original = createDemo();
  cacheRemoteWorkspace("user", "user@example.com", original, 7);
  const first = structuredClone(original);
  first.preferences.name = "First edit";
  saveOfflineChange("user", "user@example.com", first, 7);
  cacheRemoteWorkspace("user", "user@example.com", original, 7);
  assert.equal(readOfflineWorkspace("user")?.data.preferences.name, "First edit");
  const second = structuredClone(first);
  second.preferences.name = "Second edit";
  saveOfflineChange("user", "user@example.com", second, 7);
  const remaining = markOfflineSynced("user", first, 8);
  assert.equal(remaining?.pending, true);
  assert.equal(remaining?.revision, 8);
  assert.equal(remaining?.data.preferences.name, "Second edit");
  assert.equal(markOfflineSynced("user", second, 9)?.pending, false);
  cacheRemoteWorkspace("user", "user@example.com", original, 7);
  assert.equal(readOfflineWorkspace("user")?.revision, 9);
});

test("a stale tab cannot replace a newer offline copy", () => {
  globalThis.localStorage = new MemoryStorage() as Storage;
  const original = createDemo();
  cacheRemoteWorkspace("user", "user@example.com", original, 2);
  const newer = structuredClone(original);
  newer.preferences.name = "Newer tab";
  saveOfflineChange("user", "user@example.com", newer, 2, original);
  const stale = structuredClone(original);
  stale.preferences.name = "Stale tab";
  assert.throws(() => saveOfflineChange("user", "user@example.com", stale, 2, original), /another tab/);
  assert.equal(readOfflineWorkspace("user")?.data.preferences.name, "Newer tab");
});
