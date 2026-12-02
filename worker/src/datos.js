// Consultas de la historia (D1) que comparten la API HTTP y el MCP.

export const COMBUSTIBLES = ["GOA", "G95E5", "G98E5"];
const DIA = 24 * 60 * 60 * 1000;

export class ErrorPeticion extends Error {
  constructor(mensaje, estado = 400) {
    super(mensaje);
    this.estado = estado;
  }
}

function comprobarFecha(texto, nombre) {
  if (texto === null || texto === undefined || texto === "") return null;
  const fecha = new Date(texto + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(texto) ||
    Number.isNaN(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== texto
  ) {
    throw new ErrorPeticion(nombre + " debe ser una fecha real con esta forma: AAAA-MM-DD");
  }
  return texto;
}

export async function limites(env) {
  const fila = await env.DB.prepare(
    "SELECT MIN(fecha) AS desde, MAX(fecha) AS hasta FROM agregado_diario"
  ).first();
  if (!fila || !fila.hasta) throw new ErrorPeticion("la base todavía no tiene datos", 503);
  return fila;
}

export function rangoPedido(params, fila) {
  const hasta = comprobarFecha(params.get("hasta"), "hasta") || fila.hasta;
  let desde = comprobarFecha(params.get("desde"), "desde");
  if (!desde) {
    const fin = new Date(hasta + "T00:00:00Z").getTime() - 364 * DIA;
    desde = new Date(fin).toISOString().slice(0, 10);
  }
  if (desde > hasta) throw new ErrorPeticion("desde es posterior a hasta");
  return { desde, hasta };
}

function comprobarCombustible(texto) {
  const combustible = texto || "GOA";
  if (!COMBUSTIBLES.includes(combustible)) {
    throw new ErrorPeticion("combustible debe ser uno de " + COMBUSTIBLES.join(", "));
  }
  return combustible;
}

export async function evolucion(params, env) {
  const combustible = comprobarCombustible(params.get("combustible"));
  const provincia = (params.get("provincia") || "").trim();
  if (provincia && !/^\d{2}$/.test(provincia)) {
    throw new ErrorPeticion("provincia debe ser un código de dos dígitos, o vacío para España");
  }
  const { desde, hasta } = rangoPedido(params, await limites(env));

  const filas = provincia
    ? await env.DB.prepare(
        "SELECT fecha, medio, minimo, maximo, estaciones FROM agregado_diario " +
          "WHERE provincia = ? AND combustible = ? AND fecha BETWEEN ? AND ? ORDER BY fecha"
      ).bind(provincia, combustible, desde, hasta).all()
    // España entera: la media de cada día pesa por número de estaciones
    : await env.DB.prepare(
        "SELECT fecha, ROUND(SUM(medio * estaciones) / SUM(estaciones), 3) AS medio, " +
          "MIN(minimo) AS minimo, MAX(maximo) AS maximo, SUM(estaciones) AS estaciones " +
          "FROM agregado_diario WHERE combustible = ? AND fecha BETWEEN ? AND ? " +
          "GROUP BY fecha ORDER BY fecha"
      ).bind(combustible, desde, hasta).all();

  return {
    consulta: { combustible, provincia: provincia || null, desde, hasta },
    filas: filas.results,
  };
}

export async function comparativa(params, env) {
  const combustible = comprobarCombustible(params.get("combustible"));
  const { desde, hasta } = rangoPedido(params, await limites(env));
  const filas = await env.DB.prepare(
    "SELECT a.provincia AS codigo, COALESCE(p.nombre, a.provincia) AS nombre, " +
      "ROUND(SUM(a.medio * a.estaciones) / SUM(a.estaciones), 3) AS medio, " +
      "MIN(a.minimo) AS minimo, MAX(a.maximo) AS maximo, SUM(a.estaciones) AS estaciones " +
      "FROM agregado_diario a LEFT JOIN provincia p ON p.codigo = a.provincia " +
      "WHERE a.combustible = ? AND a.fecha BETWEEN ? AND ? " +
      "GROUP BY a.provincia ORDER BY medio ASC"
  ).bind(combustible, desde, hasta).all();
  return { consulta: { combustible, desde, hasta }, filas: filas.results };
}

export async function estado(env) {
  const filas = await env.DB.prepare(
    "SELECT combustible, MIN(fecha) AS primero, MAX(fecha) AS ultimo, " +
      "COUNT(*) AS filas, COUNT(DISTINCT fecha) AS dias FROM agregado_diario GROUP BY combustible"
  ).all();
  return { combustibles: filas.results };
}
