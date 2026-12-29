import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { checkPassword, createUser, endSession, findSession, startSession } from "../lib/db/accounts.ts";
import { openDatabase, type Database } from "../lib/db/engine.ts";
import { adminClientFor, clientFor, prepare, type UserDb } from "../lib/db/local.ts";
import { DEMO_PASSWORD } from "../lib/intelligence/demo/seed-database.ts";

const GOA = "11111111-1111-1111-1111-111111111111";
const HUB = "22222222-2222-2222-2222-000000000001";
const folder = mkdtempSync(path.join(tmpdir(), "placepulse-test-"));
process.env.PLACEPULSE_DATA_DIR = folder;
delete process.env.DEMO_PASSWORD;

let database: Database;
let visitor: UserDb, tourist: UserDb, authority: UserDb, worker: UserDb;

async function as(name: string) {
  const user = await checkPassword(database, `${name}@placepulse.local`, DEMO_PASSWORD);
  assert.ok(user, `${name} can sign in`);
  return clientFor(database, user);
}

before(async () => {
  database = await prepare(await openDatabase());
  visitor = clientFor(database, null);
  [tourist, authority, worker] = [await as("tourist"), await as("authority"), await as("field")];
});
after(async () => {
  await database.close();
  rmSync(folder, { recursive: true, force: true });
});

const report = (reporter_id: string) => ({
  destination_id: GOA, zone_id: HUB, reporter_id, title: "Test", description: "Test", category: "waste", source: "manual",
});

test("visitors read public data but not incidents, tasks or profiles", async () => {
  assert.equal((await visitor.from("zones").select("*")).data?.length, 8);
  for (const table of ["incidents", "tasks", "profiles", "saved_itineraries"]) {
    assert.deepEqual((await visitor.from(table).select("*")).data, [], table);
  }
  assert.equal((await visitor.from("_migrations").select("*")).error?.code, "42501");
});

test("a tourist can report as themselves only, and sees only their own reports", async () => {
  const mine = await tourist.from("incidents").insert(report(tourist.user!.id)).select("*").single();
  assert.equal(mine.data?.status, "reported");
  assert.equal((await tourist.from("incidents").insert(report(authority.user!.id))).error?.code, "42501");
  assert.equal((await visitor.from("incidents").insert(report(tourist.user!.id))).error?.code, "42501");
  assert.equal((await tourist.from("incidents").select("*")).data?.length, 1);
  assert.ok((await authority.from("incidents").select("*")).data!.length > 30);
});

test("nobody can raise their own role", async () => {
  const id = tourist.user!.id;
  assert.equal((await tourist.from("profiles").update({ role: "admin" }).eq("id", id)).error?.code, "42501");
  assert.equal((await tourist.from("profiles").update({ full_name: "New name" }).eq("id", id).select("*").single()).data?.full_name, "New name");
});

test("a field worker sees only assigned tasks and cannot verify work", async () => {
  const { data } = await worker.from("tasks").select("*");
  assert.ok(data!.length > 0 && data!.every((t) => t.assigned_to === worker.user!.id));
  const open = data!.find((t) => t.status === "in_progress");
  assert.equal((await worker.from("tasks").update({ status: "verified" }).eq("id", open.id)).error?.code, "42501");
});

test("an update based on an old version of a row changes nothing", async () => {
  const { data: task } = await authority.from("tasks").select("*").eq("status", "pending").limit(1).single();
  const change = () =>
    authority.from("tasks").update({ priority: "low" }).eq("id", task.id).eq("updated_at", task.updated_at).select("*").maybeSingle();
  assert.equal((await change()).data?.priority, "low");
  assert.equal((await change()).data, null);
});

test("queries filter, count, sort and page", async () => {
  const page = await visitor.from("places").select("id,name", { count: "exact" }).order("name").range(2, 4);
  assert.equal(page.count, 16);
  assert.deepEqual(Object.keys(page.data![0]), ["id", "name"]);
  const all = (await visitor.from("places").select("name").order("name")).data!;
  assert.deepEqual(page.data!.map((p) => p.name), all.slice(2, 5).map((p) => p.name));
  assert.equal((await visitor.from("places").select("*").or("name.ilike.%baga%,description.ilike.%jeep%")).data?.length, 2);
  assert.deepEqual((await visitor.from("zones").select("*").in("id", [])).data, []);
  const closed = (await authority.from("incidents").select("status").not("status", "in", "(resolved,dismissed)")).data!;
  assert.ok(closed.length > 0 && closed.every((i) => i.status !== "resolved"));
  assert.equal((await visitor.from("zones").select("*").eq("id", "not-an-id")).error?.code, "22P02");
  assert.equal((await visitor.from("zones").select("*").eq("slug", "none").single()).error?.code, "PGRST116");
});

test("values are never treated as SQL, and column names are checked", async () => {
  const nasty = "x'; drop table public.zones; --";
  assert.deepEqual((await visitor.from("zones").select("*").eq("slug", nasty)).data, []);
  assert.equal((await visitor.from("zones").select("*")).data?.length, 8);
  assert.throws(() => visitor.from("zones").select("id; drop table zones"));
  assert.ok((await adminClientFor(database).from("zones").delete()).error, "a delete without a filter is refused");
});

test("accounts: hashed passwords, unique emails, sessions that end", async () => {
  const user = await createUser(database, { email: " New@Example.com ", password: "secret-1" });
  assert.equal(user.email, "new@example.com");
  await assert.rejects(createUser(database, { email: "new@example.com", password: "other-1" }), { code: "23505" });
  assert.equal(await checkPassword(database, "new@example.com", "wrong"), null);
  assert.equal(await checkPassword(database, "nobody@example.com", "secret-1"), null);
  assert.equal((await clientFor(database, user).from("profiles").select("role").single()).data?.role, "tourist");
  const { rows } = await database.query<{ password_hash: string }>("select password_hash from auth.users where id = $1", [user.id]);
  assert.ok(!rows[0].password_hash.includes("secret-1"));

  const token = await startSession(database, user.id);
  assert.deepEqual(await findSession(database, token), user);
  assert.equal(await findSession(database, `${token}x`), null);
  await endSession(database, token);
  assert.equal(await findSession(database, token), null);
});

test("evidence photos open only for their owner and the authority", async () => {
  const name = `${worker.user!.id}/99999999-9999-9999-9999-000000000003/photo.png`;
  const bytes = new Uint8Array([1, 2, 3]);
  await worker.files.save("task-evidence", name, "image/png", bytes);
  assert.deepEqual([...(await worker.files.read("task-evidence", name))!.bytes], [1, 2, 3]);
  assert.ok(await authority.files.read("task-evidence", name));
  assert.equal(await tourist.files.read("task-evidence", name), null);
  assert.equal(await visitor.files.read("task-evidence", name), null);
  await assert.rejects(tourist.files.save("task-evidence", `${tourist.user!.id}/a/b.png`, "image/png", bytes));
  await assert.rejects(worker.files.save("task-evidence", "../../escape.png", "image/png", bytes));
});
