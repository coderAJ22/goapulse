/** Runs once when the server starts, before it answers any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Opening the database during a page render breaks that page in `next dev`,
    // because React cannot copy the database's WebAssembly memory.
    const { getDatabase } = await import("./lib/db/local");
    await getDatabase().catch((error) => console.error("[db] Could not open the local database.", error));
  }
}
