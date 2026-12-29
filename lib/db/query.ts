import type { Sql } from "./engine.ts";

/**
 * Small query builder over the local database. Every query runs as the caller's
 * database role, so the row level security policies in database/migrations apply.
 */
export interface DbError {
  message: string;
  code?: string;
}
export type DbResult<T> =
  | { data: T; error: null; count: number | null }
  | { data: null; error: DbError; count: null };

/** Runs work in one transaction with the right role already set. */
export type Runner = <T>(work: (sql: Sql) => Promise<T>) => Promise<T>;

type Row = Record<string, unknown>;
type CountOption = { count?: "exact"; head?: boolean };

const OPERATORS: Record<string, string> = {
  eq: "=",
  neq: "<>",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
  ilike: "ilike",
};

function identifier(name: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Invalid column or table name: ${name}`);
  return `"${name}"`;
}

const columnList = (columns: string) =>
  columns.trim() === "*" ? "*" : columns.split(",").map((c) => identifier(c.trim())).join(", ");

/** Columns present in any row. `undefined` means "not supplied", as in JSON. */
function suppliedColumns(rows: Row[]): string[] {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => r[k] !== undefined)))];
  if (names.length === 0) throw new Error("No values to save.");
  return names;
}

function toDbError(error: unknown): DbError {
  const { message, code } = error as { message?: string; code?: string };
  return { message: message ?? String(error), code };
}

// Rows are untyped until the caller names a type through returns, single or maybeSingle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class Query<T = any[]> implements PromiseLike<DbResult<T>> {
  private readonly runner: Runner;
  private readonly table: string;
  private action: "select" | "insert" | "update" | "delete" = "select";
  private columns: string | null = null;
  private rows: Row[] = [];
  private conflict: string | null = null;
  private filters: Array<(bind: (value: unknown) => string) => string> = [];
  private orders: string[] = [];
  private limitTo: number | null = null;
  private offset = 0;
  private counting = false;
  private headOnly = false;
  private expect: "many" | "one" | "maybe" = "many";

  constructor(runner: Runner, table: string) {
    this.runner = runner;
    this.table = `public.${identifier(table)}`;
  }

  select(columns = "*", options: CountOption = {}): this {
    this.columns = columnList(columns);
    this.counting ||= options.count === "exact";
    this.headOnly = options.head === true;
    return this;
  }
  insert(values: object | object[]): this {
    this.action = "insert";
    this.rows = (Array.isArray(values) ? values : [values]) as Row[];
    return this;
  }
  upsert(values: object | object[], options: { onConflict: string }): this {
    this.conflict = identifier(options.onConflict);
    return this.insert(values);
  }
  update(values: object): this {
    this.action = "update";
    this.rows = [values as Row];
    return this;
  }
  delete(options: CountOption = {}): this {
    this.action = "delete";
    this.counting = options.count === "exact";
    return this;
  }

  private compare(column: string, operator: string, value: unknown): this {
    const name = `t.${identifier(column)}`;
    this.filters.push((bind) => `${name} ${OPERATORS[operator]} ${bind(value)}`);
    return this;
  }
  eq(column: string, value: unknown): this {
    return this.compare(column, "eq", value);
  }
  neq(column: string, value: unknown): this {
    return this.compare(column, "neq", value);
  }
  gte(column: string, value: unknown): this {
    return this.compare(column, "gte", value);
  }
  lte(column: string, value: unknown): this {
    return this.compare(column, "lte", value);
  }
  match(values: Row): this {
    for (const [column, value] of Object.entries(values)) this.eq(column, value);
    return this;
  }
  is(column: string, value: null | boolean): this {
    this.filters.push(() => `t.${identifier(column)} is ${value === null ? "null" : String(value === true)}`);
    return this;
  }
  in(column: string, values: readonly unknown[]): this {
    this.filters.push((bind) =>
      values.length === 0 ? "false" : `t.${identifier(column)} in (${values.map(bind).join(", ")})`
    );
    return this;
  }
  /** Only the `not in` form is supported, written as `(a,b)`. */
  not(column: string, operator: "in", list: string): this {
    if (operator !== "in") throw new Error(`Unsupported filter: not ${String(operator)}`);
    const values = list.replace(/^\(|\)$/g, "").split(",");
    this.filters.push((bind) => `t.${identifier(column)} not in (${values.map(bind).join(", ")})`);
    return this;
  }
  /** Comma-separated `column.operator.value` conditions, at least one of which must hold. */
  or(conditions: string): this {
    const parts = conditions.split(",").map((condition) => {
      const [column, operator, ...rest] = condition.split(".");
      const value = rest.join(".");
      const name = `t.${identifier(column)}`;
      if (operator === "is" && value === "null") return () => `${name} is null`;
      if (!OPERATORS[operator]) throw new Error(`Unsupported filter: ${condition}`);
      return (bind: (v: unknown) => string) => `${name} ${OPERATORS[operator]} ${bind(value)}`;
    });
    this.filters.push((bind) => `(${parts.map((part) => part(bind)).join(" or ")})`);
    return this;
  }

  order(column: string, options: { ascending?: boolean } = {}): this {
    this.orders.push(`t.${identifier(column)} ${options.ascending === false ? "desc" : "asc"}`);
    return this;
  }
  limit(count: number): this {
    this.limitTo = Math.trunc(count);
    return this;
  }
  /** Both ends are included. */
  range(from: number, to: number): this {
    this.offset = Math.trunc(from);
    return this.limit(to - from + 1);
  }

  returns<R>(): Query<R> {
    return this as unknown as Query<R>;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  single<R = any>(): Query<R> {
    this.expect = "one";
    return this as unknown as Query<R>;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  maybeSingle<R = any>(): Query<R | null> {
    this.expect = "maybe";
    return this as unknown as Query<R | null>;
  }

  private write(bind: (value: unknown) => string, where: string): string {
    if (this.action === "insert") {
      const names = suppliedColumns(this.rows).map(identifier);
      const update = this.conflict
        ? ` on conflict (${this.conflict}) do update set ${names.map((n) => `${n} = excluded.${n}`).join(", ")}`
        : "";
      return (
        `insert into ${this.table} as t (${names.join(", ")}) select ${names.join(", ")} ` +
        `from json_populate_recordset(null::${this.table}, ${bind(JSON.stringify(this.rows))}::json)${update}`
      );
    }
    if (this.filters.length === 0) throw new Error(`Refusing to ${this.action} every row in ${this.table}.`);
    if (this.action === "delete") return `delete from ${this.table} as t${where}`;
    const names = suppliedColumns(this.rows).map(identifier);
    const values = bind(JSON.stringify(this.rows[0]));
    return (
      `update ${this.table} as t set ${names.map((n) => `${n} = v.${n}`).join(", ")} ` +
      `from json_populate_record(null::${this.table}, ${values}::json) as v${where}`
    );
  }

  private async execute(): Promise<DbResult<T>> {
    const { rows, count } = await this.runner(async (sql) => {
      const params: unknown[] = [];
      const bind = (value: unknown) => `$${params.push(value)}`;
      const conditions = this.filters.map((filter) => filter(bind));
      const where = conditions.length > 0 ? ` where ${conditions.join(" and ")}` : "";
      // Reading rows as JSON keeps timestamps as exact text. A JavaScript Date would drop the
      // microseconds and break the "has this row changed?" checks on updated_at.
      const asJson = (source: string) => `select coalesce(json_agg(row_to_json(r)), '[]'::json) as rows from (${source}) r`;

      if (this.action === "select") {
        const from = ` from ${this.table} as t${where}`;
        const total = this.counting
          ? (await sql.query<{ n: number }>(`select count(*)::int as n${from}`, params)).rows[0].n
          : null;
        if (this.headOnly) return { rows: [], count: total };
        const order = this.orders.length > 0 ? ` order by ${this.orders.join(", ")}` : "";
        const page = (this.limitTo === null ? "" : ` limit ${this.limitTo}`) + (this.offset ? ` offset ${this.offset}` : "");
        const result = await sql.query<{ rows: Row[] }>(asJson(`select ${this.columns ?? "*"}${from}${order}${page}`), params);
        return { rows: result.rows[0].rows, count: total };
      }

      const statement = this.write(bind, where);
      // Without select(), rows are not read back, so a caller may write rows it is not allowed to read.
      if (this.columns === null) {
        const { affectedRows } = await sql.query(statement, params);
        return { rows: null, count: this.counting ? (affectedRows ?? 0) : null };
      }
      const result = await sql.query<{ rows: Row[] }>(
        `with changed as (${statement} returning t.*) ${asJson(`select ${this.columns} from changed`)}`,
        params
      );
      const saved = result.rows[0].rows;
      return { rows: saved, count: this.counting ? saved.length : null };
    });

    if (this.expect === "many" || rows === null) return { data: rows as T, error: null, count };
    if (rows.length > 1 || (rows.length === 0 && this.expect === "one")) {
      return { data: null, error: { code: "PGRST116", message: `Expected one row, found ${rows.length}.` }, count: null };
    }
    return { data: (rows[0] ?? null) as T, error: null, count };
  }

  then<A = DbResult<T>, B = never>(
    resolve?: ((value: DbResult<T>) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return this.execute()
      .catch((error): DbResult<T> => ({ data: null, error: toDbError(error), count: null }))
      .then(resolve, reject);
  }
}

export interface DbClient {
  from(table: string): Query;
}

export const createClient = (runner: Runner): DbClient => ({ from: (table) => new Query(runner, table) });
