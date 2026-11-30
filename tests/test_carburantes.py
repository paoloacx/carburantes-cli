"""Tests de `carburantes`, sin red: la API se sustituye por respuestas fijas.

    python -m unittest discover -s tests -v
"""

import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
import pathlib
import tempfile
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def cargar_modulo():
    """El CLI no tiene extensión .py, así que se carga a mano."""
    cargador = importlib.machinery.SourceFileLoader("carburantes_cli", str(RAIZ / "carburantes"))
    especificacion = importlib.util.spec_from_loader("carburantes_cli", cargador)
    modulo = importlib.util.module_from_spec(especificacion)
    cargador.exec_module(modulo)
    return modulo


PROVINCIAS = [
    {"IDPovincia": "28", "IDCCAA": "13", "Provincia": "MADRID", "CCAA": "Madrid"},
    {"IDPovincia": "08", "IDCCAA": "09", "Provincia": "BARCELONA", "CCAA": "Cataluña"},
    {"IDPovincia": "01", "IDCCAA": "16", "Provincia": "ARABA/ÁLAVA", "CCAA": "País Vasco"},
]

PRODUCTOS = [
    {"IDProducto": "1", "NombreProducto": "Gasóleo A habitual",
     "NombreProductoAbreviatura": "GOA", "PrecioProducto": "S"},
    {"IDProducto": "4", "NombreProducto": "Gasolina de aviación",
     "NombreProductoAbreviatura": "GNAV", "PrecioProducto": "N"},
    {"IDProducto": "5", "NombreProducto": "Gasolina 95 E5",
     "NombreProductoAbreviatura": "G95E5", "PrecioProducto": "S"},
]

MUNICIPIOS = [
    {"IDMunicipio": "4277", "IDProvincia": "28", "IDCCAA": "13",
     "Municipio": "Ajalvir", "Provincia": "MADRID", "CCAA": "Madrid"},
    {"IDMunicipio": "4278", "IDProvincia": "28", "IDCCAA": "13",
     "Municipio": "Alcalá de Henares", "Provincia": "MADRID", "CCAA": "Madrid"},
]


def estacion(identificador, precio, municipio="Fuenlabrada", rotulo="BALLENOIL",
             cp="28941", horario="L-D: 24H", lat="40,2833", lon="-3,7944",
             direccion="CALLE CONSTITUCION, 81", gasolina="1,549"):
    return {
        "IDEESS": identificador,
        "Precio Gasoleo A": precio,
        "Precio Gasolina 95 E5": gasolina,
        "Municipio": municipio,
        "Localidad": municipio,
        "Provincia": "MADRID",
        "Rótulo": rotulo,
        "Dirección": direccion,
        "C.P.": cp,
        "Horario": horario,
        "Latitud": lat,
        "Longitud (WGS84)": lon,
    }


ESTACIONES = [
    estacion("13166", "1,439", lat="40,2833", lon="-3,7944"),
    estacion("13633", "1,449", rotulo="PETROPRIX", lat="40,2844", lon="-3,7955"),
    estacion("4710", "1,759", municipio="Madrid", rotulo="SHELL", cp="28001",
             horario="L-S: 07:00-22:00", lat="40,4250", lon="-3,6900",
             direccion="CALLE GOYA, 24"),
    estacion("9999", "", municipio="Madrid"),  # estación sin gasóleo A
]


class Base(unittest.TestCase):
    def setUp(self):
        self.modulo = cargar_modulo()
        self.cache = tempfile.mkdtemp(prefix="carburantes-test-")
        os.environ["CARBURANTES_CACHE"] = self.cache
        self.llamadas = []
        self.estaciones = [dict(e) for e in ESTACIONES]
        self.modulo.pedir = self.pedir_falso

    def tearDown(self):
        os.environ.pop("CARBURANTES_CACHE", None)

    def pedir_falso(self, url, veces=None):
        self.llamadas.append(url)
        if url.endswith("/Listados/Provincias/"):
            return [dict(p) for p in PROVINCIAS]
        if url.endswith("/Listados/ProductosPetroliferos/"):
            return [dict(p) for p in PRODUCTOS]
        if url.endswith("/Listados/Municipios/"):
            return [dict(m) for m in MUNICIPIOS]
        if "/EstacionesTerrestresHist/" in url:
            return {"Fecha": "28-11-2026 23:02:01", "ListaEESSPrecio": self.estaciones}
        if "/EstacionesTerrestres/" in url:
            return {"Fecha": "29/11/2026 10:15:00", "ListaEESSPrecio": self.estaciones}
        raise AssertionError("URL inesperada: {}".format(url))

    def ejecutar(self, *argv):
        salida = io.StringIO()
        errores = io.StringIO()
        with contextlib.redirect_stdout(salida), contextlib.redirect_stderr(errores):
            codigo = self.modulo.main(list(argv))
        return codigo, salida.getvalue(), errores.getvalue()


class Utilidades(Base):
    def test_numero(self):
        self.assertEqual(self.modulo.numero("1,819"), 1.819)
        self.assertEqual(self.modulo.numero("1.819"), 1.819)
        self.assertEqual(self.modulo.numero("40,416800"), 40.4168)
        self.assertIsNone(self.modulo.numero(""))
        self.assertIsNone(self.modulo.numero("   "))
        self.assertIsNone(self.modulo.numero("n/d"))

    def test_sin_acentos(self):
        self.assertEqual(self.modulo.sin_acentos("Alcalá de Henares"), "alcala de henares")
        self.assertEqual(self.modulo.sin_acentos("ARABA/ÁLAVA"), "araba/alava")

    def test_fecha_de(self):
        fecha_de = self.modulo.fecha_de
        self.assertEqual(fecha_de("2026-11-20", "F").isoformat(), "2026-11-20")
        self.assertEqual(fecha_de("20-11-2026", "F").isoformat(), "2026-11-20")
        self.assertEqual(fecha_de("20/11/2026", "F").isoformat(), "2026-11-20")
        self.assertEqual(fecha_de("20261120", "F").isoformat(), "2026-11-20")
        with self.assertRaises(self.modulo.ErrorCarburantes):
            fecha_de("31-02-2026", "F")
        with self.assertRaises(self.modulo.ErrorCarburantes):
            fecha_de("", "FECHA")

    def test_distancia_km(self):
        # Madrid (40.4168, -3.7038) - Barcelona (41.3874, 2.1686): unos 505 km
        km = self.modulo.distancia_km(40.4168, -3.7038, 41.3874, 2.1686)
        self.assertAlmostEqual(km, 505, delta=15)

    def test_coordenadas(self):
        self.assertEqual(self.modulo.coordenadas("40.4168,-3.7038"), (40.4168, -3.7038))
        self.assertEqual(self.modulo.coordenadas("40.4168 -3.7038"), (40.4168, -3.7038))
        for malo in ("40.4", "40.4,abc", "140,0", "0,-200"):
            with self.assertRaises(self.modulo.ErrorCarburantes):
                self.modulo.coordenadas(malo)

    def test_limitar(self):
        filas = [1, 2, 3]
        self.assertEqual(self.modulo.limitar(filas, None), [1, 2, 3])
        self.assertEqual(self.modulo.limitar(filas, 0), [])
        self.assertEqual(self.modulo.limitar(filas, 2), [1, 2])

    def test_recortar(self):
        recortar = self.modulo.recortar
        self.assertEqual(recortar("corto", 10), "corto")
        self.assertEqual(recortar("una dirección muy larga", 10), "una direc…")
        self.assertEqual(recortar("una dirección muy larga", 0), "una dirección muy larga")

    def test_contexto_tiene_certificados(self):
        self.assertGreater(self.modulo.contexto_base().cert_store_stats()["x509_ca"], 0)

    def test_mensaje_certificados(self):
        self.assertIn("SSL_CERT_FILE", self.modulo.mensaje_certificados())


class Catalogos(Base):
    def test_provincia_por_codigo_y_nombre(self):
        resolver = self.modulo.resolver_provincia
        self.assertEqual(resolver("28"), ("28", "MADRID"))
        self.assertEqual(resolver("8"), ("08", "BARCELONA"))
        self.assertEqual(resolver("madrid"), ("28", "MADRID"))
        self.assertEqual(resolver("araba"), ("01", "ARABA/ÁLAVA"))
        self.assertIsNone(resolver(None))
        with self.assertRaises(self.modulo.ErrorCarburantes):
            resolver("99")
        with self.assertRaises(self.modulo.ErrorCarburantes):
            resolver("Narnia")

    def test_provincia_ambigua(self):
        with self.assertRaises(self.modulo.ErrorCarburantes) as aviso:
            self.modulo.resolver_provincia("a")
        self.assertIn("3 provincias coinciden", str(aviso.exception))

    def test_producto(self):
        resolver = self.modulo.resolver_producto
        self.assertEqual(resolver(None)["NombreProductoAbreviatura"], "GOA")
        self.assertEqual(resolver("goa")["NombreProductoAbreviatura"], "GOA")
        self.assertEqual(resolver("gasoleo a")["NombreProductoAbreviatura"], "GOA")
        with self.assertRaises(self.modulo.ErrorCarburantes):
            resolver("queroseno")

    def test_producto_sin_precio(self):
        producto = self.modulo.resolver_producto("GNAV")
        with self.assertRaises(self.modulo.ErrorCarburantes) as aviso:
            self.modulo.campo_de(producto)
        self.assertIn("no tiene precio", str(aviso.exception))

    def test_municipios(self):
        codigo, salida, _ = self.ejecutar("municipios", "--provincia", "Madrid", "--json")
        self.assertEqual(codigo, 0)
        filas = json.loads(salida)
        self.assertEqual(len(filas), 2)
        self.assertEqual(filas[1]["municipio"], "Alcalá de Henares")

    def test_catalogos_desde_cache(self):
        self.ejecutar("provincias")
        llamadas = len(self.llamadas)
        self.ejecutar("provincias")
        self.assertEqual(len(self.llamadas), llamadas)


class Salida(Base):
    def test_json_vacio(self):
        codigo, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--municipio", "NoExiste", "--json"
        )
        self.assertEqual(codigo, 1)
        self.assertEqual(json.loads(salida), [])

    def test_csv_vacio_lleva_cabecera(self):
        codigo, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--municipio", "NoExiste", "--csv"
        )
        self.assertEqual(codigo, 1)
        self.assertEqual(salida.strip(), "fecha,precio,municipio,rotulo,direccion,id")

    def test_csv_decimales_fijos(self):
        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--csv")
        lineas = salida.strip().splitlines()
        self.assertEqual(lineas[0], "fecha,precio,municipio,rotulo,direccion,id")
        self.assertEqual(lineas[1].split(",")[1], "1.439")

    def test_json_incluye_nulos(self):
        _, salida, _ = self.ejecutar("serie", "--provincia", "Madrid", "--json")
        self.assertIsInstance(json.loads(salida), list)

    def test_texto_sin_filas_no_pinta_cabecera(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--municipio", "NoExiste"
        )
        self.assertEqual(salida, "")

    def test_tabla_alineada(self):
        texto = self.modulo.tabla(["a", "bb"], [["1", "22"], ["333", "4"]])
        self.assertEqual(
            texto.splitlines(),
            ["a    bb", "1    22", "333  4"],
        )

    def test_ancho_recorta_direccion(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--limite", "1", "--ancho", "60"
        )
        linea = salida.splitlines()[1]
        self.assertLessEqual(len(linea), 60)
        self.assertIn("…", linea)


class Comandos(Base):
    def test_precio_ordena_y_resume(self):
        codigo, salida, errores = self.ejecutar("precio", "--provincia", "Madrid")
        self.assertEqual(codigo, 0)
        filas = salida.strip().splitlines()
        self.assertEqual(filas[0].split()[0], "fecha")
        precios = [linea.split()[1] for linea in filas[1:]]
        self.assertEqual(precios, sorted(precios))
        self.assertIn("precios de 29/11/2026", errores)

    def test_precio_sin_gasoleo_se_descarta(self):
        _, salida, errores = self.ejecutar("precio", "--provincia", "Madrid", "--json")
        ids = [f["id"] for f in json.loads(salida)]
        self.assertNotIn("9999", ids)
        self.assertIn("3 estaciones", errores)

    def test_limite_cero(self):
        codigo, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--limite", "0")
        self.assertEqual(codigo, 0)
        self.assertEqual(salida, "")

    def test_limite_negativo_es_error(self):
        with self.assertRaises(SystemExit) as fallo:
            self.ejecutar("precio", "--provincia", "Madrid", "--limite", "-1")
        self.assertEqual(fallo.exception.code, 2)

    def test_filtros(self):
        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--rotulo", "shell", "--json")
        self.assertEqual([f["rotulo"] for f in json.loads(salida)], ["SHELL"])

        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--cp", "28001", "--json")
        self.assertEqual([f["id"] for f in json.loads(salida)], ["4710"])

        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--24h", "--json")
        self.assertEqual(len(json.loads(salida)), 2)

        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--municipio", "madrid", "--json")
        self.assertEqual([f["id"] for f in json.loads(salida)], ["4710"])

    def test_comparar_dos_productos(self):
        codigo, salida, errores = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,G95E5"
        )
        self.assertEqual(codigo, 0)
        filas = salida.strip().splitlines()
        self.assertEqual(
            filas[0].split(),
            ["fecha", "municipio", "rótulo", "GOA", "G95E5", "dirección", "id"],
        )
        self.assertIn("GOA, G95E5", errores)
        # la estación que no vende gasóleo sale con raya, no desaparece
        self.assertIn("—", "\n".join(filas))

    def test_comparar_json(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,G95E5", "--json"
        )
        datos = json.loads(salida)
        self.assertEqual(
            list(datos[0]),
            ["fecha", "municipio", "rotulo", "GOA", "G95E5", "direccion", "id"],
        )
        self.assertEqual([d["id"] for d in datos], ["13166", "13633", "4710", "9999"])
        self.assertIsNone(datos[-1]["GOA"])
        self.assertEqual(datos[0]["G95E5"], 1.549)

    def test_comparar_csv(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,G95E5", "--csv"
        )
        lineas = salida.strip().splitlines()
        self.assertEqual(lineas[0], "fecha,municipio,rotulo,GOA,G95E5,direccion,id")
        self.assertTrue(lineas[1].startswith("2026-11-29,Fuenlabrada,BALLENOIL,1.439,1.549,"))

    def test_comparar_vacio_tambien_es_valido(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,G95E5",
            "--municipio", "NoExiste", "--json",
        )
        self.assertEqual(json.loads(salida), [])

    def test_comparar_en_un_dia(self):
        _, salida, errores = self.ejecutar(
            "dia", "2026-11-20", "--provincia", "Madrid", "--producto", "GOA,G95E5", "--json"
        )
        self.assertIn("GOA, G95E5", errores)
        self.assertEqual(
            list(json.loads(salida)[0])[:4], ["fecha", "municipio", "rotulo", "GOA"]
        )

    def test_comparar_cerca_lleva_km(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,G95E5",
            "--cerca", "40.28,-3.79", "--radio", "10", "--json",
        )
        fila = json.loads(salida)[0]
        self.assertEqual(list(fila)[:3], ["fecha", "distancia_km", "municipio"])

    def test_comparar_serie_lo_rechaza(self):
        codigo, _, errores = self.ejecutar(
            "serie", "--provincia", "Madrid", "--producto", "GOA,G95E5"
        )
        self.assertEqual(codigo, 2)
        self.assertIn("un producto cada vez", errores)

    def test_comparar_producto_sin_precio(self):
        codigo, _, errores = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,GNAV"
        )
        self.assertEqual(codigo, 2)
        self.assertIn("no tiene precio", errores)

    def test_producto_repetido_cuenta_una_vez(self):
        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--producto", "GOA,GOA", "--json"
        )
        self.assertEqual(
            list(json.loads(salida)[0]),
            ["fecha", "precio", "municipio", "rotulo", "direccion", "id"],
        )

    def test_cerca_distancia_y_orden(self):
        _, salida, errores = self.ejecutar(
            "precio", "--provincia", "Madrid", "--cerca", "40.4168,-3.7038", "--radio", "3",
            "--json",
        )
        filas = json.loads(salida)
        self.assertEqual([f["id"] for f in filas], ["4710"])
        self.assertIn("a menos de 3.0 km", errores)

        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--cerca", "40.28,-3.79", "--radio", "10",
            "--orden", "distancia", "--json",
        )
        distancias = [f["distancia_km"] for f in json.loads(salida)]
        self.assertEqual(distancias, sorted(distancias))

    def test_cerca_sin_resultados_avisa_del_radio(self):
        codigo, _, errores = self.ejecutar(
            "precio", "--provincia", "Madrid", "--cerca", "40.0,40.0", "--radio", "2"
        )
        self.assertEqual(codigo, 1)
        self.assertIn("a menos de 2.0 km", errores)

    def test_radio_sin_cerca(self):
        codigo, _, errores = self.ejecutar("precio", "--provincia", "Madrid", "--radio", "3")
        self.assertEqual(codigo, 2)
        self.assertIn("--radio solo tiene sentido", errores)

    def test_dia_futuro(self):
        codigo, _, errores = self.ejecutar("dia", "2027-01-01")
        self.assertEqual(codigo, 2)
        self.assertIn("histórico llega hasta ayer", errores)

    def test_dia_antes_de_2007(self):
        codigo, _, errores = self.ejecutar("dia", "2006-12-31")
        self.assertEqual(codigo, 2)
        self.assertIn("histórico empieza el 2007-01-01", errores)

    def test_dia_orden_y_resumen(self):
        _, salida, errores = self.ejecutar("dia", "2026-11-20", "--provincia", "Madrid")
        self.assertIn("archivo del 2026-11-20", errores)
        rows = salida.strip().splitlines()
        precios = [linea.split()[1] for linea in rows[1:]]
        self.assertEqual(precios, sorted(precios))

    def test_serie(self):
        _, salida, errores = self.ejecutar(
            "serie", "--provincia", "Madrid", "--desde", "2026-11-26", "--hasta", "2026-11-27"
        )
        filas = [linea for linea in salida.strip().splitlines() if linea[:4].isdigit()]
        self.assertEqual(len(filas), 2)
        self.assertIn("media del periodo", errores)

    def test_serie_recorta_hasta_y_avisa(self):
        _, salida, errores = self.ejecutar("serie", "--provincia", "Madrid", "--hasta", "2099-01-01")
        self.assertIn("aviso: el histórico llega hasta ayer", errores)
        self.assertIn("estaciones", salida)

    def test_serie_todo_futuro(self):
        codigo, _, errores = self.ejecutar(
            "serie", "--provincia", "Madrid", "--desde", "2099-01-01", "--hasta", "2099-01-05"
        )
        self.assertEqual(codigo, 2)
        self.assertIn("rango que acabe", errores)

    def test_filtro_por_id(self):
        _, salida, _ = self.ejecutar("precio", "--provincia", "Madrid", "--id", "13166", "--json")
        self.assertEqual([f["id"] for f in json.loads(salida)], ["13166"])

        _, salida, _ = self.ejecutar(
            "dia", "2026-11-20", "--provincia", "Madrid", "--id", "4710", "--json"
        )
        self.assertEqual([f["id"] for f in json.loads(salida)], ["4710"])

        _, salida, _ = self.ejecutar(
            "precio", "--provincia", "Madrid", "--id", "no-existe", "--json"
        )
        self.assertEqual(json.loads(salida), [])

    def test_serie_de_una_sola_estacion(self):
        _, salida, _ = self.ejecutar(
            "serie", "--provincia", "Madrid", "--id", "13166",
            "--desde", "2026-11-26", "--hasta", "2026-11-27", "--json",
        )
        filas = json.loads(salida)
        self.assertEqual(len(filas), 2)
        for fila in filas:
            self.assertEqual(fila["estaciones"], 1)
            self.assertEqual(fila["minimo"], fila["media"])
            self.assertEqual(fila["media"], fila["maximo"])

    def test_quiet(self):
        _, _, errores = self.ejecutar("precio", "--provincia", "Madrid", "--quiet")
        self.assertEqual(errores, "")

    def test_version(self):
        with contextlib.redirect_stdout(io.StringIO()) as salida:
            with self.assertRaises(SystemExit) as fallo:
                self.modulo.main(["--version"])
        self.assertEqual(fallo.exception.code, 0)
        self.assertIn(self.modulo.VERSION, salida.getvalue())

    def test_sin_comando_es_error(self):
        with self.assertRaises(SystemExit) as fallo:
            self.ejecutar()
        self.assertEqual(fallo.exception.code, 2)

    def test_vaciar_cache(self):
        self.ejecutar("provincias")
        self.assertTrue(os.listdir(self.cache))
        codigo, _, errores = self.ejecutar("--vaciar-cache")
        self.assertEqual(codigo, 0)
        self.assertEqual(os.listdir(self.cache), [])
        self.assertIn("caché borrada", errores)


class Gasolinera(Base):
    def test_json_con_todos_los_precios(self):
        codigo, salida, errores = self.ejecutar(
            "gasolinera", "13166", "--provincia", "Madrid", "--json"
        )
        self.assertEqual(codigo, 0)
        detalle = json.loads(salida)
        self.assertEqual(detalle["fecha"], "2026-11-29")
        self.assertEqual(detalle["id"], "13166")
        self.assertEqual(detalle["rotulo"], "BALLENOIL")
        self.assertEqual(detalle["cp"], "28941")
        self.assertEqual(detalle["lat"], 40.2833)
        self.assertEqual(
            detalle["productos"],
            [
                {"abreviatura": "G95E5", "producto": "Gasolina 95 E5", "precio": 1.549},
                {"abreviatura": "GOA", "producto": "Gasóleo A habitual", "precio": 1.439},
            ],
        )
        self.assertIn("2 productos", errores)

    def test_texto(self):
        _, salida, _ = self.ejecutar("gasolinera", "13166", "--provincia", "Madrid")
        lineas = salida.strip().splitlines()
        self.assertEqual(lineas[0], "13166 · BALLENOIL")
        self.assertIn("28941-Fuenlabrada (MADRID)", lineas[1])
        self.assertIn("L-D: 24H", lineas[2])
        self.assertTrue(lineas[3].startswith("producto"))
        self.assertIn("1,549", lineas[4])

    def test_csv(self):
        _, salida, _ = self.ejecutar("gasolinera", "13166", "--provincia", "Madrid", "--csv")
        lineas = salida.strip().splitlines()
        self.assertEqual(lineas[0].split(",")[:2], ["fecha", "id"])
        self.assertEqual(len(lineas), 3)
        self.assertIn("1.439", lineas[2])

    def test_sin_provincia_descarga_el_pais(self):
        codigo, salida, _ = self.ejecutar("gasolinera", "4710", "--json")
        self.assertEqual(codigo, 0)
        self.assertEqual(json.loads(salida)["id"], "4710")
        self.assertTrue(any(url.endswith("/EstacionesTerrestres/") for url in self.llamadas))

    def test_estacion_desconocida(self):
        codigo, salida, errores = self.ejecutar("gasolinera", "123456", "--provincia", "Madrid")
        self.assertEqual(codigo, 1)
        self.assertEqual(salida, "")
        self.assertIn("ninguna estación con el IDEESS 123456", errores)

    def test_estacion_sin_precios(self):
        self.estaciones = [estacion("1111", "")]
        self.estaciones[0]["Precio Gasolina 95 E5"] = ""
        codigo, salida, _ = self.ejecutar("gasolinera", "1111", "--provincia", "Madrid", "--json")
        self.assertEqual(codigo, 0)
        self.assertEqual(json.loads(salida)["productos"], [])
        _, texto, _ = self.ejecutar("gasolinera", "1111", "--provincia", "Madrid")
        self.assertIn("sin precios publicados", texto)


class Cache(Base):
    def test_historico_se_descarga_una_vez(self):
        _, primera, _ = self.ejecutar("dia", "2026-11-20", "--provincia", "Madrid")
        descargas = len([u for u in self.llamadas if "Hist" in u])
        self.assertEqual(descargas, 1)
        _, segunda, _ = self.ejecutar("dia", "2026-11-20", "--provincia", "Madrid")
        self.assertEqual(len([u for u in self.llamadas if "Hist" in u]), 1)
        self.assertEqual(primera, segunda)
        self.assertTrue(any(n.startswith("hist-28-2026-11-20") for n in os.listdir(self.cache)))

    def test_sin_cache_vuelve_a_descargar(self):
        self.ejecutar("dia", "2026-11-20", "--provincia", "Madrid")
        for nombre in os.listdir(self.cache):
            os.remove(os.path.join(self.cache, nombre))
        self.ejecutar("dia", "2026-11-20", "--provincia", "Madrid", "--sin-cache")
        self.assertEqual(len([u for u in self.llamadas if "Hist" in u]), 2)
        self.assertEqual(os.listdir(self.cache), [])

    def test_precio_de_hoy_no_se_cachea(self):
        self.ejecutar("precio", "--provincia", "Madrid")
        self.ejecutar("precio", "--provincia", "Madrid")
        self.assertEqual(len([u for u in self.llamadas if "EstacionesTerrestres/" in u]), 2)

    def test_cache_corrupta_no_rompe(self):
        ruta = pathlib.Path(self.cache) / "provincias.json.gz"
        self.ejecutar("provincias")
        ruta.write_bytes(b"esto no es gzip")
        codigo, salida, _ = self.ejecutar("provincias")
        self.assertEqual(codigo, 0)
        self.assertIn("MADRID", salida)


class Errores(Base):
    def test_api_400_propaga_mensaje(self):
        def falla(url, veces=None):
            raise self.modulo.ErrorCarburantes("Parametros de entrada incorrectos")

        self.modulo.pedir = falla
        codigo, _, errores = self.ejecutar("precio", "--provincia", "Madrid")
        self.assertEqual(codigo, 2)
        self.assertIn("Parametros de entrada incorrectos", errores)

    def test_error_inesperado_no_muestra_traza(self):
        def rompe(url, veces=None):
            raise KeyError("ListaEESSPrecio")

        self.modulo.pedir = rompe
        codigo, _, errores = self.ejecutar("precio", "--provincia", "Madrid")
        self.assertEqual(codigo, 2)
        self.assertIn("error inesperado", errores)
        self.assertIn("--debug", errores)


if __name__ == "__main__":
    unittest.main()
