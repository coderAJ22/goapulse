export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

declare global {
  var __placepulseAuditLog: AuditEntry[] | undefined;
}

const MAX_AUDIT_ENTRIES = 250;

function getStore(): AuditEntry[] {
  if (!globalThis.__placepulseAuditLog) {
    globalThis.__placepulseAuditLog = [];
  }
  return globalThis.__placepulseAuditLog;
}

export function recordAuditEvent(entry: {
  actor: string;
  action: string;
  target: string;
  details: string;
}): void {
  const log = getStore();
  log.unshift({
    id: crypto.randomUUID(),
    actor: entry.actor,
    action: entry.action,
    target: entry.target,
    details: entry.details,
    created_at: new Date().toISOString(),
  });
  if (log.length > MAX_AUDIT_ENTRIES) {
    log.length = MAX_AUDIT_ENTRIES;
  }
}

export function getAuditEntries(): AuditEntry[] {
  return [...getStore()];
}

