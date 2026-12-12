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
  color-scheme:light;
  --fondo:#eef1f6; --panel:#ffffff; --panel-2:#f8fafc;
  --tinta:#0b1220; --tenue:#5b6472; --borde:#dfe4ec; --acento:#1d4ed8;
  --verde:#0b7a5a; --rojo:#b42318;
  --goa:#2563eb; --g95:#dc2626; --g98:#0f9d58;
  --sombra:0 1px 2px rgba(11,18,32,.06), 0 14px 30px -18px rgba(11,18,32,.35);
  --app-fondo:#fff8ee; --app-borde:#f0d9b8;
}
@media (prefers-color-scheme:dark){
  :root:not([data-tema="claro"]){
    color-scheme:dark;
    --fondo:#0a0e15; --panel:#131a24; --panel-2:#0f151e;
    --tinta:#eef1f6; --tenue:#98a2b3; --borde:#222c3a; --acento:#7aa2ff;
    --verde:#4ade80; --rojo:#f87171;
    --goa:#7aa2ff; --g95:#ff8f8f; --g98:#5fd68a;
    --sombra:0 1px 2px rgba(0,0,0,.4), 0 18px 36px -22px rgba(0,0,0,.9);
    --app-fondo:#1b1510; --app-borde:#3a2b1c;
  }
}
:root[data-tema="oscuro"]{
  color-scheme:dark;
  --fondo:#0a0e15; --panel:#131a24; --panel-2:#0f151e;
  --tinta:#eef1f6; --tenue:#98a2b3; --borde:#222c3a; --acento:#7aa2ff;
  --verde:#4ade80; --rojo:#f87171;
  --goa:#7aa2ff; --g95:#ff8f8f; --g98:#5fd68a;
  --sombra:0 1px 2px rgba(0,0,0,.4), 0 18px 36px -22px rgba(0,0,0,.9);
  --app-fondo:#1b1510; --app-borde:#3a2b1c;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;background:var(--fondo);color:var(--tinta);
  font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  -webkit-font-smoothing:antialiased;
}
main{max-width:1080px;margin:0 auto;padding:0 20px 72px}
h1,h2{font-family:Georgia,"Iowan Old Style","Palatino Linotype",serif;font-weight:600}
h1{font-size:clamp(2rem,4.6vw,2.9rem);line-height:1.06;letter-spacing:-0.02em;margin:0 0 14px}
h2{font-size:1.16rem;letter-spacing:-0.01em;margin:0}
p{margin:0 0 12px}
a{color:var(--acento);text-decoration:none;border-bottom:1px solid rgba(29,78,216,.3)}
a:hover{border-bottom-color:currentColor}
.tarjeta{
  background:var(--panel);border:1px solid var(--borde);border-radius:16px;
  box-shadow:var(--sombra);padding:22px;
}
/* ---------------------------------------------------------------- portada */
.cabecera{
  position:relative;
  margin:0 -20px 26px;padding:44px 20px 34px;
  background:linear-gradient(180deg,var(--panel) 0%,var(--panel-2) 100%);
  border-bottom:1px solid var(--borde);
}
.cabecera-interior{
  max-width:1040px;margin:0 auto;display:grid;gap:26px;
  grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:end;
}
@media (max-width:820px){.cabecera-interior{grid-template-columns:1fr;gap:22px}}
.eyebrow{
  display:inline-flex;align-items:center;gap:8px;margin:0 0 16px;
  font-size:.7rem;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--tenue);
}
.eyebrow::before{content:"";width:22px;height:2px;background:var(--acento);border-radius:2px}
.entradilla{font-size:1.02rem;line-height:1.6;max-width:52ch;color:var(--tenue);margin:0}
.destacado{
  background:var(--panel);border:1px solid var(--borde);border-radius:16px;
  box-shadow:var(--sombra);padding:20px 22px;justify-self:stretch;
}
.tema{
  position:absolute;top:14px;right:18px;padding:6px 13px;border-radius:999px;
  font-size:.78rem;font-weight:600;color:var(--tenue);background:var(--panel);
  border:1px solid var(--borde);
}
.tema:hover{color:var(--tinta)}
.destacado-fuentes{display:flex;gap:5px;flex-wrap:wrap;margin:0 0 12px}
.destacado-fuentes button{
  border-radius:999px;padding:3px 10px;font-size:.72rem;font-weight:600;
  background:var(--panel-2);color:var(--tenue);border:1px solid transparent;
  display:inline-flex;align-items:center;gap:6px;min-height:0;line-height:1.5;
}
.destacado-fuentes button:hover{color:var(--tinta)}
.destacado-fuentes button[aria-pressed="true"]{color:var(--tinta);border-color:var(--borde);background:var(--panel)}
.destacado-fuentes .punto{width:7px;height:7px;border-radius:50%;background:var(--tono);flex:none}
.destacado-fuentes [data-f="GOA"]{--tono:var(--goa)}
.destacado-fuentes [data-f="G95E5"]{--tono:var(--g95)}
.destacado-fuentes [data-f="G98E5"]{--tono:var(--g98)}
.destacado .etiqueta{
  display:flex;align-items:center;gap:8px;
  font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--tenue);margin-bottom:10px;
}
.destacado .punto{width:9px;height:9px;border-radius:50%;background:var(--goa);flex:none}
.destacado .valor{
  display:block;font-size:2.6rem;line-height:1;letter-spacing:-0.03em;
  font-variant-numeric:tabular-nums;font-weight:700;
}
.destacado .valor small{font-size:1rem;font-weight:500;letter-spacing:0;color:var(--tenue);margin-left:4px}
.destacado .pie-cifra{
  display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;
  font-size:.84rem;color:var(--tenue);font-variant-numeric:tabular-nums;
}
.delta{
  display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;
  font-size:.8rem;font-weight:600;font-variant-numeric:tabular-nums;
  background:rgba(11,122,90,.1);color:var(--verde);
}
.delta.sube{background:rgba(180,35,24,.1);color:var(--rojo)}
.delta.plano{background:rgba(91,100,114,.12);color:var(--tenue)}
/* ---------------------------------------------------------------- controles */
.barra-tarjeta{padding:16px 18px;margin-bottom:22px}
.barra{display:flex;flex-wrap:wrap;gap:16px 20px;align-items:flex-end}
.campo{display:flex;flex-direction:column;gap:6px;min-width:0}
.campo > span,.rangos > span{
  font-size:.68rem;letter-spacing:.11em;text-transform:uppercase;color:var(--tenue);font-weight:600;
}
select,input[type="date"],button{
  font:inherit;color:var(--tinta);background:var(--panel);
  border:1px solid var(--borde);border-radius:9px;padding:8px 11px;line-height:1.3;
  transition:border-color .12s ease, box-shadow .12s ease;
}
select:hover,input[type="date"]:hover,button:hover{border-color:var(--tenue)}
select:focus-visible,input:focus-visible,button:focus-visible{
  outline:none;border-color:var(--acento);box-shadow:0 0 0 3px rgba(29,78,216,.16);
}
input[type="date"]{font-variant-numeric:tabular-nums}
button{cursor:pointer;background:var(--panel)}
.chips{display:flex;gap:7px;flex-wrap:wrap}
.chip{
  border-radius:999px;padding:7px 13px;display:inline-flex;align-items:center;gap:7px;
  font-size:.88rem;font-weight:500;background:var(--panel-2);
}
.chip .punto{width:9px;height:9px;border-radius:50%;background:var(--tono);flex:none}
.chip[data-c="GOA"]{--tono:var(--goa)}
.chip[data-c="G95E5"]{--tono:var(--g95)}
.chip[data-c="G98E5"]{--tono:var(--g98)}
.chip[aria-pressed="false"]{color:var(--tenue)}
.chip[aria-pressed="false"] .punto{opacity:.3}
.chip[aria-pressed="true"]{border-color:var(--tono);box-shadow:inset 0 0 0 1px var(--tono)}
.rangos{display:flex;gap:6px;align-items:flex-end}
.rangos button{padding:7px 12px;font-size:.86rem;border-radius:999px;background:var(--panel-2)}
.rangos button[aria-pressed="true"]{background:var(--tinta);border-color:var(--tinta);color:var(--panel);font-weight:600}
/* ---------------------------------------------------------------- cifras */
.cifras{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:0 0 18px;padding:0}
.cifra{
  background:var(--panel);border:1px solid var(--borde);border-radius:14px;
  box-shadow:var(--sombra);padding:14px 16px 15px;min-width:0;
}
.cifra dt{font-size:.66rem;letter-spacing:.1em;text-transform:uppercase;color:var(--tenue);margin:0 0 7px;font-weight:600}
.cifra dd{margin:0;font-size:1.42rem;line-height:1.15;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-0.02em;white-space:nowrap}
.cifra small{display:block;margin-top:4px;font-size:.74rem;color:var(--tenue);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.meta{margin:0 0 16px;font-size:.8rem;line-height:1.5;color:var(--tenue);font-variant-numeric:tabular-nums}
.estado{margin:0 0 18px;font-size:.85rem;color:var(--tenue);min-height:1.3em}
.estado[data-malo="true"]{color:var(--rojo)}
/* ---------------------------------------------------------------- gráficas */
.bloque{margin-bottom:18px}
.tarjeta-cabecera{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline;justify-content:space-between;margin-bottom:16px}
.nota{font-size:.83rem;color:var(--tenue);margin:0;font-variant-numeric:tabular-nums}
.lienzo{position:relative;height:360px}
.lienzo.alto{height:320px}
#acceso h3{font-size:.95rem;margin:0 0 6px}
.acceso{display:grid;grid-template-columns:1fr 1fr;gap:10px 34px}
.acceso > div{min-width:0}
@media (max-width:820px){.acceso{grid-template-columns:1fr;gap:22px}}
.acceso p{font-size:.9rem;color:var(--tenue);margin:0 0 8px;overflow-wrap:anywhere}
pre{
  margin:8px 0 12px;padding:12px 14px;max-width:100%;
  white-space:pre;overflow-x:auto;overscroll-behavior-x:contain;
  background:var(--panel-2);border:1px solid var(--borde);border-radius:10px;
  font-size:.79rem;line-height:1.55;
}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}
.pie{margin:30px 0 0;font-size:.8rem;line-height:1.7;color:var(--tenue)}
.pie a{color:inherit;border-bottom-color:var(--borde)}
/* ---------------------------------------------------------------- banner app */
.app{
  display:flex;flex-wrap:wrap;align-items:center;gap:16px 22px;
  padding:14px 18px;margin-bottom:16px;
  background:var(--app-fondo);border:1px solid var(--app-borde);border-radius:16px;
  box-shadow:var(--sombra);
}
.app-icono{width:48px;height:48px;border-radius:11px;flex:0 0 auto}
.app-texto{flex:1 1 280px;min-width:0}
.app-texto h2{font-size:1.06rem;margin:0 0 2px}
.app-texto p{margin:0;font-size:.86rem;line-height:1.5;color:var(--tenue)}
.app-badges{display:flex;flex-wrap:wrap;align-items:center;gap:10px;flex:0 0 auto}
.app-badges a{display:block;border-bottom:0;line-height:0}
.app-badges a:focus-visible{outline:2px solid var(--acento);outline-offset:3px;border-radius:8px}
.app-badges img{height:36px;width:auto;display:block;border-radius:7px}
/* ---------------------------------------------------------------- móvil */
@media (max-width:760px){
  main{padding:0 14px 56px}
  .cabecera{margin:0 -14px 20px;padding:30px 14px 26px}
  h1{font-size:1.78rem;line-height:1.12}
  .entradilla{font-size:.96rem}
  .destacado{padding:16px 18px}
  .tema{top:10px;right:12px;min-height:0;padding:5px 11px}
  .destacado-fuentes button{min-height:0;padding:3px 9px}
  .destacado .valor{font-size:2.1rem}
  .barra{gap:13px}
  .campo{flex:1 1 140px}
  .barra > .campo:first-child,.barra > .campo:nth-child(2){flex-basis:100%}
  select,input[type="date"]{width:100%;min-height:42px;font-size:.95rem}
  button{min-height:42px;font-size:.95rem}
  #csv{width:100%}
  .rangos{flex-wrap:wrap;align-items:stretch}
  .rangos > div{display:flex;gap:6px;flex-wrap:wrap;width:100%}
  .barra > .campo:last-child{flex-basis:100%}
  .rangos button{width:auto;flex:0 0 auto;min-height:38px;padding:7px 12px}
  .chip{width:auto;flex:0 0 auto;min-height:36px;padding:6px 10px;font-size:.84rem;gap:5px;white-space:nowrap}
  .chips{gap:5px}
  .cifras{grid-template-columns:1fr 1fr;gap:10px}
  .cifra dd{font-size:1.18rem}
  .lienzo{height:300px}
  .tarjeta{padding:16px;border-radius:14px}
  .tarjeta-cabecera{margin-bottom:12px}
}
</style>
</head>
<body>
<main>

<header class="cabecera">
  <button type="button" class="tema" id="tema" aria-label="Cambiar entre tema claro y oscuro">Oscuro</button>
  <div class="cabecera-interior">
    <div>
      <p class="eyebrow">Carburantes · España</p>
      <h1>Precio del carburante, día a día</h1>
      <p class="entradilla">
        Precio medio diario de la gasolina y el gasóleo en España, provincia a provincia,
        con los datos que publica cada día el Ministerio.
      </p>
    </div>
    <div class="destacado" id="destacado">
      <div class="destacado-fuentes" id="destacado-fuentes" role="group" aria-label="Combustible de la cabecera"></div>
      <div class="etiqueta"><i class="punto" id="destacado-punto"></i><span id="destacado-etiqueta">Cargando…</span></div>
      <strong class="valor" id="destacado-valor">—</strong>
      <div class="pie-cifra" id="destacado-pie"></div>
    </div>
  </div>
</header>

<section class="app" aria-labelledby="app-titulo">
  <img class="app-icono" src="data:image/webp;base64,UklGRkoFAABXRUJQVlA4WAoAAAAQAAAAPwAAPwAAQUxQSMoAAAABgBzbtqrofJlCDu6E4FFBHBSxaAQUabiN9f572u109bArIhi2bRsmitvuA2sn4JUgAhr96cqdP4D7atpvAFGA94RAb3zhj3IZ94Dwg6SHJC3xnxpPjOQwjfBdCgua8Ycx46KA8E0yZz4o4MFzBiGCKLV8jWaXqSiIMXqNakeI0XyNbpsI5jTdGOdB9eYU4rfqQHmTxsGUiXISTnfUfnBHOa7Pvw/8/b1J3xv1vVXfm/W9Xe8Nem/Re5Pe2+TeKPdWuTf/Cm+X/zcAVlA4IFoEAABwFQCdASpAAEAAPmEoj0UkIqEWDVcwQAYEtgBOmUI689V/Jz2E6m/Y/wBwmJTezrmA+CnqZ/OvotebB6yvMZ5vn6Z+1X/AekB1Lnogfpn6ZfsoTMwa/vdl14dDmHVv/6kyisQrzXy4V1nW+eBw6f97yddrElIYet9I44FUuf6lvQxg5cHVgelQJSs4ee42xw2pq466Nd33cjGSBWtF0aRCPFaXgTWcWTrESxxcaqv5Y0YuWAAA/v8egSe5xQdO4FaBnRx6V0Q8DA+puYFRUnGW5qPSdp+CfTXN/x3zw/H47PyzV+bpDZYGJGVs7KU22kwr+1Lqrvym68GgSQZHFshDmUXAsr2j9qrG6RMQHAbdLV1UfAFqwIk19XUFL+6Hr2NAufJEQM6ydjZpynMrmvcgfCbd0ym8WjCSyAeN8tSEUs2+VoJHJL0SaMcv+7i9o9TDlx7nm0JcxVE1r5BliXnyrGPFWDmbHwem/2uqk21QMXMKBH/p5sNL/4Qv38zv1z5gFFRVnfJpQLTp742hLQYDQbqkFBGD1Q+yO9Onop4XaZasn5G0NYZ5hueATikyYb9aFEQFk8M+x8kRfrfikHLNQLva6xAAgkIkK7orMUL+UeI+dsm+Z7DrExP1Gzkt/vKx3UMmj/780nSsuC5arkIx4j/XM8f+JAkYpB/ty75AGjze4ex2J0oWLvYkql2T1siAXuwdZpU3rs1h7hrLVcELLaDbiIhI3vhotLn9tff/huXPftYZO8m3ltZTdW2cXn/xUrXFjLzG83q5mP+flEWH5s03Kc9Sy2fn9nTQ8o6gsc4aMnKdJwyiuXIxo6Vfz0PbG0Uo839VbNQBepVEKahWp71ksdHJ/x0oKWoOXk+vERwIiyN9kfuH+sqx8gX1oVol/irEXt+l0VfxPS8BMmu8guL+i/B3IqUkJKc46W/ScaaayjDhjfIk3tqG07/OpGUy5gN2+9C6K6SwSFRZHLvZW4Lw+EMH103GJ/7m6hwHnTM0yoRAFNYH0ro+UM5eika3sPe38vs9a+dRTSoAfJbon317Gv+f+LEMAlNk20UKAawcl5fimwTX6jB8Jpo4TDCNrtKTuhOI2KD5UwN/kYYe+qXhjaKi0Mv5nDqtGKT7QcgmjChLJbjIzJ+eUsQYUmG7iEv90Ax3FIEi5IWexc7LT7+3kC7t4Ia3aD0Humrn0na15PFZ+2z8UAtq1dK3I/CjhOXfwsHhXz/x/yjOgEyHQxFT7+/vjoP0mBTWqL4szzh+74yS96eAfHEZY7mbfAHPBizmbTyPaeFkQqm+50Av78fzLulvJJ3Szp+7peKi8n8Lrnu6TgNKU7Yjtvw/ai//W7BLEsMq1i+R6Wz8/RcZkBcdrBMO4XdcTXP7RcVdtSSUF3v6HlV2fPdsCHTt54QFz//rdeFGVgQWnQ31BS/9br7oCX11P4cWk1FDOWDhB6AfY/uljjIEdzjUaU2qHyjnLx4UJpVAAAAA" alt="" width="48" height="48" loading="lazy" decoding="async">
  <div class="app-texto">
    <h2 id="app-titulo">Balizas España</h2>
    <p>Balizas V-16, radares, cámaras e incidencias de tráfico en tiempo real. También las gasolineras.</p>
  </div>
  <div class="app-badges">
    <a href="https://apps.apple.com/es/app/balizas-espa%C3%B1a/id6757344393" target="_blank" rel="noopener" aria-label="Balizas España en el App Store">
      <img src="https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/es-es?size=250x83" alt="Descargar en el App Store" width="108" height="36" loading="lazy" decoding="async">
    </a>
    <a href="https://play.google.com/store/apps/details?id=com.paoloac.balizasespana" target="_blank" rel="noopener" aria-label="Balizas España en Google Play">
      <img src="https://play.google.com/intl/es_es/badges/static/images/badges/es_badge_web_generic.png" alt="Disponible en Google Play" width="93" height="36" loading="lazy" decoding="async">
    </a>
  </div>
</section>

<section class="tarjeta barra-tarjeta">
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
      <button type="button" id="csv">Descargar CSV</button>
    </div>
  </div>
</section>

<p class="meta" id="meta" hidden></p>
<dl class="cifras" id="cifras" aria-live="polite"></dl>
<p class="estado" id="estado" role="status"></p>

<section class="bloque tarjeta">
  <div class="tarjeta-cabecera">
    <h2>Evolución del precio medio</h2>
    <p class="nota" id="nota-linea">Media diaria de las gasolineras de la zona elegida.</p>
  </div>
  <div class="lienzo"><canvas id="linea" aria-label="Gráfico de evolución del precio medio" role="img"></canvas></div>
</section>

<section class="bloque tarjeta">
  <div class="tarjeta-cabecera">
    <h2>Comparativa entre provincias</h2>
    <p class="nota" id="nota-barras">Media del periodo elegido, de la más barata a la más cara.</p>
  </div>
  <div class="lienzo alto" id="caja-barras"><canvas id="barras" aria-label="Gráfico de comparativa por provincia" role="img"></canvas></div>
</section>

<section class="bloque tarjeta" id="acceso">
  <div class="tarjeta-cabecera"><h2>Cómo usar estos datos</h2></div>
  <div class="acceso">
    <div>
      <h3>Programa para el ordenador</h3>
      <p>Para consultar desde la terminal el precio de hoy, el de una fecha concreta, la serie de un combustible o la ficha de una gasolinera. Necesita Python 3.9 o superior y no pide claves.</p>
      <pre>git clone https://github.com/paoloacx/carburantes-cli.git
cd carburantes-cli
./carburantes precio --provincia Madrid --limite 5
./carburantes serie --provincia Madrid --producto GOA</pre>
      <p><a href="https://github.com/paoloacx/carburantes-cli">github.com/paoloacx/carburantes-cli</a> — instrucciones en el README.</p>
      <h3 style="margin-top:20px">Para una web o una aplicación</h3>
      <p>Los mismos datos en JSON, sin claves:
      <a href="/api/rango"><code>/api/rango</code></a>,
      <a href="/api/evolucion?combustible=GOA"><code>/api/evolucion</code></a>,
      <a href="/api/comparativa?combustible=GOA"><code>/api/comparativa</code></a> y
      <a href="/api/estado"><code>/api/estado</code></a>.</p>
    </div>
    <div>
      <h3>Desde un asistente de IA</h3>
      <p>Esta misma dirección es un servidor <a href="https://modelcontextprotocol.io">MCP</a>: se añade con una URL, sin claves. Contesta por el precio actual, las gasolineras más baratas, la ficha de una estación y el histórico.</p>
      <pre>{
  "mcpServers": {
    "carburantes": {
      "url": "https://carburantes-precios.paolocorreyero.workers.dev/mcp"
    }
  }
}</pre>
      <p>Los límites son los del Ministerio: una provincia por consulta y 20 resultados como máximo.</p>
    </div>
  </div>
</section>

<p class="pie">
  Fuente: <a href="https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/">precios de carburantes</a>
  del Ministerio para la Transición Ecológica y el Reto Demográfico.
  <br>En «España entera» la media cuenta todas las gasolineras juntas, no la media de las provincias. La comparativa va por meses completos.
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
var destacado = null;
var grafica = null;
var barras = null;

function tono(nombre) {
  return getComputedStyle(document.documentElement).getPropertyValue("--" + nombre).trim();
}
function colorDe(combustible) {
  return combustible === "GOA" ? tono("goa") : combustible === "G95E5" ? tono("g95") : tono("g98");
}
function conAlfa(color, alfa) {
  var limpio = color.replace("#", "");
  if (limpio.length !== 6) return color;
  var r = parseInt(limpio.slice(0, 2), 16), g = parseInt(limpio.slice(2, 4), 16), b = parseInt(limpio.slice(4, 6), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alfa + ")";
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
function etiquetaEje(iso, largo) {
  var partes = iso.split("-");
  var fecha = new Date(Date.UTC(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2])));
  if (largo) {
    return fecha.toLocaleDateString("es-ES", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  return fecha.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}
function capitalizar(texto) {
  return texto.toLowerCase().replace(/(^|\\s|\\/|-)\\S/g, function (letra) { return letra.toUpperCase(); });
}
function nombreProvincia(nombre) {
  var texto = String(nombre).trim();
  var parentesis = texto.match(/^([^(]+?)\\s*\\(([^)]+)\\)$/);
  if (parentesis) texto = parentesis[2] + " " + parentesis[1];
  return capitalizar(texto).replace(/\\bDe\\b/g, "de");
}

// ---------------------------------------------------------------- portada
function pintaDestacado(lista) {
  var etiqueta = document.getElementById("destacado-etiqueta");
  var valor = document.getElementById("destacado-valor");
  var pie = document.getElementById("destacado-pie");
  if (!lista || !lista.filas.length) {
    etiqueta.textContent = "Sin datos en este rango";
    valor.textContent = "—";
    pie.textContent = "";
    return;
  }
  var filas = lista.filas;
  var ultimo = filas[filas.length - 1];
  var primero = filas[0];
  var cambio = ultimo.medio - primero.medio;
  etiqueta.textContent = NOMBRES[lista.consulta.combustible] + " · último dato";
  document.getElementById("destacado-punto").style.background = colorDe(lista.consulta.combustible);
  valor.innerHTML = "";
  valor.appendChild(document.createTextNode(dinero(ultimo.medio)));
  var sufijo = document.createElement("small");
  sufijo.textContent = "por litro";
  valor.appendChild(sufijo);
  pie.innerHTML = "";
  if (filas.length > 1) {
    var chip = document.createElement("span");
    var plano = Math.abs(cambio) < 0.0005;
    chip.className = "delta" + (plano ? " plano" : cambio > 0 ? " sube" : "");
    chip.textContent = (plano ? "sin cambios" : (cambio > 0 ? "▲ +" : "▼ −") + dinero(Math.abs(cambio)).replace(" €", "") + " €");
    chip.title = "Variación entre el primer y el último dato del periodo";
    pie.appendChild(chip);
    var dias = document.createElement("span");
    dias.textContent = "en " + filas.length + " días";
    pie.appendChild(dias);
  }
  var cuando = document.createElement("span");
  cuando.textContent = fechaCorta(ultimo.fecha);
  pie.appendChild(cuando);
}

function serieDe(combustible) {
  for (var i = 0; i < series.length; i++) {
    if (series[i].consulta.combustible === combustible) return series[i];
  }
  return series[0];
}

function pintaFuentes() {
  var caja = document.getElementById("destacado-fuentes");
  caja.innerHTML = "";
  if (series.length < 2) { caja.hidden = true; return; }
  caja.hidden = false;
  series.forEach(function (lista) {
    var boton = document.createElement("button");
    boton.type = "button";
    boton.dataset.f = lista.consulta.combustible;
    boton.setAttribute("aria-pressed", String(lista.consulta.combustible === destacado));
    var punto = document.createElement("i");
    punto.className = "punto";
    boton.appendChild(punto);
    boton.appendChild(document.createTextNode(NOMBRES[lista.consulta.combustible]));
    boton.addEventListener("click", function () {
      destacado = lista.consulta.combustible;
      pintaFuentes();
      pintaDestacado(serieDe(destacado));
      pintaCifras(serieDe(destacado));
      guardaUrl();
    });
    caja.appendChild(boton);
  });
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
  var datos = [
    ["Último dato", dinero(ultimo.medio), fechaCorta(ultimo.fecha)],
    ["Media del periodo", dinero(media), filas.length + (filas.length === 1 ? " día" : " días")],
    ["Mínimo", dinero(minimo.medio), fechaCorta(minimo.fecha)],
    ["Máximo", dinero(maximo.medio), fechaCorta(maximo.fecha)],
    ["Variación", signo + dinero(Math.abs(cambio)), primero.fecha === ultimo.fecha ? "—" : "desde " + fechaCorta(primero.fecha)]
  ];
  for (var j = 0; j < datos.length; j++) {
    var caja = document.createElement("div");
    caja.className = "cifra";
    var dt = document.createElement("dt");
    dt.textContent = datos[j][0];
    var dd = document.createElement("dd");
    dd.textContent = datos[j][1];
    var pequeño = document.createElement("small");
    pequeño.textContent = datos[j][2];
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
  var lienzo = document.getElementById("linea");
  var contexto = lienzo.getContext("2d");
  var alto = lienzo.parentNode.clientHeight || 360;
  var conjuntos = listas.map(function (lista) {
    var porFecha = {};
    lista.filas.forEach(function (f) { porFecha[f.fecha] = f; });
    var color = colorDe(lista.consulta.combustible);
    var degradado = null;
    if (listas.length === 1 && contexto) {
      degradado = contexto.createLinearGradient(0, 0, 0, alto);
      degradado.addColorStop(0, conAlfa(color, 0.22));
      degradado.addColorStop(1, conAlfa(color, 0.01));
    }
    return {
      label: NOMBRES[lista.consulta.combustible] || lista.consulta.combustible,
      data: etiquetas.map(function (f) { return porFecha[f] ? porFecha[f].medio : null; }),
      borderColor: color,
      backgroundColor: degradado || color,
      fill: Boolean(degradado),
      borderWidth: 2.2,
      pointRadius: 0,
      pointHoverRadius: 4,
      pointHoverBorderWidth: 0,
      tension: 0.25,
      spanGaps: true
    };
  });
  var tinta = tono("tinta");
  var tenue = tono("tenue");
  var borde = tono("borde");
  var largo = etiquetas.length > 1 &&
    (new Date(etiquetas[etiquetas.length - 1]) - new Date(etiquetas[0])) > 320 * 86400000;
  if (grafica) grafica.destroy();
  grafica = new Chart(lienzo, {
    type: "line",
    data: { labels: etiquetas, datasets: conjuntos },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          align: "start",
          labels: {
            usePointStyle: true, pointStyle: "circle", boxWidth: 9, boxHeight: 9,
            color: tinta, padding: 18, font: { size: 12.5 }
          }
        },
        tooltip: {
          backgroundColor: tinta, padding: 11, cornerRadius: 8, displayColors: true, boxPadding: 5,
          callbacks: {
            title: function (items) { return fechaCorta(etiquetas[items[0].dataIndex]); },
            label: function (c) {
              return " " + c.dataset.label + ": " + (c.parsed.y === null ? "sin datos" : dinero(c.parsed.y));
            }
          }
        }
      },
      scales: {
        x: {
          ticks: {
            maxTicksLimit: 7, color: tenue, maxRotation: 0, autoSkip: true,
            font: { size: window.innerWidth < 700 ? 10 : 11 },
            callback: function (valor) {
              var iso = typeof valor === "string" ? valor : etiquetas[valor];
              if (!iso) return "";
              return etiquetaEje(iso, largo);
            }
          },
          grid: { display: false },
          border: { color: borde }
        },
        y: {
          ticks: { color: tenue, font: { size: 11 }, callback: function (v) { return v.toFixed(2) + " €"; } },
          grid: { color: borde, drawTicks: false },
          border: { display: false }
        }
      }
    }
  });
}

var etiquetasBarras = {
  id: "etiquetasBarras",
  afterDatasetsDraw: function (chart) {
    var meta = chart.getDatasetMeta(0);
    var ctx = chart.ctx;
    ctx.save();
    ctx.font = "600 10.5px -apple-system, 'Segoe UI', Roboto, sans-serif";
    ctx.fillStyle = tono("tenue");
    ctx.textBaseline = "middle";
    meta.data.forEach(function (barra, indice) {
      var valor = chart.data.datasets[0].data[indice];
      if (valor === null || valor === undefined) return;
      ctx.fillText(valor.toFixed(3).replace(".", ",") + " €", barra.x + 6, barra.y);
    });
    ctx.restore();
  }
};

function pintaBarras(datos) {
  var filas = datos.filas.slice();
  var elegida = selProvincia.value;
  var color = colorDe(datos.consulta.combustible);
  var apagado = tono("borde");
  var etiquetas = filas.map(function (f) { return nombreProvincia(f.nombre); });
  var valores = filas.map(function (f) { return f.medio; });
  var colores = filas.map(function (f) { return elegida && f.codigo !== elegida ? apagado : color; });
  var altoBarra = window.innerWidth < 700 ? 13 : 16;
  cajaBarras.style.height = Math.max(260, filas.length * altoBarra + 34) + "px";
  var tenue = tono("tenue");
  var borde = tono("borde");
  var tinta = tono("tinta");
  if (barras) barras.destroy();
  barras = new Chart(document.getElementById("barras"), {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: colores, borderWidth: 0, barPercentage: 0.7 }] },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      layout: { padding: { right: 58 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tinta, padding: 11, cornerRadius: 8,
          callbacks: {
            title: function (items) { return nombreProvincia(datos.filas[items[0].dataIndex].nombre); },
            label: function (c) {
              var fila = datos.filas[c.dataIndex];
              return [" " + dinero(fila.medio), " mín " + dinero(fila.minimo) + " · máx " + dinero(fila.maximo)];
            }
          }
        }
      },
      scales: {
        x: { display: false, grid: { display: false }, border: { display: false } },
        y: {
          ticks: { color: tenue, font: { size: window.innerWidth < 700 ? 9.5 : 10.5 }, autoSkip: false },
          grid: { display: false },
          border: { color: borde }
        }
      }
    },
    plugins: [etiquetasBarras]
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
    var disponibles = listas.map(function (l) { return l.consulta.combustible; });
    if (disponibles.indexOf(destacado) === -1) destacado = disponibles[0];
    var puntos = listas.reduce(function (total, l) { return total + l.filas.length; }, 0);
    pintaFuentes();
    pintaDestacado(serieDe(destacado));
    pintaCifras(serieDe(destacado));
    pintaLinea(listas);
    var zona = selProvincia.value
      ? selProvincia.options[selProvincia.selectedIndex].text
      : "España entera (todas las gasolineras juntas)";
    var nombre = NOMBRES[destacado];
    document.getElementById("nota-linea").textContent = zona + " · " + fechaCorta(listas[0].consulta.desde) + " a " + fechaCorta(listas[0].consulta.hasta);
    document.getElementById("nota-barras").textContent = nombre + " · media del periodo por provincia, de la más barata a la más cara";
    aviso(puntos ? "" : "No hay datos en este rango.", !puntos);
    var parametros = "?combustible=" + destacado + "&desde=" + desde.value + "&hasta=" + hasta.value;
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
  if (destacado) parametros.push("f=" + destacado);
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
  var favorito = parametros.get("f") || "";
  if (!NOMBRES[favorito]) favorito = "";
  return { desde: parametros.get("d"), hasta: parametros.get("h"), provincia: provincia, destacado: favorito };
}

// ---------------------------------------------------------------- tema
function temaGuardado() {
  try { return localStorage.getItem("carburantes-tema") || ""; } catch (e) { return ""; }
}
function temaActual() {
  var guardado = temaGuardado();
  if (guardado === "claro" || guardado === "oscuro") return guardado;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
}
function aplicaTema(tema) {
  if (tema === "claro" || tema === "oscuro") document.documentElement.dataset.tema = tema;
  else delete document.documentElement.dataset.tema;
  var boton = document.getElementById("tema");
  boton.textContent = tema === "oscuro" ? "Claro" : "Oscuro";
  boton.setAttribute("aria-label", tema === "oscuro" ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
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

aplicaTema(temaActual());
document.getElementById("tema").addEventListener("click", function () {
  var siguiente = temaActual() === "oscuro" ? "claro" : "oscuro";
  try { localStorage.setItem("carburantes-tema", siguiente); } catch (e) {}
  aplicaTema(siguiente);
  if (series.length) dibujar();
});

var pedido = leeUrl();
if (pedido.destacado && marcados().indexOf(pedido.destacado) !== -1) destacado = pedido.destacado;
pide("/api/rango").then(function (datos) {
  rango.desde = datos.desde;
  rango.hasta = datos.hasta;
  if (!rango.hasta) { aviso("Todavía no hay datos disponibles.", true); return; }
  datos.provincias.forEach(function (p) {
    var opcion = document.createElement("option");
    opcion.value = p.codigo;
    opcion.textContent = nombreProvincia(p.nombre);
    selProvincia.appendChild(opcion);
  });
  if (pedido.provincia) selProvincia.value = pedido.provincia;
  var dias = Math.round((new Date(new Date().toISOString().slice(0, 10)) - new Date(rango.hasta)) / 86400000);
  var meta = document.getElementById("meta");
  meta.hidden = false;
  var texto = datos.filas.toLocaleString("es-ES") + " precios diarios · del " + fechaCorta(rango.desde) + " al " + fechaCorta(rango.hasta) +
    " · fuente: Ministerio para la Transición Ecológica";
  if (dias > 2) texto += " · el Ministerio aún no ha publicado los días siguientes";
  meta.textContent = texto;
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
