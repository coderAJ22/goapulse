/**
 * Reads database/seed.sql so the Explore fallback and the tests use the team's own data instead
 * of a second copy. Supports only the SQL that file uses, and throws on anything
 * else rather than guessing.
 */
export type SeedValue = string | number | boolean | null | string[] | Record<string, unknown>;
export type SeedRow = Record<string, SeedValue>;
export interface SeedTable {
  table: string;
  rows: SeedRow[];
}

const UNIT_MS: Record<string, number> = { minute: 60_000, hour: 3_600_000, day: 86_400_000 };

function parseInterval(text: string): number {
  const parts = [...text.matchAll(/(\d+)\s+(minute|hour|day)s?/g)];
  const leftover = text.replace(/(\d+)\s+(minute|hour|day)s?/g, "").trim();
  if (parts.length === 0 || leftover) throw new Error(`Unsupported interval: ${text}`);
  return parts.reduce((ms, [, amount, unit]) => ms + Number(amount) * UNIT_MS[unit], 0);
}

class Reader {
  private readonly sql: string;
  private readonly now: Date;
  position = 0;

  constructor(sql: string, now: Date) {
    this.sql = sql;
    this.now = now;
  }

  private skipSpace() {
    const gap = /(?:\s+|--[^\n]*)*/y;
    gap.lastIndex = this.position;
    gap.exec(this.sql);
    this.position = gap.lastIndex;
  }

  match(pattern: RegExp): RegExpExecArray | null {
    this.skipSpace();
    const sticky = new RegExp(pattern.source, "iy");
    sticky.lastIndex = this.position;
    const found = sticky.exec(this.sql);
    if (found) this.position = sticky.lastIndex;
    return found;
  }

  expect(pattern: RegExp): RegExpExecArray {
    const found = this.match(pattern);
    if (!found) {
      throw new Error(`Unsupported seed SQL near: ${this.sql.slice(this.position, this.position + 60)}`);
    }
    return found;
  }

  get done(): boolean {
    this.skipSpace();
    return this.position >= this.sql.length;
  }

  private string(): string {
    return this.expect(/'((?:[^']|'')*)'/)[1].replaceAll("''", "'");
  }

  value(): SeedValue {
    if (this.match(/null\b/)) return null;
    if (this.match(/true\b/)) return true;
    if (this.match(/false\b/)) return false;
    const number = this.match(/-?\d+(?:\.\d+)?/);
    if (number) return Number(number[0]);
    if (this.match(/timezone\(\s*'utc'\s*,\s*now\(\)\s*\)/)) {
      const sign = this.match(/[+-]/)?.[0];
      if (!sign) return this.now.toISOString();
      this.expect(/interval\b/);
      const offset = parseInterval(this.string()) * (sign === "-" ? -1 : 1);
      return new Date(this.now.getTime() + offset).toISOString();
    }
    if (this.match(/array\s*\[/)) {
      const items: string[] = [];
      if (this.match(/\]/)) return items;
      do items.push(this.string());
      while (this.match(/,/));
      this.expect(/\]/);
      return items;
    }
    const text = this.string();
    return this.match(/::jsonb\b/) ? (JSON.parse(text) as Record<string, unknown>) : text;
  }
}

export function parseSeed(sql: string, now: Date): SeedTable[] {
  const reader = new Reader(sql, now);
  const tables: SeedTable[] = [];
  while (!reader.done) {
    const table = reader.expect(/insert\s+into\s+public\.(\w+)/)[1];
    const columns = reader
      .expect(/\(([^)]*)\)/)[1]
      .split(",")
      .map((c) => c.trim());
    reader.expect(/values\b/);
    const rows: SeedRow[] = [];
    do {
      reader.expect(/\(/);
      const values: SeedValue[] = [];
      do values.push(reader.value());
      while (reader.match(/,/));
      reader.expect(/\)/);
      if (values.length !== columns.length) {
        throw new Error(`${table}: expected ${columns.length} values, found ${values.length}`);
      }
      rows.push(Object.fromEntries(columns.map((c, i) => [c, values[i]])));
    } while (reader.match(/,/));
    reader.match(/on\s+conflict\s*\([^)]*\)\s*do\s+nothing/);
    reader.expect(/;/);
    tables.push({ table, rows });
  }
  return tables;
}
