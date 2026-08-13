import { db } from "./_lib/supabase.js";

export default async function handler(req, res) {
  try {
    const year = Math.min(2100, Math.max(2007, Number(req.query?.year || new Date().getFullYear())));
    const from = `${year}-01-01T00:00:00Z`;
    const to = `${year + 1}-01-01T00:00:00Z`;
    const [orders, sync] = await Promise.all([
      db(`dashboard_orders?sent_at=gte.${encodeURIComponent(from)}&sent_at=lt.${encodeURIComponent(to)}&order=sent_at.desc&limit=10000`, { method: "GET" }),
      db("sync_runs?status=in.(success,partial)&order=finished_at.desc&limit=1", { method: "GET" }),
    ]);
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
    res.status(200).json({ year, orders, lastSync: sync?.[0] || null });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
