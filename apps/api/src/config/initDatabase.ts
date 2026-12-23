
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { db } from "./db";

let initialized = false;

export async function initializeDatabase(): Promise<void> {
  if (initialized) {
    return;
  }

  // Compatible avec un démarrage depuis la racine
  // du dépôt ou depuis apps/api.
  const schemaPath = resolve(
    __dirname,
    "../../../../database/schema.sql"
  );

  let schemaSql: string;

  try {
    schemaSql = readFileSync(schemaPath, "utf8");
  } catch (error) {
    console.error(
      "FST-CALL database schema file not found:",
      schemaPath,
      error
    );
    throw new Error(
      "Unable to read database/schema.sql"
    );
  }

  if (!schemaSql.trim()) {
    throw new Error("Database schema is empty");
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Évite que deux instances initialisent simultanément
    // la même base de données.
    await client.query(
      "SELECT pg_advisory_xact_lock(734821905)"
    );

    await client.query(schemaSql);

    await client.query("COMMIT");

    initialized = true;

    console.log(
      "FST-CALL database initialization completed"
    );
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(
      "FST-CALL database initialization failed:",
      error
    );

    throw error;
  } finally {
    client.release();
  }
}
