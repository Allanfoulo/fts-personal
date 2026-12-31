import { isDatabase, type Database } from "./data.ts";

export type OfflineWorkspace = {
  userId: string;
  identifier: string;
  data: Database;
  revision: number;
  pending: boolean;
  updatedAt: number;
};

const deployment = import.meta.env?.VITE_CONVEX_URL || "local";
const prefix = `fts-personal-offline-v1:${encodeURIComponent(deployment)}:`;
const activeKey = `${prefix}active`;
const workspaceKey = (userId: string) => `${prefix}workspace:${userId}`;

function parseWorkspace(value: string | null): OfflineWorkspace | null {
  if (!value) return null;
  try {
    const row: unknown = JSON.parse(value);
    if (!row || typeof row !== "object") return null;
    const candidate = row as Partial<OfflineWorkspace>;
    if (typeof candidate.userId !== "string" || typeof candidate.identifier !== "string" ||
      !isDatabase(candidate.data) || !Number.isSafeInteger(candidate.revision) ||
      (candidate.revision ?? -1) < 0 || typeof candidate.pending !== "boolean" ||
      typeof candidate.updatedAt !== "number") return null;
    return candidate as OfflineWorkspace;
  } catch { return null; }
}

export function readOfflineWorkspace(userId: string): OfflineWorkspace | null {
  try { return parseWorkspace(localStorage.getItem(workspaceKey(userId))); }
  catch { return null; }
}

export function readActiveOfflineWorkspace(): OfflineWorkspace | null {
  try {
    const userId = localStorage.getItem(activeKey);
    return userId ? readOfflineWorkspace(userId) : null;
  } catch { return null; }
}

export function clearActiveOfflineWorkspace(): void {
  try { localStorage.removeItem(activeKey); } catch { /* Browser storage may be unavailable. */ }
}

function writeWorkspace(row: OfflineWorkspace): OfflineWorkspace {
  localStorage.setItem(workspaceKey(row.userId), JSON.stringify(row));
  localStorage.setItem(activeKey, row.userId);
  return row;
}

export function cacheRemoteWorkspace(userId: string, identifier: string, data: Database, revision: number): OfflineWorkspace {
  const existing = readOfflineWorkspace(userId);
  if (existing?.pending || (existing && existing.revision > revision)) {
    localStorage.setItem(activeKey, userId);
    return existing;
  }
  return writeWorkspace({ userId, identifier, data, revision, pending: false, updatedAt: Date.now() });
}

export function saveOfflineChange(userId: string, identifier: string, data: Database, revision: number, expectedData?: Database): OfflineWorkspace {
  const existing = readOfflineWorkspace(userId);
  if (existing && expectedData && JSON.stringify(existing.data) !== JSON.stringify(expectedData)) {
    throw new Error("This workspace changed in another tab. Export a backup before editing further.");
  }
  return writeWorkspace({
    userId, identifier, data, revision: existing?.pending ? existing.revision : revision,
    pending: true, updatedAt: Date.now(),
  });
}

export function markOfflineSynced(userId: string, sentData: Database, revision: number): OfflineWorkspace | null {
  const current = readOfflineWorkspace(userId);
  if (!current) return null;
  const pending = JSON.stringify(current.data) !== JSON.stringify(sentData);
  return writeWorkspace({ ...current, revision, pending, updatedAt: Date.now() });
}
