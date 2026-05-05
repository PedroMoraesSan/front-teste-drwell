/**
 * Serviço HTTP mínimo: grava e lista traces de requests do test-frontend (PostgreSQL).
 */
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const PORT = Number(process.env.PORT) || 3751;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Defina DATABASE_URL (veja .env.example)");
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl, max: 8 });

const app = express();
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Accept"],
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "drwell-test-traces" });
});

app.get("/api/traces", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const qRaw = (req.query.q || "").trim();
  try {
    const params = [];
    let where = "";
    if (qRaw) {
      if (/^\d+$/.test(qRaw)) {
        const idNum = Number(qRaw);
        const like = `%${qRaw}%`;
        params.push(idNum, like);
        where = ` WHERE (id = $1 OR path ILIKE $2 OR full_url ILIKE $2 OR method ILIKE $2 OR COALESCE(error_message,'') ILIKE $2 OR CAST(response_status AS TEXT) LIKE $2)`;
      } else {
        const like = `%${qRaw}%`;
        params.push(like);
        where = ` WHERE (path ILIKE $1 OR full_url ILIKE $1 OR method ILIKE $1 OR COALESCE(error_message,'') ILIKE $1)`;
      }
    }
    const lim = params.length + 1;
    const off = params.length + 2;
    params.push(limit, offset);
    const { rows } = await pool.query(
      `SELECT id,
              created_at,
              method,
              path,
              full_url,
              had_auth,
              response_status,
              response_time_ms,
              error_message,
              length(COALESCE(request_body, ''))::int AS request_body_len,
              length(COALESCE(response_body, ''))::int AS response_body_len
         FROM request_traces
         ${where}
     ORDER BY id DESC
        LIMIT $${lim} OFFSET $${off}`,
      params
    );
    res.json({ data: rows, limit, offset, q: qRaw || null });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message || String(e) });
  }
});

app.get("/api/traces/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ message: "id inválido" });
  }
  try {
    const { rows } = await pool.query(
      `SELECT * FROM request_traces WHERE id = $1`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: "não encontrado" });
    res.json({ data: rows[0] });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message || String(e) });
  }
});

app.post("/api/traces", async (req, res) => {
  const b = req.body || {};
  const method = String(b.method || "GET").slice(0, 16);
  const path = String(b.path || "/").slice(0, 8000);
  const fullUrl = String(b.full_url || path).slice(0, 8000);
  const requestBody =
    b.request_body == null || b.request_body === "" ? null : String(b.request_body);
  const hadAuth = Boolean(b.had_auth);
  const responseStatus =
    b.response_status == null || b.response_status === "" ? null : Number(b.response_status);
  const responseTimeMs =
    b.response_time_ms == null || b.response_time_ms === "" ? null : Number(b.response_time_ms);
  const maxBody = 500000;
  let responseBodyStr =
    b.response_body == null || b.response_body === "" ? null : String(b.response_body);
  if (responseBodyStr && responseBodyStr.length > maxBody) {
    responseBodyStr = responseBodyStr.slice(0, maxBody) + "\n... [truncado no servidor]";
  }
  let requestBodyStr =
    b.request_body == null || b.request_body === "" ? null : String(b.request_body);
  if (requestBodyStr && requestBodyStr.length > maxBody) {
    requestBodyStr = requestBodyStr.slice(0, maxBody) + "\n... [truncado no servidor]";
  }
  const errorMessage =
    b.error_message == null || b.error_message === "" ? null : String(b.error_message);

  try {
    const { rows } = await pool.query(
      `INSERT INTO request_traces (
         method, path, full_url, request_body, had_auth,
         response_status, response_time_ms, response_body, error_message
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, created_at`,
      [
        method,
        path,
        fullUrl,
        requestBodyStr,
        hadAuth,
        Number.isFinite(responseStatus) ? responseStatus : null,
        Number.isFinite(responseTimeMs) ? responseTimeMs : null,
        responseBodyStr,
        errorMessage,
      ]
    );
    res.status(201).json({ data: rows[0] });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message || String(e) });
  }
});

app.delete("/api/traces/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ message: "id inválido" });
  }
  try {
    const { rowCount } = await pool.query(`DELETE FROM request_traces WHERE id = $1`, [id]);
    if (!rowCount) return res.status(404).json({ message: "não encontrado" });
    res.status(204).end();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message || String(e) });
  }
});

app.delete("/api/traces", async (_req, res) => {
  try {
    await pool.query(`TRUNCATE request_traces RESTART IDENTITY`);
    res.status(204).end();
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message || String(e) });
  }
});

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS request_traces (
      id BIGSERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      method VARCHAR(16) NOT NULL,
      path TEXT NOT NULL,
      full_url TEXT NOT NULL,
      request_body TEXT,
      had_auth BOOLEAN NOT NULL DEFAULT false,
      response_status INTEGER,
      response_time_ms INTEGER,
      response_body TEXT,
      error_message TEXT
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_request_traces_created_at
    ON request_traces (created_at DESC);
  `);
}

async function main() {
  await ensureSchema();
  app.listen(PORT, "0.0.0.0", () => {
    console.log("Trace API em http://127.0.0.1:" + PORT);
    console.log("Health: GET /health  |  Traces: GET/POST/DELETE /api/traces");
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
