import { config } from "./config.js";

export async function db(path, options = {}) {
  const cfg = config();
  const response = await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation",
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${await response.text()}`);
  if (response.status === 204) return null;
  return response.json();
}

// Supabase limita por defecto las respuestas REST a 1.000 filas, aunque se
// solicite un límite mayor. Recorremos las páginas para obtener el período
// completo sin perder los primeros meses del año.
export async function dbAll(path, pageSize = 1000) {
  const rows = [];
  const separator = path.includes("?") ? "&" : "?";
  for (let offset = 0; ; offset += pageSize) {
    const page = await db(`${path}${separator}limit=${pageSize}&offset=${offset}`, { method: "GET" });
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export async function upsert(table, rows, onConflict) {
  if (!rows.length) return [];
  return db(`${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: "POST",
    body: JSON.stringify(rows),
    prefer: "resolution=merge-duplicates,return=representation",
  });
}
