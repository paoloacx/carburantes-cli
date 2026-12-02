// Servidor MCP remoto: habla JSON-RPC por HTTP (transporte «streamable HTTP»,
// sin sesiones ni estado) para que cualquiera use las herramientas con una URL.
// La historia sale de D1 y los precios al día, del Ministerio.

import { ErrorPeticion, evolucion, comparativa, limites } from "./datos.js";

export const VERSION_MCP = "1.0.0";
const PROTOCOLOS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const PROTOCOLO_POR_DEFECTO = "2024-11-05";

const MINISTERIO = "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes";
// a donde se manda a quien pida toda España
const WEB = "https://carburantes-precios.paolocorreyero.workers.dev";
// una respuesta con información, no un fallo: se devuelve sin marcar error
class Aviso {
  constructor(mensaje) {
    this.message = mensaje;
  }
}

const LIMITE_MAX = 20;
const DIAS_MAX = 7;

// un campo de precio por producto; los que no están, no tienen precio en la API
const PRODUCTOS = {
  G95E5: "Precio Gasolina 95 E5",
  "G95E5+": "Precio Gasolina 95 E5 Premium",
  G95E10: "Precio Gasolina 95 E10",
  G95E25: "Precio Gasolina 95 E25",
  G95E85: "Precio Gasolina 95 E85",
  G98E5: "Precio Gasolina 98 E5",
  G98E10: "Precio Gasolina 98 E10",
  GOA: "Precio Gasoleo A",
  "GOA+": "Precio Gasoleo Premium",
  GOB: "Precio Gasoleo B",
  BIE: "Precio Bioetanol",
  BIO: "Precio Biodiesel",
  GLP: "Precio Gases licuados del petróleo",
  GNC: "Precio Gas Natural Comprimido",
  GNL: "Precio Gas Natural Licuado",
  H2: "Precio Hidrogeno",
  ADB: "Precio Adblue",
  DREN: "Precio Diésel Renovable",
  GREN: "Precio Gasolina Renovable",
  MET: "Precio Metanol",
  AMO: "Precio Amoniaco",
  BGNC: "Precio Biogas Natural Comprimido",
  BGNL: "Precio Biogas Natural Licuado",
};

const NOMBRES = {
  GOA: "Gasóleo A habitual",
  "GOA+": "Gasóleo Premium",
  G95E5: "Gasolina 95 E5",
  G98E5: "Gasolina 98 E5",
  GLP: "Gases licuados del petróleo",
  GNC: "Gas natural comprimido",
  GNL: "Gas natural licuado",
};

class MetodoDesconocido extends Error {}

// --------------------------------------------------------------------------
// utilidades
// --------------------------------------------------------------------------

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function numero(texto) {
  if (!texto) return null;
  const limpio = String(texto).trim();
  if (!limpio) return null;
  const valor = Number(limpio.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(valor) ? valor : null;
}

function fechaDeArchivo(actualizado) {
  const trozo = String(actualizado || "").split(" ")[0];
  const partes = trozo.split("/");
  if (partes.length === 3) return partes[2] + "-" + partes[1] + "-" + partes[0];
  return null;
}

function ayerEnMadrid() {
  const ahora = new Date();
  const madrid = new Date(ahora.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  madrid.setDate(madrid.getDate() - 1);
  return (
    madrid.getFullYear() + "-" +
    String(madrid.getMonth() + 1).padStart(2, "0") + "-" +
    String(madrid.getDate()).padStart(2, "0")
  );
}

function apiFecha(iso) {
  const [anio, mes, dia] = iso.split("-");
  return dia + "-" + mes + "-" + anio;
}

function campoDeProducto(valor) {
  const buscado = normalizar(valor || "GOA");
  for (const [abreviatura, campo] of Object.entries(PRODUCTOS)) {
    if (normalizar(abreviatura) === buscado) return [abreviatura, campo];
  }
  const candidatos = Object.entries(PRODUCTOS).filter(([, campo]) => normalizar(campo).includes(buscado));
  if (candidatos.length === 1) return candidatos[0];
  if (!candidatos.length) {
    throw new ErrorPeticion("producto desconocido: " + valor + " (prueba GOA, G95E5, G98E5…)");
  }
  throw new ErrorPeticion(
    "varios productos coinciden con " + valor + ": " + candidatos.map((c) => c[0]).join(", ")
  );
}

function limitePedido(argumentos, porDefecto) {
  const valor = argumentos.limite === undefined ? porDefecto : argumentos.limite;
  if (!Number.isInteger(valor) || valor < 1) {
    throw new ErrorPeticion("limite debe ser un número entero de 1 o más");
  }
  if (valor > LIMITE_MAX) {
    throw new ErrorPeticion(
      "el máximo son " + LIMITE_MAX + " resultados por consulta y has pedido " + valor +
      ". No se recorta en silencio."
    );
  }
  return valor;
}

async function provincias(env) {
  const filas = await env.DB.prepare("SELECT codigo, nombre FROM provincia").all();
  return filas.results || [];
}

async function codigoProvincia(env, valor, obligatoria) {
  const texto = String(valor || "").trim();
  if (!texto) {
    if (obligatoria) {
      throw new Aviso(
        "para toda España usa la web, que ya tiene los datos de todas las provincias: " +
        WEB + " — en remoto solo se puede consultar una provincia cada vez, porque el " +
        "plan gratuito del Worker no tiene CPU para el fichero nacional (12 MB). " +
        "Si buscas la serie histórica, pídela con la herramienta historico sin provincia."
      );
    }
    return "";
  }
  if (/^\d{1,2}$/.test(texto)) return texto.padStart(2, "0");
  const buscado = normalizar(texto);
  const catalogo = await provincias(env);
  const exactas = catalogo.filter((p) => normalizar(p.nombre) === buscado);
  if (exactas.length === 1) return exactas[0].codigo;
  const parecidas = catalogo.filter((p) => normalizar(p.nombre).includes(buscado));
  if (parecidas.length === 1) return parecidas[0].codigo;
  if (!parecidas.length) throw new ErrorPeticion("ninguna provincia coincide con " + texto);
  throw new ErrorPeticion(
    parecidas.length + " provincias coinciden con " + texto + ": " +
    parecidas.slice(0, 8).map((p) => p.nombre).join(", ")
  );
}

async function ficheroProvincia(codigo, fecha) {
  const url = fecha
    ? MINISTERIO + "/EstacionesTerrestresHist/FiltroProvincia/" + apiFecha(fecha) + "/" + codigo
    : MINISTERIO + "/EstacionesTerrestres/FiltroProvincia/" + codigo;
  const respuesta = await fetch(url);
  if (!respuesta.ok) {
    throw new ErrorPeticion("el Ministerio respondió " + respuesta.status + " para " + url, 502);
  }
  const datos = await respuesta.json();
  return { fecha: fechaDeArchivo(datos.Fecha) || fecha, estaciones: datos.ListaEESSPrecio || [] };
}

function filaDe(estacion, campo) {
  const precio = numero(estacion[campo]);
  if (precio === null) return null;
  return {
    municipio: String(estacion.Municipio || "").trim(),
    rotulo: String(estacion["Rótulo"] || "").trim(),
    direccion: String(estacion["Dirección"] || "").trim(),
    id: String(estacion.IDEESS || "").trim(),
    precio,
  };
}

// --------------------------------------------------------------------------
// herramientas
// --------------------------------------------------------------------------

async function precios(argumentos, env, porDefecto) {
  const [abreviatura, campo] = campoDeProducto(argumentos.producto);
  const limite = limitePedido(argumentos, porDefecto);
  const codigo = await codigoProvincia(env, argumentos.provincia, true);
  const municipio = normalizar(argumentos.municipio);
  const { fecha, estaciones } = await ficheroProvincia(codigo);

  const filas = [];
  for (const estacion of estaciones) {
    const fila = filaDe(estacion, campo);
    if (!fila) continue;
    if (municipio && !normalizar(fila.municipio).includes(municipio)) continue;
    filas.push({ fecha, precio: fila.precio, municipio: fila.municipio, rotulo: fila.rotulo,
      direccion: fila.direccion, id: fila.id });
  }
  filas.sort((a, b) => a.precio - b.precio || a.municipio.localeCompare(b.municipio));
  if (!filas.length) return [];
  return filas.slice(0, limite).map((f) => ({ ...f, producto: abreviatura }));
}

async function detalle(argumentos, env) {
  const identificador = String(argumentos.id || "").trim();
  if (!identificador) throw new ErrorPeticion("falta id: el IDEESS de la gasolinera, por ejemplo 3118");
  const [abreviatura, campo] = campoDeProducto(argumentos.producto);
  const dias = argumentos.dias === undefined ? 0 : argumentos.dias;
  if (!Number.isInteger(dias) || dias < 0 || dias > DIAS_MAX) {
    throw new ErrorPeticion("dias debe ser un entero entre 0 y " + DIAS_MAX);
  }
  const codigo = await codigoProvincia(env, argumentos.provincia, true);
  const { fecha, estaciones } = await ficheroProvincia(codigo);
  const estacion = estaciones.find((e) => String(e.IDEESS || "").trim() === identificador);
  if (!estacion) {
    throw new ErrorPeticion("no hay ninguna estación " + identificador + " en la provincia " + codigo);
  }

  const productos = [];
  for (const [abreviaturaCampo, campoPrecio] of Object.entries(PRODUCTOS)) {
    const valor = numero(estacion[campoPrecio]);
    if (valor === null) continue;
    productos.push({
      abreviatura: abreviaturaCampo,
      producto: NOMBRES[abreviaturaCampo] || campoPrecio.replace(/^Precio /, ""),
      precio: valor,
    });
  }

  const ficha = {
    fecha,
    id: identificador,
    rotulo: String(estacion["Rótulo"] || "").trim(),
    direccion: String(estacion["Dirección"] || "").trim(),
    municipio: String(estacion.Municipio || "").trim(),
    localidad: String(estacion.Localidad || "").trim(),
    provincia: String(estacion.Provincia || "").trim(),
    cp: String(estacion["C.P."] || "").trim(),
    horario: String(estacion.Horario || "").trim(),
    lat: numero(estacion.Latitud),
    lon: numero(estacion["Longitud (WGS84)"]),
    productos,
  };
  if (!dias) return ficha;

  const porDia = [];
  const ayer = ayerEnMadrid();
  const base = new Date(ayer + "T00:00:00Z").getTime();
  for (let i = 0; i < dias; i++) {
    const fechaDia = new Date(base - i * 86400000).toISOString().slice(0, 10);
    const dia = await ficheroProvincia(codigo, fechaDia);
    const misma = dia.estaciones.find((e) => String(e.IDEESS || "").trim() === identificador);
    const precio = misma ? numero(misma[campo]) : null;
    porDia.push({ fecha: fechaDia, precio });
  }
  return { gasolinera: ficha, producto: abreviatura, precio_por_dia: porDia };
}

async function historico(argumentos, env) {
  const vista = String(argumentos.vista || "evolucion").toLowerCase();
  const params = new URLSearchParams();
  if (argumentos.combustible) params.set("combustible", String(argumentos.combustible));
  if (vista === "comparativa") {
    if (argumentos.provincia) throw new ErrorPeticion("la comparativa no lleva provincia: compara todas");
    if (argumentos.desde) params.set("desde", String(argumentos.desde));
    if (argumentos.hasta) params.set("hasta", String(argumentos.hasta));
    return comparativa(params, env);
  }
  if (vista !== "evolucion") throw new ErrorPeticion("vista debe ser evolucion o comparativa");
  const codigo = await codigoProvincia(env, argumentos.provincia, false);
  if (codigo) params.set("provincia", codigo);
  if (argumentos.desde) params.set("desde", String(argumentos.desde));
  if (argumentos.hasta) params.set("hasta", String(argumentos.hasta));
  return evolucion(params, env);
}

export const HERRAMIENTAS = [
  {
    name: "precio_actual",
    description:
      "Precios vigentes de un combustible en una provincia (y municipio, si se indica), " +
      "del más barato al más caro. Hasta 20 estaciones por consulta. Para toda España, " +
      "la web: " + WEB + ".",
    inputSchema: {
      type: "object",
      properties: {
        provincia: { type: "string", description: "Obligatoria: 'Madrid' o '28'." },
        municipio: { type: "string", description: "Municipio: 'Fuenlabrada'." },
        producto: { type: "string", default: "GOA", description: "GOA (gasóleo A, por defecto), G95E5, G98E5, GLP…" },
        limite: { type: "integer", minimum: 1, maximum: LIMITE_MAX, default: LIMITE_MAX },
      },
      required: ["provincia"],
      additionalProperties: false,
    },
    ejecutar: (argumentos, env) => precios(argumentos, env, LIMITE_MAX),
  },
  {
    name: "gasolineras_mas_baratas",
    description: "Las gasolineras más baratas de una provincia para un combustible, ya " +
      "ordenadas. Cinco por defecto. Para toda España, la web: " + WEB + ".",
    inputSchema: {
      type: "object",
      properties: {
        provincia: { type: "string", description: "Obligatoria: 'Madrid' o '28'." },
        municipio: { type: "string", description: "Municipio: 'Fuenlabrada'." },
        producto: { type: "string", default: "GOA", description: "GOA, G95E5, G98E5…" },
        limite: { type: "integer", minimum: 1, maximum: LIMITE_MAX, default: 5 },
      },
      required: ["provincia"],
      additionalProperties: false,
    },
    ejecutar: (argumentos, env) => precios(argumentos, env, 5),
  },
  {
    name: "detalle_gasolinera",
    description:
      "Ficha de una gasolinera por su IDEESS dentro de una provincia: dirección, horario, " +
      "coordenadas y precio de todos los productos. Con dias > 0 añade sus últimos días.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "IDEESS de la estación, por ejemplo '3118'." },
        provincia: { type: "string", description: "Obligatoria: 'Madrid' o '28'." },
        producto: { type: "string", default: "GOA", description: "Combustible del histórico." },
        dias: { type: "integer", minimum: 0, maximum: DIAS_MAX, default: 0 },
      },
      required: ["id", "provincia"],
      additionalProperties: false,
    },
    ejecutar: detalle,
  },
  {
    name: "historico",
    description:
      "Historia diaria ya cargada (desde julio de 2021): evolución de un combustible o " +
      "comparativa " +
      "entre provincias. No consulta al Ministerio.",
    inputSchema: {
      type: "object",
      properties: {
        vista: { type: "string", enum: ["evolucion", "comparativa"], default: "evolucion" },
        combustible: { type: "string", default: "GOA", description: "GOA, G95E5 o G98E5." },
        provincia: { type: "string", description: "Nombre o código; vacío = España entera." },
        desde: { type: "string", description: "AAAA-MM-DD (por defecto, el año móvil)." },
        hasta: { type: "string", description: "AAAA-MM-DD (por defecto, el último día cargado)." },
      },
      additionalProperties: false,
    },
    ejecutar: historico,
  },
];

// --------------------------------------------------------------------------
// protocolo
// --------------------------------------------------------------------------

async function atender(peticion, env) {
  const metodo = peticion.method;
  const params = peticion.params || {};
  if (metodo === "initialize") {
    const pedido = params.protocolVersion;
    return {
      protocolVersion: PROTOCOLOS.includes(pedido) ? pedido : PROTOCOLO_POR_DEFECTO,
      capabilities: { tools: {} },
      serverInfo: { name: "carburantes", version: VERSION_MCP },
    };
  }
  if (metodo === "ping") return {};
  if (metodo === "tools/list") {
    return {
      tools: HERRAMIENTAS.map((h) => ({
        name: h.name, description: h.description, inputSchema: h.inputSchema,
      })),
    };
  }
  if (metodo === "tools/call") {
    const herramienta = HERRAMIENTAS.find((h) => h.name === params.name);
    if (!herramienta) throw new MetodoDesconocido("herramienta desconocida: " + params.name);
    const argumentos = params.arguments || {};
    try {
      const datos = await herramienta.ejecutar(argumentos, env);
      return { content: [{ type: "text", text: JSON.stringify(datos, null, 2) }], isError: false };
    } catch (error) {
      const aviso = error instanceof Aviso;
      return { content: [{ type: "text", text: error.message }], isError: !aviso };
    }
  }
  throw new MetodoDesconocido("método desconocido: " + metodo);
}

async function procesar(peticion, env) {
  if (typeof peticion !== "object" || peticion === null || Array.isArray(peticion)) {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "petición no válida" } };
  }
  const aviso = !("id" in peticion);
  try {
    const resultado = await atender(peticion, env);
    return aviso ? null : { jsonrpc: "2.0", id: peticion.id, result: resultado };
  } catch (error) {
    if (aviso) return null;
    const codigo = error instanceof MetodoDesconocido ? -32601 : -32603;
    return { jsonrpc: "2.0", id: peticion.id, error: { code: codigo, message: error.message } };
  }
}

const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, mcp-protocol-version, accept",
};

function responder(cuerpo, estado = 200) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
}

export async function manejarMcp(peticion, env) {
  if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: CABECERAS });
  if (peticion.method !== "POST") {
    // sin sesiones ni flujo de servidor: solo POST
    return responder(
      { jsonrpc: "2.0", id: null, error: { code: -32000, message: "este servidor MCP solo admite POST" } },
      405
    );
  }
  let cuerpo;
  try {
    cuerpo = await peticion.json();
  } catch (error) {
    return responder({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, 400);
  }
  if (Array.isArray(cuerpo)) {
    const respuestas = [];
    for (const una of cuerpo) {
      const respuesta = await procesar(una, env);
      if (respuesta) respuestas.push(respuesta);
    }
    return respuestas.length ? responder(respuestas) : new Response(null, { status: 202, headers: CABECERAS });
  }
  const respuesta = await procesar(cuerpo, env);
  return respuesta ? responder(respuesta) : new Response(null, { status: 202, headers: CABECERAS });
}
