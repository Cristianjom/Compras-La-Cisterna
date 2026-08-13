const API = "https://api.mercadopublico.cl/servicios/v1/publico";

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`ChileCompra ${response.status}: ${await response.text()}`);
  return response.json();
}

export async function daily(kind, date, buyerCode, ticket) {
  const resource = kind === "order" ? "ordenesdecompra" : "licitaciones";
  const params = new URLSearchParams({ fecha: date, CodigoOrganismo: String(buyerCode), ticket });
  const payload = await getJson(`${API}/${resource}.json?${params}`);
  return payload.Listado || payload.listado || [];
}

export async function detail(kind, code, ticket) {
  const resource = kind === "order" ? "ordenesdecompra" : "licitaciones";
  const params = new URLSearchParams({ codigo: code, ticket });
  const payload = await getJson(`${API}/${resource}.json?${params}`);
  const list = payload.Listado || payload.listado || [];
  return Array.isArray(list) ? list[0] : list;
}

export function get(obj, ...paths) {
  for (const path of paths) {
    let value = obj;
    for (const key of path.split(".")) value = value?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}
