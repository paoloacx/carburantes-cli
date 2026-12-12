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

// Lo que abarca la historia, sin recorrer la tabla grande: la fila de meta la
// mantienen al día la carga y el cron. Solo si falta (base recién creada) se
// mira la tabla entera una vez.
export async function resumen(env) {
  const fila = await env.DB.prepare(
    "SELECT desde, hasta, filas FROM meta WHERE clave = 'agregado'"
  ).first();
  if (fila && fila.hasta) return fila;
  const barrido = await env.DB.prepare(
    "SELECT MIN(fecha) AS desde, MAX(fecha) AS hasta, COUNT(*) AS filas FROM agregado_diario"
  ).first();
  return barrido && barrido.hasta ? barrido : null;
}

export async function limites(env) {
  const fila = await resumen(env);
  if (!fila) throw new ErrorPeticion("todavía no hay datos disponibles", 503);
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

  // España entera sale de la tabla ya sumada: la media de cada día pesa por
  // número de estaciones y ahí ya viene hecha.
  const filas = provincia
    ? await env.DB.prepare(
        "SELECT fecha, medio, minimo, maximo, estaciones FROM agregado_diario " +
          "WHERE provincia = ? AND combustible = ? AND fecha BETWEEN ? AND ? ORDER BY fecha"
      ).bind(provincia, combustible, desde, hasta).all()
    : await env.DB.prepare(
        "SELECT fecha, medio, minimo, maximo, estaciones FROM nacional_dia " +
          "WHERE combustible = ? AND fecha BETWEEN ? AND ? ORDER BY fecha"
      ).bind(combustible, desde, hasta).all();

  return {
    consulta: { combustible, provincia: provincia || null, desde, hasta },
    filas: filas.results,
  };
}

export async function comparativa(params, env) {
  const combustible = comprobarCombustible(params.get("combustible"));
  const { desde, hasta } = rangoPedido(params, await limites(env));
  // Se agrupa por meses completos: la tabla mensual tiene 12 filas por
  // provincia y año en vez de 365, y un rango que empieza a mitad de mes se
  // lleva el mes entero.
  const meses = { desde: desde.slice(0, 7), hasta: hasta.slice(0, 7) };
  const filas = await env.DB.prepare(
    "SELECT a.provincia AS codigo, COALESCE(p.nombre, a.provincia) AS nombre, " +
      "ROUND(SUM(a.medio * a.estaciones) / SUM(a.estaciones), 3) AS medio, " +
      "MIN(a.minimo) AS minimo, MAX(a.maximo) AS maximo, SUM(a.estaciones) AS estaciones " +
      "FROM provincia_mes a LEFT JOIN provincia p ON p.codigo = a.provincia " +
      "WHERE a.combustible = ? AND a.mes BETWEEN ? AND ? " +
      "GROUP BY a.provincia ORDER BY medio ASC"
  ).bind(combustible, meses.desde, meses.hasta).all();
  return { consulta: { combustible, desde, hasta, meses }, filas: filas.results };
}

export async function estado(env) {
  const fila = await limites(env);
  return { desde: fila.desde, hasta: fila.hasta, filas: fila.filas, combustibles: COMBUSTIBLES };
}
