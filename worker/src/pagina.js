// Página de gráficas. Va como texto dentro del Worker: sin build y sin nada
// más que Chart.js desde un CDN público.

export const PAGINA = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Precios de carburante en España</title>
<meta name="description" content="Precio medio diario de la gasolina y el gasóleo por provincia desde 2017, con datos del Ministerio para la Transición Ecológica.">
<style>
:root{
  color-scheme:light dark;
  --papel:#faf9f6; --panel:#ffffff; --tinta:#171614; --tenue:#6d6a62; --filete:#e2dfd7;
  --acento:#1b4a7a; --goa:#1b4a7a; --g95:#9e3b2b; --g98:#43663a;
}
@media (prefers-color-scheme:dark){
  :root{
    --papel:#14161a; --panel:#1a1d21; --tinta:#ecebe6; --tenue:#9c9890; --filete:#2a2e34;
    --acento:#8ab6e0; --goa:#8ab6e0; --g95:#d98a76; --g98:#93c07c;
  }
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0; background:var(--papel); color:var(--tinta);
  font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
}
main{max-width:1060px;margin:0 auto;padding:52px 24px 72px}
h1,h2{font-family:Georgia,"Iowan Old Style","Palatino Linotype",serif;font-weight:600}
h1{font-size:clamp(1.9rem,4.2vw,2.55rem);line-height:1.12;letter-spacing:-0.015em;margin:0 0 12px}
h2{font-size:1.1rem;letter-spacing:-0.01em;margin:0 0 3px}
h3{font-size:.95rem;margin:0 0 6px}
p{margin:0 0 12px}
a{color:var(--acento);text-decoration-thickness:1px;text-underline-offset:2px}
a:hover{text-decoration-thickness:2px}
.antetitulo{font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--tenue);margin:0 0 20px}
.entradilla{font-size:1.03rem;line-height:1.6;max-width:60ch;margin:0 0 22px;color:#393732}
@media (prefers-color-scheme:dark){.entradilla{color:#cac7c0}}
.meta{
  display:flex;flex-wrap:wrap;gap:4px 18px;align-items:baseline;
  border-top:1px solid var(--filete);padding-top:12px;
  font-size:.82rem;color:var(--tenue);font-variant-numeric:tabular-nums;
}
.meta b{font-weight:600;color:var(--tinta)}
.aviso-cns{color:#9e3b2b}
@media (prefers-color-scheme:dark){.aviso-cns{color:#d98a76}}
.barra{
  display:flex;flex-wrap:wrap;gap:16px 22px;align-items:flex-end;
  padding:18px 0 20px;border-bottom:1px solid var(--filete);
}
.campo{display:flex;flex-direction:column;gap:5px}
.campo > span,.rangos > span{font-size:.68rem;letter-spacing:.11em;text-transform:uppercase;color:var(--tenue)}
select,input[type="date"],button{
  font:inherit;color:var(--tinta);background:var(--panel);
  border:1px solid var(--filete);border-radius:3px;padding:6px 9px;line-height:1.3;
}
input[type="date"]{font-variant-numeric:tabular-nums}
select:focus-visible,input:focus-visible,button:focus-visible{outline:2px solid var(--acento);outline-offset:1px}
button{cursor:pointer}
button:hover{border-color:var(--tenue)}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{
  border-radius:999px;padding:5px 12px;display:inline-flex;align-items:center;gap:7px;
  font-size:.88rem;background:transparent;border:1px solid var(--filete);
}
.chip .punto{width:9px;height:9px;border-radius:50%;background:var(--tono);flex:none}
.chip[data-c="GOA"]{--tono:var(--goa)}
.chip[data-c="G95E5"]{--tono:var(--g95)}
.chip[data-c="G98E5"]{--tono:var(--g98)}
.chip[aria-pressed="false"]{color:var(--tenue)}
.chip[aria-pressed="false"] .punto{opacity:.35}
.chip[aria-pressed="true"]{border-color:var(--tono)}
.rangos{display:flex;gap:5px;align-items:flex-end}
.rangos button{padding:5px 10px;font-size:.85rem}
.rangos button[aria-pressed="true"]{border-color:var(--tinta);background:var(--tinta);color:var(--papel)}
.cifras{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin:0;padding:0;border-bottom:1px solid var(--filete)}
.cifra{padding:16px 16px 16px 0;border-right:1px solid var(--filete);min-width:0}
.cifra:last-child{border-right:0;padding-right:0}
.cifra dt{font-size:.68rem;letter-spacing:.11em;text-transform:uppercase;color:var(--tenue);margin:0 0 5px}
.cifra dd{margin:0;font-size:1.34rem;line-height:1.2;font-variant-numeric:tabular-nums;letter-spacing:-0.01em;white-space:nowrap}
.cifra small{display:block;margin-top:3px;font-size:.76rem;color:var(--tenue);font-variant-numeric:tabular-nums}
@media (max-width:760px){
  .cifras{grid-template-columns:1fr 1fr}
  .cifra{border-right:0;border-bottom:1px solid var(--filete);padding:14px 10px 14px 0}
  .cifra:nth-child(odd){padding-right:10px}
}
.bloque{padding-top:30px;margin-top:30px;border-top:1px solid var(--filete)}
.bloque:first-of-type{border-top:0;margin-top:0;padding-top:26px}
.nota{font-size:.83rem;color:var(--tenue);margin:3px 0 16px}
.lienzo{position:relative;height:360px}
.lienzo.alto{height:320px}
.estado{margin:14px 0 0;font-size:.85rem;color:var(--tenue);min-height:1.35em;font-variant-numeric:tabular-nums}
.estado[data-malo="true"]{color:#9e3b2b}
@media (prefers-color-scheme:dark){.estado[data-malo="true"]{color:#d98a76}}
.acceso{display:grid;grid-template-columns:1fr 1fr;gap:8px 30px}
.acceso > div{min-width:0}
@media (max-width:760px){.acceso{grid-template-columns:1fr;gap:22px}}
.acceso p{font-size:.9rem;color:var(--tenue);margin:0 0 8px;overflow-wrap:anywhere}
pre{
  margin:8px 0 12px;padding:10px 12px;max-width:100%;
  white-space:pre-wrap;overflow-wrap:anywhere;
  background:var(--panel);border:1px solid var(--filete);border-radius:3px;
  font-size:.79rem;line-height:1.55;
}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}
.pie{margin:36px 0 0;padding-top:16px;border-top:1px solid var(--filete);font-size:.8rem;line-height:1.7;color:var(--tenue)}
.pie a{color:inherit}
@media (max-width:700px){
  main{padding:32px 18px 56px}
  h1{font-size:1.72rem;line-height:1.16}
  .entradilla{font-size:.97rem}
  .barra{gap:14px;padding:16px 0 18px}
  .campo{flex:1 1 140px;min-width:0}
  .barra > .campo:first-child,.barra > .campo:nth-child(2){flex-basis:100%}
  .campo > span,.rangos > span{font-size:.64rem}
  select,input[type="date"],button{width:100%;min-height:40px;font-size:.95rem}
  .rangos{flex-wrap:wrap}
  .rangos > div{display:flex;gap:5px;flex-wrap:wrap}
  .rangos button{width:auto;padding:8px 11px}
  .chip{min-height:34px;padding:5px 9px;font-size:.85rem;gap:5px}
  .rangos > span{display:none}
  .chips{gap:5px}
  .cifra dd{font-size:1.18rem}
  .lienzo{height:300px}
  .bloque{padding-top:24px;margin-top:24px}
  .estado{font-size:.82rem}
}

</style>
</head>
<body>
<main>

<header>
  <p class="antetitulo">Carburantes · España y provincias</p>
  <h1>Precios de carburante en España</h1>
  <p class="entradilla">
    Media diaria del precio de venta al público por provincia, desde 2017.
    Cada punto es la media de las gasolineras de ese día.
  </p>
  <p class="meta" id="meta">
    <span>Cargando el rango disponible…</span>
  </p>
</header>

<div class="barra">
  <label class="campo">
    <span>Provincia</span>
    <select id="provincia"><option value="">España entera</option></select>
  </label>
  <div class="campo">
    <span>Combustibles</span>
    <div class="chips" id="combustibles" role="group" aria-label="Combustibles">
      <button type="button" class="chip" data-c="GOA" aria-pressed="true"><i class="punto"></i>Gasóleo A</button>
      <button type="button" class="chip" data-c="G95E5" aria-pressed="true"><i class="punto"></i>Gasolina 95</button>
      <button type="button" class="chip" data-c="G98E5" aria-pressed="true"><i class="punto"></i>Gasolina 98</button>
    </div>
  </div>
  <label class="campo"><span>Desde</span><input type="date" id="desde"></label>
  <label class="campo"><span>Hasta</span><input type="date" id="hasta"></label>
  <div class="campo rangos" role="group" aria-label="Periodos rápidos">
    <span>Periodo</span>
    <div class="rangos">
      <button type="button" data-dias="30">1 mes</button>
      <button type="button" data-dias="182">6 meses</button>
      <button type="button" data-dias="365">1 año</button>
      <button type="button" data-todo="1">Todo</button>
    </div>
  </div>
  <div class="campo">
    <span>&nbsp;</span>
    <button type="button" id="csv" title="Descargar la serie visible">Descargar CSV</button>
  </div>
</div>

<dl class="cifras" id="cifras" aria-live="polite"></dl>
<p class="estado" id="estado" role="status"></p>

<section class="bloque">
  <h2>Evolución del precio medio</h2>
  <p class="nota" id="nota-linea">Media diaria de las gasolineras de la zona elegida.</p>
  <div class="lienzo"><canvas id="linea" aria-label="Gráfico de evolución del precio medio" role="img"></canvas></div>
</section>

<section class="bloque">
  <h2>Comparativa entre provincias</h2>
  <p class="nota" id="nota-barras">Media del periodo elegido, de la más barata a la más cara.</p>
  <div class="lienzo alto" id="caja-barras"><canvas id="barras" aria-label="Gráfico de comparativa por provincia" role="img"></canvas></div>
</section>

<section class="bloque">
  <h2>Cómo usar estos datos</h2>
  <div class="acceso">
    <div>
      <h3>En el terminal: <code>carburantes</code></h3>
      <p>Consulta el precio de hoy, de un día concreto, una serie o una gasolinera. Python 3.9 o superior, sin claves ni dependencias.</p>
      <pre>git clone https://github.com/paoloacx/carburantes-cli.git
cd carburantes-cli
./carburantes precio --provincia Madrid --limite 5
./carburantes serie --provincia Madrid --producto GOA</pre>
      <p><a href="https://github.com/paoloacx/carburantes-cli">github.com/paoloacx/carburantes-cli</a> — instrucciones en el README.</p>
    </div>
    <div>
      <h3>Desde un asistente: servidor MCP</h3>
      <p>Esta misma dirección es un servidor <a href="https://modelcontextprotocol.io">MCP</a>: una URL, sin claves. Ofrece precio actual, gasolineras más baratas, ficha de una estación e histórico.</p>
      <pre>{
  "mcpServers": {
    "carburantes": {
      "url": "https://carburantes-precios.paolocorreyero.workers.dev/mcp"
    }
  }
}</pre>
      <p>Para gráficas y tablas propias, cuatro endpoints de solo lectura:
      <a href="/api/rango"><code>/api/rango</code></a>,
      <a href="/api/evolucion?combustible=GOA"><code>/api/evolucion</code></a>,
      <a href="/api/comparativa?combustible=GOA"><code>/api/comparativa</code></a> y
      <a href="/api/estado"><code>/api/estado</code></a>.</p>
    </div>
  </div>
</section>

<p class="pie">
  Fuente: <a href="https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/">servicio REST de precios de carburantes</a>
  del Ministerio para la Transición Ecológica y el Reto Demográfico.
  Al elegir España entera no se promedian las 52 provincias: se cuentan todas las gasolineras juntas, así que una provincia con muchas estaciones pesa más en la media del día.
  La comparativa agrupa por meses completos, así que un rango que empieza a mitad de mes se lleva el mes entero.
  <br>Historia diaria en Cloudflare D1, cargada con <code>carburantes</code>.
</p>

</main>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
<script>
var NOMBRES = { GOA: "Gasóleo A", G95E5: "Gasolina 95", G98E5: "Gasolina 98" };
var estadoTexto = document.getElementById("estado");
var selProvincia = document.getElementById("provincia");
var desde = document.getElementById("desde");
var hasta = document.getElementById("hasta");
var cajaCombustibles = document.getElementById("combustibles");
var cajaBarras = document.getElementById("caja-barras");
var cifras = document.getElementById("cifras");
var rango = { desde: null, hasta: null };
var series = [];
var grafica = null;
var barras = null;

function tono(nombre) {
  return getComputedStyle(document.documentElement).getPropertyValue("--" + nombre).trim();
}
function colorDe(combustible) {
  return combustible === "GOA" ? tono("goa") : combustible === "G95E5" ? tono("g95") : tono("g98");
}
function dinero(valor) {
  return (Math.round(valor * 1000) / 1000).toLocaleString("es-ES", {
    minimumFractionDigits: 3, maximumFractionDigits: 3
  }) + " €";
}
function fechaCorta(iso) {
  var partes = iso.split("-");
  var fecha = new Date(Date.UTC(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2])));
  return fecha.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function aviso(texto, malo) {
  estadoTexto.textContent = texto || "";
  estadoTexto.dataset.malo = malo ? "true" : "false";
}
function pide(url) {
  return fetch(url).then(function (r) {
    if (!r.ok) {
      return r.json().then(function (e) { throw new Error(e.error || ("HTTP " + r.status)); });
    }
    return r.json();
  });
}
function fechaMenos(fecha, dias) {
  var t = new Date(fecha + "T00:00:00Z").getTime() - dias * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}
function marcados() {
  var salida = [];
  var botones = cajaCombustibles.querySelectorAll("[aria-pressed='true']");
  for (var i = 0; i < botones.length; i++) salida.push(botones[i].dataset.c);
  return salida;
}

// ---------------------------------------------------------------- cifras
function pintaCifras(lista) {
  cifras.innerHTML = "";
  if (!lista || !lista.filas.length) return;
  var filas = lista.filas;
  var primero = filas[0];
  var ultimo = filas[filas.length - 1];
  var minimo = filas[0];
  var maximo = filas[0];
  var suma = 0;
  for (var i = 0; i < filas.length; i++) {
    if (filas[i].medio < minimo.medio) minimo = filas[i];
    if (filas[i].medio > maximo.medio) maximo = filas[i];
    suma += filas[i].medio;
  }
  var media = suma / filas.length;
  var cambio = ultimo.medio - primero.medio;
  var signo = cambio > 0 ? "+" : cambio < 0 ? "−" : "±";
  var cifrasTexto = [
    ["Último dato", dinero(ultimo.medio), fechaCorta(ultimo.fecha)],
    ["Media del periodo", dinero(media), filas.length + (filas.length === 1 ? " día" : " días")],
    ["Mínimo", dinero(minimo.medio), fechaCorta(minimo.fecha)],
    ["Máximo", dinero(maximo.medio), fechaCorta(maximo.fecha)],
    ["Variación", signo + dinero(Math.abs(cambio)), primero.fecha === ultimo.fecha ? "—" : "desde " + fechaCorta(primero.fecha)]
  ];
  for (var j = 0; j < cifrasTexto.length; j++) {
    var caja = document.createElement("div");
    caja.className = "cifra";
    var dt = document.createElement("dt");
    dt.textContent = cifrasTexto[j][0];
    var dd = document.createElement("dd");
    dd.textContent = cifrasTexto[j][1];
    var pequeño = document.createElement("small");
    pequeño.textContent = cifrasTexto[j][2];
    dd.appendChild(pequeño);
    caja.appendChild(dt);
    caja.appendChild(dd);
    cifras.appendChild(caja);
  }
}

// ---------------------------------------------------------------- gráficas
function pintaLinea(listas) {
  var fechas = {};
  listas.forEach(function (lista) {
    lista.filas.forEach(function (f) { fechas[f.fecha] = true; });
  });
  var etiquetas = Object.keys(fechas).sort();
  var conjuntos = listas.map(function (lista) {
    var porFecha = {};
    lista.filas.forEach(function (f) { porFecha[f.fecha] = f; });
    var color = colorDe(lista.consulta.combustible);
    return {
      label: NOMBRES[lista.consulta.combustible] || lista.consulta.combustible,
      data: etiquetas.map(function (f) { return porFecha[f] ? porFecha[f].medio : null; }),
      borderColor: color,
      backgroundColor: color,
      borderWidth: 1.7,
      pointRadius: 0,
      pointHoverRadius: 3.5,
      pointHoverBorderWidth: 0,
      tension: 0.15,
      spanGaps: true
    };
  });
  var tinta = tono("tinta");
  var tenue = tono("tenue");
  var filete = tono("filete");
  var opciones = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        align: "start",
        labels: { usePointStyle: true, pointStyle: "line", boxWidth: 18, boxHeight: 2, color: tinta, padding: 16, font: { size: 12 } }
      },
      tooltip: {
        backgroundColor: tinta,
        padding: 10,
        displayColors: true,
        boxPadding: 4,
        callbacks: {
          title: function (items) { return fechaCorta(etiquetas[items[0].dataIndex]); },
          label: function (c) {
            if (c.parsed.y === null) return c.dataset.label + ": sin datos";
            return c.dataset.label + ": " + dinero(c.parsed.y);
          }
        }
      }
    },
    scales: {
      x: {
        ticks: { maxTicksLimit: 7, color: tenue, maxRotation: 0, font: { size: 11 } },
        grid: { display: false },
        border: { color: filete }
      },
      y: {
        ticks: { color: tenue, font: { size: 11 }, callback: function (v) { return v.toFixed(2) + " €"; } },
        grid: { color: filete, drawTicks: false },
        border: { display: false }
      }
    }
  };
  if (grafica) grafica.destroy();
  grafica = new Chart(document.getElementById("linea"), {
    type: "line", data: { labels: etiquetas, datasets: conjuntos }, options: opciones
  });
}

function pintaBarras(datos) {
  var filas = datos.filas.slice();
  var elegida = selProvincia.value;
  var color = colorDe(datos.consulta.combustible);
  var fondo = getComputedStyle(document.documentElement).getPropertyValue("--filete").trim();
  var etiquetas = filas.map(function (f) { return f.nombre.toLowerCase().replace(/(^|\\s)\\S/g, function (l) { return l.toUpperCase(); }); });
  var valores = filas.map(function (f) { return f.medio; });
  var colores = filas.map(function (f) { return elegida && f.codigo !== elegida ? fondo : color; });
  var altoBarra = window.innerWidth < 700 ? 12 : 15;
  cajaBarras.style.height = Math.max(260, filas.length * altoBarra + 30) + "px";
  var tenue = tono("tenue");
  var filete = tono("filete");
  var tinta = tono("tinta");
  var opciones = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: tinta,
        padding: 10,
        callbacks: {
          title: function (items) { return datos.filas[items[0].dataIndex].nombre; },
          label: function (c) {
            var fila = datos.filas[c.dataIndex];
            return [dinero(fila.medio), "mín " + dinero(fila.minimo) + " · máx " + dinero(fila.maximo)];
          }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: tenue, font: { size: 11 }, callback: function (v) { return v.toFixed(2) + " €"; } },
        grid: { color: filete, drawTicks: false },
        border: { display: false }
      },
      y: {
        ticks: { color: tenue, font: { size: window.innerWidth < 700 ? 9 : 10.5 }, autoSkip: false },
        grid: { display: false },
        border: { color: filete }
      }
    }
  };
  if (barras) barras.destroy();
  barras = new Chart(document.getElementById("barras"), {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: colores, borderWidth: 0, barPercentage: 0.72 }] },
    options: opciones
  });
}

// ---------------------------------------------------------------- datos
function consulta(combustible) {
  var parametros = "?combustible=" + combustible + "&desde=" + desde.value + "&hasta=" + hasta.value;
  if (selProvincia.value) parametros += "&provincia=" + selProvincia.value;
  return pide("/api/evolucion" + parametros);
}

function dibujar() {
  var elegidos = marcados();
  if (!elegidos.length) { aviso("Marca al menos un combustible.", true); return; }
  if (!desde.value || !hasta.value) return;
  if (desde.value > hasta.value) { var cambio = desde.value; desde.value = hasta.value; hasta.value = cambio; }
  aviso("Cargando…");
  Promise.all(elegidos.map(consulta)).then(function (listas) {
    series = listas;
    var puntos = listas.reduce(function (total, l) { return total + l.filas.length; }, 0);
    pintaCifras(listas[0]);
    pintaLinea(listas);
    var zona = selProvincia.value
      ? selProvincia.options[selProvincia.selectedIndex].text
      : "España entera (todas las gasolineras juntas)";
    var nombre = NOMBRES[listas[0].consulta.combustible];
    document.getElementById("nota-linea").textContent = "Media diaria · " + zona + " · " + fechaCorta(listas[0].consulta.desde) + " a " + fechaCorta(listas[0].consulta.hasta);
    document.getElementById("nota-barras").textContent = "Media del periodo por provincia · " + nombre + " · " + fechaCorta(listas[0].consulta.desde) + " a " + fechaCorta(listas[0].consulta.hasta) + ". Pasa el ratón por una barra para ver mínimo y máximo.";
    aviso(puntos ? "" : "No hay datos en este rango.", !puntos);
    var parametros = "?combustible=" + elegidos[0] + "&desde=" + desde.value + "&hasta=" + hasta.value;
    return pide("/api/comparativa" + parametros).then(pintaBarras);
  }).catch(function (error) { aviso("Error: " + error.message, true); });
  guardaUrl();
}

function aplicarRango(dias) {
  hasta.value = rango.hasta;
  desde.value = dias ? fechaMenos(rango.hasta, dias) : rango.desde;
  marcarBoton(dias);
  dibujar();
}
function marcarBoton(dias) {
  var botones = document.querySelectorAll("[data-dias],[data-todo]");
  for (var i = 0; i < botones.length; i++) {
    var suyo = botones[i].dataset.dias ? Number(botones[i].dataset.dias) : 0;
    botones[i].setAttribute("aria-pressed", String(suyo === dias));
  }
}

// ---------------------------------------------------------------- CSV
function descargarCsv() {
  if (!series.length) { aviso("Todavía no hay datos que descargar.", true); return; }
  var fechas = {};
  series.forEach(function (lista) { lista.filas.forEach(function (f) { fechas[f.fecha] = true; }); });
  var ordenadas = Object.keys(fechas).sort();
  var cabecera = ["fecha"].concat(series.map(function (l) { return NOMBRES[l.consulta.combustible]; }));
  var lineas = [cabecera.join(";")];
  ordenadas.forEach(function (fecha) {
    var fila = [fecha];
    series.forEach(function (lista) {
      var encontrada = null;
      for (var i = 0; i < lista.filas.length; i++) {
        if (lista.filas[i].fecha === fecha) { encontrada = lista.filas[i]; break; }
      }
      fila.push(encontrada ? String(encontrada.medio).replace(".", ",") : "");
    });
    lineas.push(fila.join(";"));
  });
  var zona = selProvincia.value ? selProvincia.value : "espana";
  var nombre = "carburantes-" + zona + "-" + desde.value + "_" + hasta.value + ".csv";
  var texto = "\\ufeff" + lineas.join("\\r\\n");
  var enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

// ---------------------------------------------------------------- URL
function guardaUrl() {
  var parametros = [];
  if (selProvincia.value) parametros.push("p=" + selProvincia.value);
  if (desde.value) parametros.push("d=" + desde.value);
  if (hasta.value) parametros.push("h=" + hasta.value);
  var elegidos = marcados();
  if (elegidos.length && elegidos.length < 3) parametros.push("c=" + elegidos.join(","));
  var url = location.pathname + (parametros.length ? "?" + parametros.join("&") : "");
  history.replaceState(null, "", url);
}
function leeUrl() {
  var parametros = new URLSearchParams(location.search);
  var provincia = parametros.get("p") || "";
  if (!/^\\d{2}$/.test(provincia)) provincia = "";
  var combustibles = parametros.get("c");
  if (combustibles) {
    var lista = combustibles.split(",").filter(function (c) { return NOMBRES[c]; });
    if (lista.length) {
      var botones = cajaCombustibles.querySelectorAll("[data-c]");
      for (var i = 0; i < botones.length; i++) {
        botones[i].setAttribute("aria-pressed", String(lista.indexOf(botones[i].dataset.c) !== -1));
      }
    }
  }
  return { desde: parametros.get("d"), hasta: parametros.get("h"), provincia: provincia };
}

// ---------------------------------------------------------------- arranque
cajaCombustibles.addEventListener("click", function (evento) {
  var boton = evento.target.closest("[data-c]");
  if (!boton) return;
  boton.setAttribute("aria-pressed", boton.getAttribute("aria-pressed") === "true" ? "false" : "true");
  dibujar();
});
selProvincia.addEventListener("change", dibujar);
desde.addEventListener("change", function () { marcarBoton(null); dibujar(); });
hasta.addEventListener("change", function () { marcarBoton(null); dibujar(); });
document.getElementById("csv").addEventListener("click", descargarCsv);
var botonesRango = document.querySelectorAll("[data-dias],[data-todo]");
for (var i = 0; i < botonesRango.length; i++) {
  botonesRango[i].addEventListener("click", function (evento) {
    var boton = evento.currentTarget;
    aplicarRango(boton.dataset.dias ? Number(boton.dataset.dias) : 0);
  });
}

var pedido = leeUrl();
pide("/api/rango").then(function (datos) {
  rango.desde = datos.desde;
  rango.hasta = datos.hasta;
  if (!rango.hasta) { aviso("La base todavía no tiene datos.", true); return; }
  datos.provincias.forEach(function (p) {
    var opcion = document.createElement("option");
    opcion.value = p.codigo;
    opcion.textContent = p.nombre.toLowerCase().replace(/(^|\\s)\\S/g, function (l) { return l.toUpperCase(); });
    selProvincia.appendChild(opcion);
  });
  var dias = Math.round((new Date(new Date().toISOString().slice(0, 10)) - new Date(rango.hasta)) / 86400000);
  var meta = document.getElementById("meta");
  meta.innerHTML = "";
  var piezas = [
    ["<b>" + datos.filas.toLocaleString("es-ES") + "</b> filas de precio"],
    ["Historia del <b>" + fechaCorta(rango.desde) + "</b> al <b>" + fechaCorta(rango.hasta) + "</b>"],
    ["Fuente: Ministerio para la Transición Ecológica"]
  ];
  piezas.forEach(function (pieza) {
    var span = document.createElement("span");
    span.innerHTML = pieza[0];
    meta.appendChild(span);
  });
  if (dias > 2) {
    var nota = document.createElement("span");
    nota.className = "aviso-cns";
    nota.textContent = "El Ministerio aún no ha publicado los días siguientes.";
    meta.appendChild(nota);
  }
  if (pedido.provincia) selProvincia.value = pedido.provincia;
  desde.min = rango.desde;
  desde.max = rango.hasta;
  hasta.min = rango.desde;
  hasta.max = rango.hasta;
  if (pedido.desde && pedido.hasta) {
    desde.value = pedido.desde;
    hasta.value = pedido.hasta;
    marcarBoton(null);
    dibujar();
  } else {
    aplicarRango(365);
  }
}).catch(function (error) { aviso("Error: " + error.message, true); });
</script>
</body>
</html>`;
