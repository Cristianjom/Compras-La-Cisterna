import crypto from "node:crypto";
import { get } from "./chilecompra.js";

const text = (value, max = 2000) => value == null ? null : String(value).trim().slice(0, max) || null;
const number = (value) => {
  if (value == null || value === "") return null;
  const normalized = typeof value === "string" && value.includes(",")
    ? value.replaceAll(".", "").replace(",", ".") : value;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};
const iso = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? null : parsed.toISOString();
};
export const hash = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function normalizeOrder(raw, buyerCode) {
  const supplier = get(raw, "Proveedor", "Proveedor.Nombre", "Proveedor.RazonSocial");
  const supplierRut = text(get(raw, "Proveedor.RutSucursal", "Proveedor.Rut", "Proveedor.RUT"), 30);
  const code = text(get(raw, "Codigo", "codigoOC"), 60);
  const row = {
    code, buyer_code: buyerCode,
    sent_at: iso(get(raw, "Fechas.FechaEnvio", "FechaEnvioOC", "Fechas.FechaCreacion")),
    name: text(get(raw, "Nombre", "NombreOC"), 500),
    description: text(get(raw, "Descripcion", "DescripcionOC"), 1500),
    status: text(get(raw, "Estado", "EstadoOC", "CodigoEstado"), 120) || "Sin estado",
    mechanism: text(get(raw, "Tipo", "ProcedenciaOC", "TipoOC"), 120),
    currency: text(get(raw, "Moneda", "MonedaOC"), 10),
    net_amount_clp: number(get(raw, "TotalNeto", "MontoNetoOC", "MontoNetoOC_CLP")),
    total_amount_clp: number(get(raw, "Total", "MontoTotalOC", "MontoTotal")),
    purchasing_unit: text(get(raw, "Comprador.NombreUnidad", "UnidadCompra"), 200),
    supplier_rut: supplierRut,
    category_l1: text(get(raw, "RubroN1"), 300),
    source_updated_at: new Date().toISOString(), last_seen_at: new Date().toISOString(),
    source_url: `https://api.mercadopublico.cl/servicios/v1/publico/ordenesdecompra.json?codigo=${encodeURIComponent(code)}`,
  };
  row.data_hash = hash({ ...row, source_updated_at: undefined, last_seen_at: undefined });
  return { row, supplier: supplierRut ? { rut: supplierRut, name: text(supplier, 300) || "Sin proveedor", updated_at: new Date().toISOString() } : null };
}

export function normalizeProcurement(raw, buyerCode) {
  const code = text(get(raw, "CodigoExterno", "Codigo", "codigo"), 60);
  const row = {
    code, buyer_code: buyerCode,
    name: text(get(raw, "Nombre"), 500), description: text(get(raw, "Descripcion"), 1500),
    status: text(get(raw, "Estado", "CodigoEstado"), 120) || "Sin estado",
    procurement_type: text(get(raw, "Tipo", "CodigoTipo"), 120),
    published_at: iso(get(raw, "Fechas.FechaPublicacion", "FechaPublicacion")),
    closes_at: iso(get(raw, "Fechas.FechaCierre", "FechaCierre")),
    awarded_at: iso(get(raw, "Fechas.FechaAdjudicacion", "FechaAdjudicacion")),
    estimated_amount_clp: number(get(raw, "MontoEstimado", "Adjudicacion.Monto")),
    purchasing_unit: text(get(raw, "Comprador.NombreUnidad", "UnidadCompra"), 200),
    supplier_rut: text(get(raw, "Adjudicacion.RutProveedor", "Proveedor.Rut"), 30),
    last_seen_at: new Date().toISOString(),
    source_url: `https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?codigo=${encodeURIComponent(code)}`,
  };
  row.data_hash = hash({ ...row, last_seen_at: undefined });
  return row;
}
