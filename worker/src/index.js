// Worker de solo lectura para las gráficas de carburantes y servidor MCP
// remoto, más el cron que agrega el día cerrado en D1.

import { PAGINA } from "./pagina.js";
import { COMBUSTIBLES, ErrorPeticion, comparativa, estado, evolucion, resumen } from "./datos.js";
import { manejarMcp } from "./mcp.js";

const MINISTERIO = "https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes";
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

function respuesta(datos, estadoHttp = 200) {
  return new Response(JSON.stringify(datos), {
    status: estadoHttp,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
    },
  });
}

function numero(texto) {
  if (!texto) return null;
  const limpio = String(texto).trim();
  if (!limpio) return null;
  const valor = Number(limpio.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(valor) ? valor : null;
}

function ayerEnMadrid() {
  const ahora = new Date();
  const madrid = new Date(ahora.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  madrid.setDate(madrid.getDate() - 1);
  const mes = String(madrid.getMonth() + 1).padStart(2, "0");
  const dia = String(madrid.getDate()).padStart(2, "0");
  return madrid.getFullYear() + "-" + mes + "-" + dia;
}

function sumarDias(fecha, dias) {
  const dia = new Date(fecha + "T00:00:00Z");
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

// Qué día toca: el siguiente al último que quedó completo, saltando los que el
// cargador ya metió enteros (los apunta en `carga`), o el de ayer si la base
// está vacía. Si el Ministerio se cae unos días, así se recuperan de uno en uno
// en vez de dejar el hueco para siempre. Devuelve null si no falta nada.
async function diaObjetivo(env) {
  const ayer = ayerEnMadrid();
  const fila = await env.DB.prepare("SELECT hasta FROM meta WHERE clave = 'agregado'").first();
  let fecha = !fila || !fila.hasta ? ayer : sumarDias(fila.hasta, 1);
  while (fecha <= ayer) {
    const cargado = await env.DB.prepare(
      "SELECT filas FROM carga WHERE clave = ?"
    ).bind("agregado:" + fecha).first();
    if (!cargado) return fecha;
    await avanzarHasta(env, fecha);
    fecha = sumarDias(fecha, 1);
  }
  return null;
}

// El histórico a veces devuelve el último día disponible en vez del pedido.
function esLaFecha(datos, fecha) {
  const texto = datos && datos.Fecha ? String(datos.Fecha).trim() : "";
  if (!/^\d{2}\/\d{2}\/\d{4}( \d{1,2}:\d{2}(:\d{2})?)?$/.test(texto)) return true;
  // el histórico manda "02/12/2026 0:00:00": la hora sobra para comparar
  const [dia, mes, anio] = texto.split(" ")[0].split("/");
  return anio + "-" + mes + "-" + dia === fecha;
}

function marcarProvincia(env, fecha, provincia) {
  return env.DB.prepare(
    "INSERT OR IGNORE INTO dia_provincia (fecha, provincia) VALUES (?, ?)"
  ).bind(fecha, provincia).run();
}

function avanzarHasta(env, fecha) {
  return env.DB.prepare(
    "UPDATE meta SET hasta = MAX(COALESCE(hasta, ?1), ?1), actualizado = ?2 WHERE clave = 'agregado'"
  ).bind(fecha, new Date().toISOString()).run();
}

// Agrega un fichero provincial del Ministerio y lo guarda en D1. Va una
// provincia por ejecución: cada invocación tiene un tope de CPU pequeño y el
// fichero provincial ya pesa lo suyo.
async function actualizarDia(env) {
  const fecha = await diaObjetivo(env);
  if (!fecha) return { estado: "al día" };
  const hechas = await env.DB.prepare(
    "SELECT provincia FROM dia_provincia WHERE fecha = ?"
  ).bind(fecha).all();
  const vistas = new Set(hechas.results.map((fila) => fila.provincia));
  const provincia = PROVINCIAS.find((codigo) => !vistas.has(codigo));

  if (!provincia) {
    await avanzarHasta(env, fecha);
    return { fecha, estado: "día completo" };
  }

  const [anio, mes, dia] = fecha.split("-");
  // el ministerio no admite barra final aquí: .../FiltroProvincia/29-11-2026/40
  const url = MINISTERIO + "/EstacionesTerrestresHist/FiltroProvincia/" +
    dia + "-" + mes + "-" + anio + "/" + provincia;

  let respuestaHttp;
  try {
    respuestaHttp = await fetch(url);
  } catch (error) {
    return { provincia, fecha, estado: "sin conexión con el Ministerio", detalle: String(error && error.message) };
  }
  if (!respuestaHttp.ok) return { provincia, fecha, estado: respuestaHttp.status, url };
  const datos = await respuestaHttp.json();
  if (!esLaFecha(datos, fecha)) return { provincia, fecha, estado: "el ministerio devolvió otro día", suya: datos.Fecha };
  const estaciones = datos.ListaEESSPrecio || [];
  if (!estaciones.length) {
    // sin surtidores ese día: se apunta para no reintentarla sin fin
    await marcarProvincia(env, fecha, provincia);
    return { provincia, fecha, estado: "sin datos" };
  }

  const sentencias = [];
  const resumenes = [];
  for (const [abreviatura, campo] of CAMPOS) {
    const precios = [];
    for (const estacion of estaciones) {
      const precio = numero(estacion[campo]);
      if (precio !== null) precios.push(precio);
    }
    if (!precios.length) continue;
    const medio = precios.reduce((suma, precio) => suma + precio, 0) / precios.length;
    const fila = {
      combustible: abreviatura,
      medio: Math.round(medio * 1000) / 1000,
      minimo: Math.round(Math.min(...precios) * 1000) / 1000,
      maximo: Math.round(Math.max(...precios) * 1000) / 1000,
      estaciones: precios.length,
    };
    resumenes.push(fila);
    sentencias.push(
      env.DB.prepare(
        "INSERT INTO agregado_diario (fecha, provincia, combustible, medio, minimo, maximo, estaciones) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (provincia, combustible, fecha) DO UPDATE SET " +
          "medio = excluded.medio, minimo = excluded.minimo, maximo = excluded.maximo, " +
          "estaciones = excluded.estaciones"
      ).bind(fecha, provincia, fila.combustible, fila.medio, fila.minimo, fila.maximo, fila.estaciones)
    );
  }
  if (!sentencias.length) return { provincia, fecha, filas: 0 };
  await env.DB.batch(sentencias);

  // El resumen de meta es lo que evita que las gráficas recorran la tabla
  // entera. Solo suma filas la primera vez que se escribe esta provincia en
  // este día: el cron reintenta y no debe contar dos veces.
  const marca = await marcarProvincia(env, fecha, provincia);
  if (marca.meta.changes > 0) {
    // Las tablas derivadas se suman con el peso de las estaciones, igual que
    // las calcula d1/precalcular.sql, para que el día nuevo no obligue a
    // recalcular la historia entera.
    const ahora = new Date().toISOString();
    const derivadas = [
      env.DB.prepare(
        "INSERT OR IGNORE INTO meta (clave, desde, hasta, filas, actualizado) " +
          "VALUES ('agregado', ?1, ?1, 0, ?2)"
      ).bind(fecha, ahora),
      // el rango empieza aquí y suma filas; el final solo avanza cuando el día
      // está completo, para que nadie lea medio día como si fuera el último
      env.DB.prepare(
        "UPDATE meta SET desde = MIN(COALESCE(desde, ?1), ?1), " +
          "filas = filas + ?2, actualizado = ?3 WHERE clave = 'agregado'"
      ).bind(fecha, sentencias.length, ahora),
    ];

    for (const fila of resumenes) {
      derivadas.push(
        env.DB.prepare(
          "INSERT INTO nacional_dia (combustible, fecha, medio, minimo, maximo, estaciones) " +
            "VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (combustible, fecha) DO UPDATE SET " +
            "medio = ROUND((nacional_dia.medio * nacional_dia.estaciones + excluded.medio * excluded.estaciones) " +
            "/ (nacional_dia.estaciones + excluded.estaciones), 3), " +
            "minimo = MIN(nacional_dia.minimo, excluded.minimo), " +
            "maximo = MAX(nacional_dia.maximo, excluded.maximo), " +
            "estaciones = nacional_dia.estaciones + excluded.estaciones"
        ).bind(fila.combustible, fecha, fila.medio, fila.minimo, fila.maximo, fila.estaciones)
      );
      derivadas.push(
        env.DB.prepare(
          "INSERT INTO provincia_mes (combustible, mes, provincia, medio, minimo, maximo, estaciones) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (combustible, mes, provincia) DO UPDATE SET " +
            "medio = ROUND((provincia_mes.medio * provincia_mes.estaciones + excluded.medio * excluded.estaciones) " +
            "/ (provincia_mes.estaciones + excluded.estaciones), 3), " +
            "minimo = MIN(provincia_mes.minimo, excluded.minimo), " +
            "maximo = MAX(provincia_mes.maximo, excluded.maximo), " +
            "estaciones = provincia_mes.estaciones + excluded.estaciones"
        ).bind(fila.combustible, fecha.slice(0, 7), provincia, fila.medio, fila.minimo, fila.maximo, fila.estaciones)
      );
    }
    await env.DB.batch(derivadas);
  }

  const cuenta = await env.DB.prepare(
    "SELECT COUNT(*) AS hechas FROM dia_provincia WHERE fecha = ?"
  ).bind(fecha).first();
  if (cuenta.hechas >= PROVINCIAS.length) await avanzarHasta(env, fecha);
  return { provincia, fecha, filas: sentencias.length };
}

async function api(url, env) {
  if (url.pathname === "/api/rango") {
    const fila = await resumen(env);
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
  if (url.pathname === "/api/evolucion") return respuesta(await evolucion(url.searchParams, env));
  if (url.pathname === "/api/comparativa") return respuesta(await comparativa(url.searchParams, env));
  if (url.pathname === "/api/estado") return respuesta(await estado(env));
  return respuesta({ error: "no existe " + url.pathname }, 404);
}

export default {
  async fetch(peticion, env, ctx) {
    const url = new URL(peticion.url);
    try {
      if (url.pathname === "/mcp") return await manejarMcp(peticion, env);
      if (url.pathname === "/" || url.pathname === "/index.html") {
        return new Response(PAGINA, {
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      }
      if (url.pathname.startsWith("/api/")) {
        // La misma consulta repetida (cambiar de provincia, recargar la página)
        // sale de la caché del Worker y no gasta lecturas de la base.
        const cache = caches.default;
        const clave = new Request(url.toString());
        const guardada = await cache.match(clave);
        if (guardada) return guardada;
        const salida = await api(url, env);
        if (salida.status === 200) ctx.waitUntil(cache.put(clave, salida.clone()));
        return salida;
      }
      return respuesta({ error: "no existe " + url.pathname }, 404);
    } catch (error) {
      if (error instanceof ErrorPeticion) return respuesta({ error: error.message }, error.estado);
      // cuando la base va justa de lecturas contesta con su propio aviso: al
      // visitante se le da uno corto en vez del mensaje interno
      if (/D1_ERROR|exceeded D1/.test(String(error && error.message))) {
        return respuesta({ error: "la base está descansando un momento, vuelve en unos minutos" }, 503);
      }
      return respuesta({ error: "no se pudo leer la historia" }, 500);
    }
  },

  // El cron espera a que termine: así un fallo sale en los logs del Worker y
  // el día queda escrito antes de que la invocación se cierre.
  async scheduled(evento, env, ctx) {
    // una caída del Ministerio no debe tumbar la invocación: se apunta y se
    // reintenta en la siguiente
    try {
      const resultado = await actualizarDia(env);
      console.log("cron", JSON.stringify(resultado));
    } catch (error) {
      console.log("cron falló", String(error && error.message));
    }
  },
};
