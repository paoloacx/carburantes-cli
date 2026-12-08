#!/usr/bin/env python3
"""Carga la historia de precios de carburante en Cloudflare D1.

    python3 d1/cargar.py --desde 2025-12-01 --hasta 2026-11-29 --detalle 2

Descarga el fichero de cada día del Ministerio (12 MB, todas las provincias),
calcula la media, el mínimo, el máximo y el número de estaciones por provincia
y combustible, y lo inserta en `carburantes-agregado`. De los días más
recientes guarda además el detalle por gasolinera en una base por año
(`carburantes-detalle-AAAA`).

La carga va de lo más reciente hacia atrás, se puede cortar con `--max-filas`
y apunta cada día terminado en la tabla `carga`: volver a ejecutarlo continúa
donde lo dejó, sin duplicar filas (ON CONFLICT).

Por defecto solo carga el agregado (`--detalle 0`): el detalle por gasolinera
son 11.360 filas al día, así que se consulta en vivo con el MCP, que para eso
está. Con `--detalle N` se guardan los N días más recientes del rango pedido.

El cargador reparte el detalle en bases de 500 MB, no pasa de 4 GB en total y
mide el tamaño real al terminar.

La autenticación sale de `CLOUDFLARE_API_TOKEN` o, si no está, del token OAuth
que guarda `wrangler login`. La cuenta, de `CLOUDFLARE_ACCOUNT_ID` o de
`wrangler whoami`.
"""

import argparse
import datetime as dt
import json
import os
import pathlib
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

RAIZ = pathlib.Path(__file__).resolve().parent
API = "https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes"
CF = "https://api.cloudflare.com/client/v4"

# los tres combustibles que dibujan las gráficas
CAMPOS = (
    ("goa", "Precio Gasoleo A"),
    ("g95e5", "Precio Gasolina 95 E5"),
    ("g98e5", "Precio Gasolina 98 E5"),
)
ABREV = {"goa": "GOA", "g95e5": "G95E5", "g98e5": "G98E5"}

FILAS_POR_DIA = 52 * len(CAMPOS)
TOPE_BASE = 500 * 1024 ** 2
TOPE_TOTAL = 4 * 1024 ** 3
LLENO = int(TOPE_BASE * 0.95)  # a partir de aquí, el detalle sigue en otra base


# --------------------------------------------------------------------------
# utilidades
# --------------------------------------------------------------------------


def limpio(texto):
    return " ".join((texto or "").split())


def literal(valor):
    """Valor listo para un INSERT literal (SQLite escapa la comilla doblando)."""
    if valor is None:
        return "NULL"
    if isinstance(valor, bool):
        return "1" if valor else "0"
    if isinstance(valor, (int, float)):
        return repr(valor) if isinstance(valor, float) else str(valor)
    return "'" + str(valor).replace("'", "''") + "'"


def numero(texto):
    texto = (texto or "").strip()
    if not texto:
        return None
    try:
        return float(texto.replace(".", "").replace(",", ".")) if "," in texto else float(texto)
    except ValueError:
        return None


def contexto_ministerio():
    """El servidor del ministerio rechaza el saludo TLS por defecto (como el CLI)."""
    ctx = ssl.create_default_context()
    try:
        ctx.set_ciphers("DEFAULT@SECLEVEL=1")
    except ssl.SSLError:
        pass
    return ctx


def api_fecha(fecha):
    return fecha.strftime("%d-%m-%Y")


def bases_guardadas():
    ruta = RAIZ / "bases.json"
    if ruta.exists():
        return json.loads(ruta.read_text(encoding="utf-8"))
    return {"agregado": "", "detalle": {}}


def guardar_bases(datos):
    (RAIZ / "bases.json").write_text(json.dumps(datos, indent=2) + "\n", encoding="utf-8")


def rutas_wrangler():
    return [
        pathlib.Path.home() / "Library/Preferences/.wrangler/config/default.toml",
        pathlib.Path(os.environ.get("XDG_CONFIG_HOME", pathlib.Path.home() / ".config"))
        / ".wrangler/config/default.toml",
    ]


def token_de_wrangler():
    for ruta in rutas_wrangler():
        if not ruta.exists():
            continue
        for linea in ruta.read_text(encoding="utf-8", errors="replace").splitlines():
            if linea.strip().startswith("oauth_token"):
                return linea.split("=", 1)[1].strip().strip('"')
    return ""


def wrangler(*argumentos):
    return subprocess.run(
        ["npx", "--yes", "wrangler@4"] + list(argumentos),
        capture_output=True, text=True, timeout=300,
    )


def cuenta_de_wrangler():
    salida = wrangler("whoami").stdout
    encontrado = re.search(r"\b([0-9a-f]{32})\b", salida)
    if not encontrado:
        raise SystemExit("no encuentro la cuenta: pasa --cuenta o define CLOUDFLARE_ACCOUNT_ID")
    return encontrado.group(1)


# --------------------------------------------------------------------------
# Cloudflare
# --------------------------------------------------------------------------


class Nube:
    def __init__(self, cuenta, token):
        self.cuenta = cuenta
        self.token = token
        self.tamano = {}

    def peticion(self, metodo, ruta, datos=None, intentos=5):
        url = CF + ruta
        cuerpo = json.dumps(datos).encode("utf-8") if datos is not None else None
        for intento in range(intentos):
            peticion = urllib.request.Request(
                url,
                method=metodo,
                data=cuerpo,
                headers={"Authorization": "Bearer " + self.token, "Content-Type": "application/json"},
            )
            try:
                with urllib.request.urlopen(peticion, timeout=180) as respuesta:
                    return json.load(respuesta)
            except urllib.error.HTTPError as exc:
                detalle = exc.read().decode("utf-8", "replace")[:300]
                # el token OAuth de wrangler caduca cada hora y a veces contesta
                # 403 en vez de 401: se renueva y se reintenta
                if exc.code in (401, 403) and intento == 0:
                    wrangler("whoami")
                    self.token = os.environ.get("CLOUDFLARE_API_TOKEN") or token_de_wrangler()
                    continue
                if exc.code in (429, 500, 502, 503, 504) and intento < intentos - 1:
                    time.sleep(2 * (intento + 1))
                    continue
                raise SystemExit("Cloudflare {}: {}".format(exc.code, detalle))
            except (urllib.error.URLError, TimeoutError) as exc:
                if intento < intentos - 1:
                    time.sleep(2 * (intento + 1))
                    continue
                raise SystemExit("sin conexión con Cloudflare: {}".format(exc))
        raise SystemExit("Cloudflare no respondió")

    def consultar(self, base, sql, parametros=None):
        respuesta = self.peticion(
            "POST",
            "/accounts/{}/d1/database/{}/query".format(self.cuenta, base),
            {"sql": sql, "params": parametros or []},
        )
        if not respuesta.get("success"):
            raise SystemExit("D1: " + json.dumps(respuesta.get("errors"), ensure_ascii=False))
        return respuesta["result"][0]

    def insertar(self, base, tabla, columnas, filas, conflicto):
        """Inserta con valores literales: D1 solo admite 100 parámetros por consulta."""
        actualizan = ",".join(
            "{0}=excluded.{0}".format(c) for c in columnas if c not in conflicto.split(",")
        )
        return self.insertar_cola(
            base, tabla, columnas, filas,
            " ON CONFLICT ({}) DO UPDATE SET {}".format(conflicto, actualizan),
        )

    def insertar_cola(self, base, tabla, columnas, filas, cola):
        """Como `insertar`, pero con la cola de conflicto que haga falta.

        Las tablas derivadas no se sobrescriben: suman el día nuevo a lo que ya
        había, ponderando por número de estaciones.
        """
        if not filas:
            return 0
        cabecera = "INSERT INTO {} ({}) VALUES ".format(tabla, ",".join(columnas))
        escritas = 0
        trozo = []
        tamano = len(cabecera) + len(cola)
        for fila in filas:
            valores = "(" + ",".join(literal(valor) for valor in fila) + ")"
            if trozo and tamano + len(valores) + 1 > 60000:
                escritas += self._enviar(base, cabecera, trozo, cola)
                trozo, tamano = [], len(cabecera) + len(cola)
            trozo.append(valores)
            tamano += len(valores.encode("utf-8")) + 1
        if trozo:
            escritas += self._enviar(base, cabecera, trozo, cola)
        return escritas

    def _enviar(self, base, cabecera, valores, cola):
        return self.consultar(base, cabecera + ",".join(valores) + cola)["meta"].get("rows_written", 0)

    def ejecutar(self, base, sql):
        self.consultar(base, sql)

    def tamano_de(self, base):
        if base not in self.tamano:
            respuesta = self.peticion("GET", "/accounts/{}/d1/database/{}".format(self.cuenta, base))
            if not respuesta.get("success"):
                raise SystemExit("D1: " + json.dumps(respuesta.get("errors"), ensure_ascii=False))
            self.tamano[base] = int(respuesta["result"].get("file_size") or 0)
        return self.tamano[base]

    def olvidar_tamano(self, base):
        self.tamano.pop(base, None)

    def crear_base(self, nombre):
        respuesta = self.peticion(
            "POST",
            "/accounts/{}/d1/database".format(self.cuenta),
            {"name": nombre, "primary_location_hint": "weur"},
        )
        if not respuesta.get("success"):
            raise SystemExit("D1: " + json.dumps(respuesta.get("errors"), ensure_ascii=False))
        print("  base nueva: {} {}".format(nombre, respuesta["result"]["uuid"]))
        return respuesta["result"]["uuid"]


def esquema(nube, base, fichero):
    for sentencia in (RAIZ / fichero).read_text(encoding="utf-8").split(";"):
        if sentencia.strip():
            nube.ejecutar(base, sentencia.strip())


# --------------------------------------------------------------------------
# Ministerio
# --------------------------------------------------------------------------


def descargar(fecha, provincia="", intentos=4):
    url = API + "/EstacionesTerrestresHist/"
    if provincia:
        url += "FiltroProvincia/{}/{}/".format(api_fecha(fecha), provincia)
    else:
        url += api_fecha(fecha)
    for intento in range(intentos):
        try:
            with urllib.request.urlopen(url, timeout=180, context=contexto_ministerio()) as respuesta:
                return json.load(respuesta)
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            if intento == intentos - 1:
                raise
            time.sleep(1 + intento)
        except (urllib.error.URLError, TimeoutError):
            if intento == intentos - 1:
                raise
            time.sleep(1 + intento)
    return None


def agregar(estaciones):
    """[(provincia, combustible, medio, minimo, maximo, estaciones)]."""
    acumulado = {}
    for estacion in estaciones:
        provincia = limpio(estacion.get("IDProvincia"))
        if not provincia:
            continue
        for clave, campo in CAMPOS:
            precio = numero(estacion.get(campo))
            if precio is None:
                continue
            acumulado.setdefault((provincia, clave), []).append(precio)
    filas = []
    for (provincia, clave), precios in acumulado.items():
        filas.append((
            provincia,
            ABREV[clave],
            round(sum(precios) / len(precios), 3),
            round(min(precios), 3),
            round(max(precios), 3),
            len(precios),
        ))
    return filas


def detalle_de(estaciones, fecha):
    """[(fecha, id, provincia, municipio, rotulo, goa, g95e5, g98e5)]."""
    filas = []
    for estacion in estaciones:
        precios = [numero(estacion.get(campo)) for _, campo in CAMPOS]
        if all(precio is None for precio in precios):
            continue
        filas.append((
            fecha,
            limpio(estacion.get("IDEESS")),
            limpio(estacion.get("IDProvincia")),
            limpio(estacion.get("Municipio")),
            limpio(estacion.get("Rótulo")),
            *precios,
        ))
    return filas


# --------------------------------------------------------------------------
# bases de detalle
# --------------------------------------------------------------------------


def base_de_detalle(nube, bases, anio):
    """La base del año que toque, creando una parte nueva si está llena."""
    partes = bases["detalle"].setdefault(str(anio), [])
    if not partes:
        nombre = "carburantes-detalle-{}".format(anio)
        partes.append(nube.crear_base(nombre))
        esquema(nube, partes[-1], "esquema-detalle.sql")
        guardar_bases(bases)
        return partes[-1]
    if nube.tamano_de(partes[-1]) < LLENO:
        return partes[-1]
    nombre = "carburantes-detalle-{}-{}".format(anio, chr(ord("a") + len(partes)))
    partes.append(nube.crear_base(nombre))
    esquema(nube, partes[-1], "esquema-detalle.sql")
    guardar_bases(bases)
    return partes[-1]


# --------------------------------------------------------------------------
# carga
# --------------------------------------------------------------------------


def dias_cargados(nube, base):
    if not base:
        return set()
    try:
        resultado = nube.consultar(base, "SELECT clave FROM carga")
    except SystemExit:
        return set()
    return {fila["clave"] for fila in resultado["results"]}


def apuntar(nube, base, clave, filas, nota=""):
    return nube.insertar(
        base,
        "carga",
        ["clave", "filas", "actualizado", "nota"],
        [(clave, filas, dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), nota)],
        "clave",
    )


def resumir(nube, base):
    """Deja en meta el rango y el total de la tabla grande.

    Las gráficas leen esta fila en vez de recorrer agregado_diario entera: un
    simple MIN/MAX sobre 300.000 filas gasta más lecturas que toda la cuota de
    un día. Sale de la tabla carga, que tiene una fila por día.
    """
    nube.consultar(base, """
        INSERT INTO meta (clave, desde, hasta, filas, actualizado)
        SELECT 'agregado', MIN(SUBSTR(clave, 10)), MAX(SUBSTR(clave, 10)),
               COALESCE(SUM(filas), 0), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
        FROM carga WHERE clave LIKE 'agregado:%'
        ON CONFLICT (clave) DO UPDATE SET
          desde = MIN(COALESCE(meta.desde, excluded.desde), excluded.desde),
          hasta = MAX(COALESCE(meta.hasta, excluded.hasta), excluded.hasta),
          filas = MAX(meta.filas, excluded.filas),
          actualizado = excluded.actualizado
    """)


MEZCLA_MES = (
    " ON CONFLICT (combustible, mes, provincia) DO UPDATE SET "
    "medio = ROUND((provincia_mes.medio * provincia_mes.estaciones"
    " + excluded.medio * excluded.estaciones)"
    " / (provincia_mes.estaciones + excluded.estaciones), 3), "
    "minimo = MIN(provincia_mes.minimo, excluded.minimo), "
    "maximo = MAX(provincia_mes.maximo, excluded.maximo), "
    "estaciones = provincia_mes.estaciones + excluded.estaciones"
)


class Derivadas:
    """Mantiene nacional_dia y provincia_mes al día sin leer la tabla grande.

    El día recién escrito tiene todas las provincias en memoria, así que la
    serie nacional sale de ahí sin consultar nada. Los meses se acumulan y se
    vuelcan al cambiar de mes: mezclar dos parciales por número de estaciones da
    el mismo resultado que calcular el mes entero de una vez.
    """

    COLUMNAS = ["combustible", "fecha", "medio", "minimo", "maximo", "estaciones"]
    COLUMNAS_MES = ["combustible", "mes", "provincia", "medio", "minimo", "maximo", "estaciones"]

    def __init__(self, nube, base):
        self.nube = nube
        self.base = base
        self.meses = {}
        self.mes_en_curso = None

    def dia(self, fecha, filas):
        """Suma un día. `filas` son (provincia, combustible, medio, min, max, estaciones)."""
        nacional = {}
        for provincia, combustible, medio, minimo, maximo, estaciones in filas:
            datos = nacional.setdefault(combustible, [0.0, 0, minimo, maximo])
            datos[0] += medio * estaciones
            datos[1] += estaciones
            datos[2] = min(datos[2], minimo)
            datos[3] = max(datos[3], maximo)
            mes = self.meses.setdefault(
                (fecha[:7], provincia, combustible), [0.0, 0, minimo, maximo])
            mes[0] += medio * estaciones
            mes[1] += estaciones
            mes[2] = min(mes[2], minimo)
            mes[3] = max(mes[3], maximo)

        del_dia = [
            (combustible, fecha, round(suma / estaciones, 3), minimo, maximo, estaciones)
            for combustible, (suma, estaciones, minimo, maximo) in nacional.items()
            if estaciones
        ]
        escritas = self.nube.insertar(
            self.base, "nacional_dia", self.COLUMNAS, del_dia, "combustible,fecha")

        if self.mes_en_curso and self.mes_en_curso != fecha[:7]:
            escritas += self.volcar()
        self.mes_en_curso = fecha[:7]
        return escritas

    def volcar(self):
        """Escribe los meses acumulados, mezclándolos con lo que ya hubiera."""
        filas = [
            (combustible, mes, provincia, round(suma / estaciones, 3), minimo, maximo, estaciones)
            for (mes, provincia, combustible), (suma, estaciones, minimo, maximo) in self.meses.items()
            if estaciones
        ]
        self.meses = {}
        return self.nube.insertar_cola(
            self.base, "provincia_mes", self.COLUMNAS_MES, filas, MEZCLA_MES)


def total_usado(nube, bases):
    total = 0
    for base in [bases.get("agregado")] + [p for partes in bases.get("detalle", {}).values() for p in partes]:
        if base:
            total += nube.tamano_de(base)
    return total


def main(argv=None):
    parser = argparse.ArgumentParser(description="Carga la historia de carburantes en Cloudflare D1.")
    parser.add_argument("--desde", metavar="FECHA", help="primer día (por defecto, 365 días atrás)")
    parser.add_argument("--hasta", metavar="FECHA", help="último día (ayer por defecto)")
    parser.add_argument("--detalle", type=int, default=0, metavar="N",
                        help="días recientes con detalle por gasolinera (0 por defecto: el "
                             "detalle se consulta en vivo con el MCP)")
    parser.add_argument("--max-filas", type=int, default=85000, metavar="N",
                        help="tope de filas escritas en esta pasada (85.000 por defecto)")
    parser.add_argument("--trabajos", type=int, default=4, metavar="N", help="descargas en paralelo")
    parser.add_argument("--cuenta", metavar="ID", help="cuenta de Cloudflare")
    parser.add_argument("--token", metavar="T", help="API token (mejor CLOUDFLARE_API_TOKEN)")
    parser.add_argument("--simular", action="store_true", help="descarga y calcula, pero no escribe")
    args = parser.parse_args(argv)

    hoy = dt.date.today()
    hasta = dt.date.fromisoformat(args.hasta) if args.hasta else hoy - dt.timedelta(days=1)
    desde = dt.date.fromisoformat(args.desde) if args.desde else hasta - dt.timedelta(days=364)
    if desde > hasta:
        raise SystemExit("--desde es posterior a --hasta")

    if args.simular:
        cuenta = token = ""
    else:
        cuenta = args.cuenta or os.environ.get("CLOUDFLARE_ACCOUNT_ID") or cuenta_de_wrangler()
        token = args.token or os.environ.get("CLOUDFLARE_API_TOKEN") or token_de_wrangler()
        if not token:
            raise SystemExit("falta el token: exporta CLOUDFLARE_API_TOKEN o entra con wrangler login")

    bases = bases_guardadas()
    nube = Nube(cuenta, token)
    hechos_agregado = set()
    hechos_detalle = set()
    if not args.simular:
        if not bases.get("agregado"):
            bases["agregado"] = nube_buscar_o_crear(cuenta, token, bases)
        esquema(nube, bases["agregado"], "esquema-agregado.sql")
        if not nube.consultar(bases["agregado"], "SELECT codigo FROM provincia")["results"]:
            cargar_provincias(nube, bases["agregado"])
        hechos_agregado = dias_cargados(nube, bases["agregado"])
        # El cron del Worker añade días sin apuntarlos en `carga`. Mirar qué
        # fechas hay en la tabla es un recorrido de todas las filas, así que
        # solo se hace si el rango toca días recientes, que son los que escribe
        # el cron: en una pasada hacia atrás no hace falta y ahorra lecturas.
        if hasta >= hoy - dt.timedelta(days=45):
            for fila in nube.consultar(
                bases["agregado"], "SELECT DISTINCT fecha FROM agregado_diario"
            )["results"]:
                hechos_agregado.add("agregado:" + fila["fecha"])
        for partes in bases.get("detalle", {}).values():
            for parte in partes:
                esquema(nube, parte, "esquema-detalle.sql")
                hechos_detalle |= dias_cargados(nube, parte)

    print("Fechas: {} → {} · detalle de {} días · tope {} filas".format(
        desde.isoformat(), hasta.isoformat(), args.detalle,
        "{:,}".format(args.max_filas).replace(",", ".")))
    print("Ya cargados: {} días de agregado, {} de detalle".format(
        len(hechos_agregado), len(hechos_detalle)))

    derivadas = Derivadas(nube, bases["agregado"])
    dias = [desde + dt.timedelta(days=i) for i in range((hasta - desde).days + 1)]
    dias.reverse()  # de lo más reciente hacia atrás
    con_detalle = set(dias[:max(0, args.detalle)])

    escritas = 0
    resumen = {"agregado": 0, "detalle": 0, "vacios": 0}
    inicio = time.time()
    anio_medido = None
    fin = False
    trabajos = max(1, args.trabajos)

    def preparar(dia):
        datos = descargar(dia)
        if not datos or not datos.get("ListaEESSPrecio"):
            return dia, None, None
        estaciones = datos["ListaEESSPrecio"]
        return dia, agregar(estaciones), detalle_de(estaciones, dia.isoformat())

    def guardar(dia, filas, detalle):
        nonlocal escritas, anio_medido, fin
        if filas is None:
            resumen["vacios"] += 1
            print("  {}  sin datos".format(dia.isoformat()))
            return
        # cada día deja la fila nacional de cada combustible y, de vez en cuando,
        # el vuelco del mes: se cuenta para no pasarse del tope de escrituras
        pendiente = len(filas) + (len(detalle) if dia in con_detalle else 0) + 4
        if escritas + pendiente > args.max_filas:
            print("  {}: paro, el tope de filas de esta pasada está a punto".format(dia.isoformat()))
            fin = True
            return
        if args.simular:
            escritas += pendiente
            resumen["agregado"] += 1
            print("  {}  {} provincias · {} estaciones (simulado)".format(
                dia.isoformat(), len(filas), len(detalle)))
            return
        clave = "agregado:" + dia.isoformat()
        if clave not in hechos_agregado:
            escritas += nube.insertar(
                bases["agregado"],
                "agregado_diario",
                ["fecha", "provincia", "combustible", "medio", "minimo", "maximo", "estaciones"],
                [(dia.isoformat(),) + fila for fila in filas],
                "provincia,combustible,fecha",
            )
            escritas += apuntar(nube, bases["agregado"], clave, len(filas))
            escritas += derivadas.dia(dia.isoformat(), filas)
            hechos_agregado.add(clave)
            resumen["agregado"] += 1
            nube.olvidar_tamano(bases["agregado"])
        if dia in con_detalle and "detalle:" + dia.isoformat() not in hechos_detalle:
            if total_usado(nube, bases) > TOPE_TOTAL:
                print("  paro el detalle: ya hay más de 4 GB en total")
                fin = True
                return
            base = base_de_detalle(nube, bases, dia.year)
            escritas += nube.insertar(
                base,
                "detalle_dia",
                ["fecha", "id_estacion", "provincia", "municipio", "rotulo", "goa", "g95e5", "g98e5"],
                detalle,
                "fecha,id_estacion",
            )
            escritas += apuntar(nube, base, "detalle:" + dia.isoformat(), len(detalle))
            hechos_detalle.add("detalle:" + dia.isoformat())
            resumen["detalle"] += 1
            nube.olvidar_tamano(base)
            if anio_medido != dia.year:
                anio_medido = dia.year
                print("  detalle {}: {:.1f} KB en {}".format(
                    dia.year, nube.tamano_de(base) / 1024, base))
        hechos = resumen["agregado"] + resumen["detalle"]
        if hechos and hechos % 25 == 0:
            print("  {} · {} días · {} filas · {:.0f} s".format(
                dia.isoformat(), hechos, "{:,}".format(escritas).replace(",", "."),
                time.time() - inicio))

    pendientes = {}
    with ThreadPoolExecutor(max_workers=trabajos) as pool:
        iterador = iter(dias)
        while not fin:
            while len(pendientes) < trabajos * 2:
                try:
                    dia = next(iterador)
                except StopIteration:
                    break
                pendientes[pool.submit(preparar, dia)] = dia
            if not pendientes:
                break
            terminados, _ = wait(list(pendientes), return_when=FIRST_COMPLETED)
            for futuro in terminados:
                pendientes.pop(futuro, None)
                if fin:
                    continue
                guardar(*futuro.result())
        for futuro in pendientes:
            futuro.cancel()

    print("Hecho: {} días de agregado, {} de detalle, {} sin datos · {} filas escritas en {:.0f} s".format(
        resumen["agregado"], resumen["detalle"], resumen["vacios"],
        "{:,}".format(escritas).replace(",", "."), time.time() - inicio))
    if not args.simular:
        escritas += derivadas.volcar()
        resumir(nube, bases["agregado"])
        tamanos(nube, bases)
    return 0


def nube_buscar_o_crear(cuenta, token, bases):
    nube = Nube(cuenta, token)
    respuesta = nube.peticion("GET", "/accounts/{}/d1/database?per_page=50".format(cuenta))
    for base in respuesta.get("result") or []:
        if base.get("name") == "carburantes-agregado":
            bases["agregado"] = base["uuid"]
            guardar_bases(bases)
            return base["uuid"]
    base = nube.crear_base("carburantes-agregado")
    bases["agregado"] = base
    guardar_bases(bases)
    return base


def cargar_provincias(nube, base):
    catalogo = descargar_catalogo()
    if not catalogo:
        return
    nube.insertar(
        base, "provincia", ["codigo", "nombre"],
        [(p["IDPovincia"], limpio(p["Provincia"])) for p in catalogo], "codigo",
    )


def descargar_catalogo():
    try:
        with urllib.request.urlopen(
            API + "/Listados/Provincias/", timeout=60, context=contexto_ministerio()
        ) as respuesta:
            return json.load(respuesta)
    except (urllib.error.URLError, TimeoutError):
        return []


def tamanos(nube, bases):
    total = 0
    print("\nTamaño real de cada base:")
    for nombre, base in [("agregado", bases.get("agregado"))] + [
        ("detalle {}".format(anio), parte)
        for anio, partes in sorted(bases.get("detalle", {}).items())
        for parte in partes
    ]:
        if not base:
            continue
        tamano = nube.tamano_de(base)
        total += tamano
        print("  {:<18} {:>9.1f} KB  ({:.0f} % de 500 MB)".format(
            nombre, tamano / 1024, 100.0 * tamano / TOPE_BASE))
    print("  {:<18} {:>9.1f} MB en total".format("total", total / 1024 ** 2))


if __name__ == "__main__":
    sys.exit(main())
