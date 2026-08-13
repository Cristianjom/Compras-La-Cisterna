export function config() {
  const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Faltan variables: ${missing.join(", ")}`);
  return {
    supabaseUrl: process.env.SUPABASE_URL.replace(/\/$/, ""),
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    chileCompraTicket: process.env.CHILECOMPRA_TICKET || "",
    buyerCode: Number(process.env.BUYER_CODE || 100488),
  };
}
