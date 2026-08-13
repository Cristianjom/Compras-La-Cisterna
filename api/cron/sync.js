import { config } from "../_lib/config.js";
import { daily, detail } from "../_lib/chilecompra.js";
import { db, upsert } from "../_lib/supabase.js";
import { normalizeOrder, normalizeProcurement } from "../_lib/normalize.js";

const OPEN_ORDER = ["Enviada a Proveedor", "En proceso", "Pendiente de Recepcionar", "Recepcionada Parcialmente"];
const OPEN_PROC = ["Publicada", "Cerrada", "Suspendida"];
const ddmmyyyy = (date) => `${String(date.getUTCDate()).padStart(2,"0")}${String(date.getUTCMonth()+1).padStart(2,"0")}${date.getUTCFullYear()}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function current(table, code) {
  const rows = await db(`${table}?code=eq.${encodeURIComponent(code)}&select=*&limit=1`, { method: "GET" });
  return rows?.[0] || null;
}

async function recordChange(type, before, after) {
  if (!before || before.data_hash === after.data_hash) return false;
  const changed = {};
  for (const key of Object.keys(after)) if (before[key] !== after[key]) changed[key] = { from: before[key], to: after[key] };
  await db("entity_changes", { method: "POST", body: JSON.stringify({
    entity_type: type, entity_code: after.code,
    old_status: before.status, new_status: after.status,
    old_amount_clp: before.total_amount_clp ?? before.estimated_amount_clp,
    new_amount_clp: after.total_amount_clp ?? after.estimated_amount_clp,
    old_supplier_rut: before.supplier_rut, new_supplier_rut: after.supplier_rut,
    changed_fields: changed,
  }) });
  return true;
}

async function syncEntity(kind, code, cfg) {
  const raw = await detail(kind, code, cfg.chileCompraTicket);
  if (!raw) return { inserted: 0, updated: 0 };
  if (kind === "order") {
    const { row, supplier } = normalizeOrder(raw, cfg.buyerCode);
    if (supplier) await upsert("suppliers", [supplier], "rut");
    const before = await current("purchase_orders", row.code);
    const changed = await recordChange("purchase_order", before, row);
    await upsert("purchase_orders", [row], "code");
    return { inserted: before ? 0 : 1, updated: changed ? 1 : 0 };
  }
  const row = normalizeProcurement(raw, cfg.buyerCode);
  const before = await current("procurements", row.code);
  const changed = await recordChange("procurement", before, row);
  await upsert("procurements", [row], "code");
  return { inserted: before ? 0 : 1, updated: changed ? 1 : 0 };
}

export default async function handler(req, res) {
  const cfg = config();
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ error: "No autorizado" });
  if (!cfg.chileCompraTicket) return res.status(503).json({ error: "Falta CHILECOMPRA_TICKET" });
  const run = (await db("sync_runs", { method: "POST", body: JSON.stringify({ mode: "daily", metadata: { buyerCode: cfg.buyerCode } }) }))[0];
  let seen = 0, inserted = 0, updated = 0;
  const errors = [];
  try {
    const yesterday = new Date(Date.now() - 86400000);
    const candidates = [];
    for (const kind of ["order", "procurement"]) {
      try {
        const list = await daily(kind, ddmmyyyy(yesterday), cfg.buyerCode, cfg.chileCompraTicket);
        for (const item of list) candidates.push({ kind, code: item.Codigo || item.CodigoExterno || item.codigo });
      } catch (error) { errors.push(`${kind} diario: ${error.message}`); }
    }
    const openOrders = await db(`purchase_orders?status=in.(${OPEN_ORDER.map(encodeURIComponent).join(",")})&select=code&limit=2000`, { method: "GET" });
    const openProc = await db(`procurements?status=in.(${OPEN_PROC.map(encodeURIComponent).join(",")})&select=code&limit=2000`, { method: "GET" });
    for (const row of openOrders) candidates.push({ kind: "order", code: row.code });
    for (const row of openProc) candidates.push({ kind: "procurement", code: row.code });
    const unique = [...new Map(candidates.filter(x=>x.code).map(x=>[`${x.kind}:${x.code}`,x])).values()];
    for (const candidate of unique) {
      try {
        const result = await syncEntity(candidate.kind, candidate.code, cfg);
        seen++; inserted += result.inserted; updated += result.updated;
        await sleep(75);
      } catch (error) { errors.push(`${candidate.kind} ${candidate.code}: ${error.message}`); }
    }
    const status = errors.length ? "partial" : "success";
    await db(`sync_runs?id=eq.${run.id}`, { method: "PATCH", body: JSON.stringify({ finished_at: new Date().toISOString(), status, rows_seen: seen, rows_inserted: inserted, rows_updated: updated, error_message: errors.slice(0, 20).join("\n") || null }) });
    res.status(200).json({ status, seen, inserted, updated, errors: errors.length });
  } catch (error) {
    await db(`sync_runs?id=eq.${run.id}`, { method: "PATCH", body: JSON.stringify({ finished_at: new Date().toISOString(), status: "failed", rows_seen: seen, rows_inserted: inserted, rows_updated: updated, error_message: error.message }) });
    res.status(500).json({ error: error.message });
  }
}
