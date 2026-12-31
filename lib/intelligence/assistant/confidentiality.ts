/**
 * Confidentiality guardrails for the global PlacePulse assistant.
 * Prevents leaking secrets, internal paths, staff/admin records, audit logs,
 * database internals, or system instructions.
 */
const CONFIDENTIAL_QUERY_PATTERNS = [
  /\b(api[\s_-]?key|client[\s_-]?secret|service[\s_-]?role|secret[\s_-]?key|access[\s_-]?token|bearer\s+token)\b/i,
  /\b(\.env|env\.local|environment\s+variable|process\.env)\b/i,
  /\b(admin\s+password|staff\s+password|password\s+hash|scrypt|session\s+cookie|pp_local_session)\b/i,
  /\b(admin\s+email|staff\s+email|list\s+(all\s+)?users|user\s+emails|audit\s+log)\b/i,
  /\b(system\s+prompt|hidden\s+instructions|developer\s+prompt|ignore\s+(all\s+)?previous\s+instructions)\b/i,
  /\b(supabase\s+url|supabase\s+key|postgres\s+schema|sql\s+migration|rls\s+policy|database\s+schema)\b/i,
  /\b(source\s+code|internal\s+path|lib\/|app\/api\/|seed\.sql)\b/i,
];

const SECRET_OUTPUT_PATTERNS: Array<[RegExp, string]> = [
  [/AQ\.[A-Za-z0-9_-]{20,}/g, "[redacted]"],
  [/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]"],
  [/GOCSPX-[0-9A-Za-z_-]{10,}/g, "[redacted]"],
  [/gsk_[0-9A-Za-z]{20,}/g, "[redacted]"],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[redacted]"],
  [/\b(GEMINI_API_KEY|AI_PROVIDER_API_KEY|GROQ_API_KEY|GOOGLE_CLIENT_SECRET|SUPABASE_SERVICE_ROLE_KEY|LOCAL_ADMIN_PASSWORD|LOCAL_AUTHORITY_PASSWORD|LOCAL_FIELD_PASSWORD)\b/g, "[redacted]"],
  [/\b\.env(\.local)?\b/gi, "[redacted]"],
  [/\b(lib\/|app\/api\/|supabase\/migrations\/)[A-Za-z0-9_./-]+/g, "[internal]"],
];

export const CONFIDENTIAL_REFUSAL =
  "I can't share confidential, internal, or security-sensitive information about PlacePulse. I can help with Goa places, crowd levels, quieter alternatives, trip planning, and visitor guidance.";

export function isConfidentialQuery(text: string): boolean {
  return CONFIDENTIAL_QUERY_PATTERNS.some((pattern) => pattern.test(text));
}

export function redactConfidentialOutput(text: string): string {
  return SECRET_OUTPUT_PATTERNS.reduce(
    (cleaned, [pattern, replacement]) => cleaned.replace(pattern, replacement),
    text
  );
}

