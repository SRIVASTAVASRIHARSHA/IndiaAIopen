import { DatabaseSync } from "node:sqlite";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import pg from "pg";

export function codec(secret) {
  const key = createHash("sha256").update(secret).digest();
  return {
    encode(data) {
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key, iv);
      const body = Buffer.concat([
        cipher.update(JSON.stringify(data)),
        cipher.final(),
      ]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
    },
    decode(raw) {
      const bytes = Buffer.from(raw, "base64");
      const cipher = createDecipheriv(
        "aes-256-gcm",
        key,
        bytes.subarray(0, 12),
      );
      cipher.setAuthTag(bytes.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([
          cipher.update(bytes.subarray(28)),
          cipher.final(),
        ]).toString(),
      );
    },
  };
}

export async function storage(env) {
  const cloud = !!env.DATABASE_URL;
  if ((cloud || env.RENDER) && !env.DATA_SECRET)
    throw Error("DATA_SECRET required");
  const codecImpl = env.DATA_SECRET
    ? codec(env.DATA_SECRET)
    : { encode: JSON.stringify, decode: JSON.parse };
  const db = cloud
    ? new pg.Pool({ connectionString: env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000, query_timeout: 10000 })
    : new DatabaseSync(env.DB_PATH || "desk.sqlite");
  const schema =
    "CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, ref TEXT UNIQUE, payload TEXT NOT NULL)";
  const update = " ON CONFLICT(id) DO UPDATE SET payload=excluded.payload";
  try {
    if (cloud) {
      db.on("error", () => console.error("Database disconnected"));
      await db.query(schema);
    } else db.exec("PRAGMA journal_mode=WAL; " + schema);
    const sql = "SELECT * FROM cases";
    const rows = cloud ? (await db.query(sql)).rows : db.prepare(sql).all();
    const put = cloud
      ? null
      : db.prepare("INSERT INTO cases VALUES(?,?,?)" + update);
    const entries = rows.map((r) => ({
      ref: r.ref,
      data: codecImpl.decode(r.payload),
    }));
    return {
      entries,
      async check() {
        if (cloud) await db.query("SELECT 1 FROM cases LIMIT 1");
        else db.prepare("SELECT 1 FROM cases LIMIT 1").get();
      },
      async write(id, ref, data) {
        const args = [id, ref, codecImpl.encode(data)];
        if (cloud)
          await db.query("INSERT INTO cases VALUES($1,$2,$3)" + update, args);
        else put.run(...args);
      },
    };
  } catch (error) {
    if (cloud) await db.end().catch(()=>{});
    throw error;
  }
}
