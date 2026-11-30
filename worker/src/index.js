// Worker de solo lectura para las gráficas de carburantes, más el cron diario
// que agrega el día cerrado. Todo con D1 del plan gratuito de Cloudflare.

import { PAGINA } from "./pagina.js";

const MINISTERIO = "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes";
const COMBUSTIBLES = ["GOA", "G95E5", "G98E5"];
const PROVINCIAS = [
  "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16",
  "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32",
  "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48",
  "49", "50", "51", "52",
];
const CAMPOS = [
  ["GOA", "Precio Gasoleo A"],
  ["G95E5", "Precio Gasolina 95 E5"],
  ["G98E5", "Precio Gasolina 98 E5"],
];
const DIA = 24 * 60 * 60 * 1000;
const FRANJA_CRON = 15 * 60 * 1000;

class ErrorPeticion extends Error {
  constructor(mensaje, estado = 400) {
    super(mensaje);
    this.estado = estado;
  }
}

function respuesta(datos, estado = 200) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
    },
  });
}

function comprobarFecha(texto, nombre) {
  if (texto === null || texto === "") return null;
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

async function limites(env) {
  const fila = await env.DB.prepare(
    "SELECT MIN(fecha) AS desde, MAX(fecha) AS hasta FROM agregado_diario"
  ).first();
  if (!fila || !fila.hasta) throw new ErrorPeticion("la base todavía no tiene datos", 503);
  return fila;
}

function rangoPedido(url, fila) {
  const hasta = comprobarFecha(url.searchParams.get("hasta"), "hasta") || fila.hasta;
  let desde = comprobarFecha(url.searchParams.get("desde"), "desde");
  if (!desde) {
    const fin = new Date(hasta + "T00:00:00Z").getTime() - 364 * DIA;
    desde = new Date(fin).toISOString().slice(0, 10);
  }
  if (desde > hasta) throw new ErrorPeticion("desde es posterior a hasta");
  return { desde, hasta };
}

async function evolucion(url, env) {
  const combustible = url.searchParams.get("combustible") || "GOA";
  if (!COMBUSTIBLES.includes(combustible)) {
    throw new ErrorPeticion("combustible debe ser uno de " + COMBUSTIBLES.join(", "));
  }
  const provincia = (url.searchParams.get("provincia") || "").trim();
  if (provincia && !/^\d{2}$/.test(provincia)) {
    throw new ErrorPeticion("provincia debe ser un código de dos dígitos, o vacío para España");
  }
  const { desde, hasta } = rangoPedido(url, await limites(env));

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

async function comparativa(url, env) {
  const combustible = url.searchParams.get("combustible") || "GOA";
  if (!COMBUSTIBLES.includes(combustible)) {
    throw new ErrorPeticion("combustible debe ser uno de " + COMBUSTIBLES.join(", "));
  }
  const { desde, hasta } = rangoPedido(url, await limites(env));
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

async function estado(env) {
  const filas = await env.DB.prepare(
    "SELECT combustible, MIN(fecha) AS primero, MAX(fecha) AS ultimo, " +
      "COUNT(*) AS filas, COUNT(DISTINCT fecha) AS dias FROM agregado_diario GROUP BY combustible"
  ).all();
  return { combustibles: filas.results };
}

function ayerEnMadrid() {
  const ahora = new Date();
  const madrid = new Date(ahora.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  madrid.setDate(madrid.getDate() - 1);
  const mes = String(madrid.getMonth() + 1).padStart(2, "0");
  const dia = String(madrid.getDate()).padStart(2, "0");
  return madrid.getFullYear() + "-" + mes + "-" + dia;
}

function numero(texto) {
  if (!texto) return null;
  const limpio = String(texto).trim();
  if (!limpio) return null;
  const valor = Number(limpio.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(valor) ? valor : null;
}

// Agrega un fichero provincial del Ministerio y lo guarda en D1.
async function actualizarDia(env) {
  const fecha = ayerEnMadrid();
  const indice = Math.floor(Date.now() / FRANJA_CRON) % PROVINCIAS.length;
  const provincia = PROVINCIAS[indice];
  const [anio, mes, dia] = fecha.split("-");
  // el ministerio no admite barra final aquí: .../FiltroProvincia/29-11-2026/40
  const url = MINISTERIO + "/EstacionesTerrestresHist/FiltroProvincia/" +
    dia + "-" + mes + "-" + anio + "/" + provincia;

  const respuestaHttp = await fetch(url);
  if (!respuestaHttp.ok) return { provincia, fecha, estado: respuestaHttp.status, url };
  const datos = await respuestaHttp.json();
  const estaciones = datos.ListaEESSPrecio || [];
  if (!estaciones.length) return { provincia, fecha, estado: "sin datos" };

  const sentencias = [];
  for (const [abreviatura, campo] of CAMPOS) {
    const precios = [];
    for (const estacion of estaciones) {
      const precio = numero(estacion[campo]);
      if (precio !== null) precios.push(precio);
    }
    if (!precios.length) continue;
    const medio = precios.reduce((suma, precio) => suma + precio, 0) / precios.length;
    sentencias.push(
      env.DB.prepare(
        "INSERT INTO agregado_diario (fecha, provincia, combustible, medio, minimo, maximo, estaciones) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (provincia, combustible, fecha) DO UPDATE SET " +
          "medio = excluded.medio, minimo = excluded.minimo, maximo = excluded.maximo, " +
          "estaciones = excluded.estaciones"
      ).bind(
        fecha, provincia, abreviatura,
        Math.round(medio * 1000) / 1000,
        Math.round(Math.min(...precios) * 1000) / 1000,
        Math.round(Math.max(...precios) * 1000) / 1000,
        precios.length
      )
    );
  }
  if (sentencias.length) await env.DB.batch(sentencias);
  return { provincia, fecha, filas: sentencias.length };
}

export default {
  async fetch(peticion, env) {
    const url = new URL(peticion.url);
    try {
      if (url.pathname === "/" || url.pathname === "/index.html") {
        return new Response(PAGINA, {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      }
      if (url.pathname === "/api/rango") {
        const fila = await env.DB.prepare(
          "SELECT MIN(fecha) AS desde, MAX(fecha) AS hasta, COUNT(*) AS filas FROM agregado_diario"
        ).first();
        const provincias = await env.DB.prepare(
          "SELECT codigo, nombre FROM provincia ORDER BY nombre"
        ).all();
        return respuesta({
          desde: fila ? fila.desde : null,
          hasta: fila ? fila.hasta : null,
          filas: fila ? fila.filas : 0,
          provincias: provincias.results,
          combustibles: COMBUSTIBLES,
        });
      }
      if (url.pathname === "/api/evolucion") return respuesta(await evolucion(url, env));
      if (url.pathname === "/api/comparativa") return respuesta(await comparativa(url, env));
      if (url.pathname === "/api/estado") return respuesta(await estado(env));
      return respuesta({ error: "no existe " + url.pathname }, 404);
    } catch (error) {
      const codigo = error instanceof ErrorPeticion ? error.estado : 500;
      return respuesta({ error: error.message }, codigo);
    }
  },

  // El cron espera a que termine: así un fallo sale en los logs del Worker y
  // el día queda escrito antes de que la invocación se cierre.
  async scheduled(evento, env, ctx) {
    const resultado = await actualizarDia(env);
    console.log("cron", JSON.stringify(resultado));
  },
};
