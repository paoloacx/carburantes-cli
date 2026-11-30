"""Tests de `carburantes-mcp`, sin red ni subprocesos: el CLI se sustituye.

    python -m unittest discover -s tests -v
"""

import datetime as dt
import importlib.machinery
import importlib.util
import io
import json
import os
import pathlib
import shutil
import tempfile
import unittest
import urllib.error

RAIZ = pathlib.Path(__file__).resolve().parent.parent

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def cargar_modulo():
    """El servidor no tiene extensión .py, así que se carga a mano."""
    cargador = importlib.machinery.SourceFileLoader("carburantes_mcp", str(RAIZ / "carburantes-mcp"))
    especificacion = importlib.util.spec_from_loader("carburantes_mcp", cargador)
    modulo = importlib.util.module_from_spec(especificacion)
    cargador.exec_module(modulo)
    return modulo


class Base(unittest.TestCase):
    def setUp(self):
        self.modulo = cargar_modulo()
        self.cache = tempfile.mkdtemp(prefix="carburantes-mcp-test-")
        os.environ["CARBURANTES_MCP_CACHE"] = self.cache
        os.environ["CARBURANTES_MCP_TTL"] = "1800"
        self.llamadas = []
        self.respuesta = [{"id": "13166", "precio": 1.439}]
        self.modulo.ejecutar_cli = self.cli_falso

    def tearDown(self):
        for variable in ("CARBURANTES_MCP_CACHE", "CARBURANTES_MCP_TTL"):
            os.environ.pop(variable, None)
        shutil.rmtree(self.cache, ignore_errors=True)

    def cli_falso(self, argumentos):
        self.llamadas.append(list(argumentos))
        return self.respuesta

    def herramienta(self, nombre, **argumentos):
        return self.modulo.llamar_herramienta({"name": nombre, "arguments": argumentos})

    def texto(self, resultado):
        return resultado["content"][0]["text"]

    def datos(self, resultado):
        self.assertFalse(resultado["isError"], self.texto(resultado))
        return json.loads(self.texto(resultado))


class Protocolo(Base):
    def test_initialize_negocia_la_version(self):
        respuesta = self.modulo.procesar(
            {"jsonrpc": "2.0", "id": 1, "method": "initialize",
             "params": {"protocolVersion": "2025-06-18", "capabilities": {}}}
        )
        self.assertEqual(respuesta["id"], 1)
        self.assertEqual(respuesta["result"]["protocolVersion"], "2025-06-18")
        self.assertIn("tools", respuesta["result"]["capabilities"])

    def test_initialize_version_desconocida_usa_la_de_por_defecto(self):
        respuesta = self.modulo.procesar(
            {"jsonrpc": "2.0", "id": 1, "method": "initialize",
             "params": {"protocolVersion": "1999-01-01"}}
        )
        self.assertEqual(
            respuesta["result"]["protocolVersion"], self.modulo.PROTOCOLO_POR_DEFECTO
        )

    def test_lista_las_tres_herramientas(self):
        respuesta = self.modulo.procesar({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        nombres = [h["name"] for h in respuesta["result"]["tools"]]
        self.assertEqual(
            nombres,
            ["precio_actual", "gasolineras_mas_baratas", "detalle_gasolinera", "historico"],
        )
        for herramienta in respuesta["result"]["tools"]:
            self.assertEqual(herramienta["inputSchema"]["type"], "object")

    def test_ping(self):
        respuesta = self.modulo.procesar({"jsonrpc": "2.0", "id": 3, "method": "ping"})
        self.assertEqual(respuesta["result"], {})

    def test_metodo_desconocido(self):
        respuesta = self.modulo.procesar({"jsonrpc": "2.0", "id": 4, "method": "resources/list"})
        self.assertEqual(respuesta["error"]["code"], -32601)

    def test_herramienta_desconocida(self):
        respuesta = self.modulo.procesar(
            {"jsonrpc": "2.0", "id": 5, "method": "tools/call",
             "params": {"name": "no_existe", "arguments": {}}}
        )
        self.assertEqual(respuesta["error"]["code"], -32601)
        self.assertIn("no_existe", respuesta["error"]["message"])

    def test_las_notificaciones_no_se_contestan(self):
        self.assertIsNone(
            self.modulo.procesar({"jsonrpc": "2.0", "method": "notifications/initialized"})
        )
        self.assertIsNone(
            self.modulo.procesar({"jsonrpc": "2.0", "method": "notifications/cancelled", "params": {}})
        )

    def test_json_roto_devuelve_error_de_parseo(self):
        entrada = io.StringIO("{esto no es json}\n")
        salida = io.StringIO()
        self.modulo.servir(entrada, salida)
        respuesta = json.loads(salida.getvalue().strip())
        self.assertEqual(respuesta["error"]["code"], -32700)

    def test_servir_contesta_una_linea_por_mensaje(self):
        entrada = io.StringIO(
            json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}) + "\n"
            + json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n"
            + json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}) + "\n"
        )
        salida = io.StringIO()
        self.modulo.servir(entrada, salida)
        lineas = salida.getvalue().strip().splitlines()
        self.assertEqual(len(lineas), 2)
        self.assertEqual(json.loads(lineas[1])["id"], 2)


class Herramientas(Base):
    def test_precio_actual_llama_al_cli(self):
        resultado = self.herramienta("precio_actual", provincia="Madrid", municipio="Fuenlabrada")
        self.assertEqual(self.llamadas[-1], ["precio", "--producto", "GOA", "--limite", "20",
                                             "--provincia", "Madrid", "--municipio", "Fuenlabrada"])
        self.assertEqual(self.datos(resultado), self.respuesta)

    def test_precio_actual_por_defecto_es_gasoleo_y_20(self):
        self.herramienta("precio_actual")
        self.assertEqual(self.llamadas[-1], ["precio", "--producto", "GOA", "--limite", "20"])

    def test_mas_baratas_pide_cinco_por_defecto(self):
        self.herramienta("gasolineras_mas_baratas", provincia="28", producto="G95E5")
        self.assertEqual(self.llamadas[-1], ["precio", "--producto", "G95E5", "--limite", "5",
                                             "--provincia", "28"])

    def test_detalle_sin_dias_es_solo_la_ficha(self):
        resultado = self.herramienta("detalle_gasolinera", id="3118", provincia="Madrid")
        self.assertEqual(self.llamadas, [["gasolinera", "3118", "--provincia", "Madrid"]])
        self.assertEqual(self.datos(resultado), self.respuesta)

    def test_detalle_con_dias_anade_la_serie(self):
        self.respuesta = {"id": "3118", "provincia": "MADRID", "productos": []}
        resultado = self.herramienta("detalle_gasolinera", id="3118", dias=7)
        self.assertEqual(len(self.llamadas), 2)
        ficha, serie = self.llamadas
        self.assertEqual(ficha, ["gasolinera", "3118"])
        ayer = dt.date.today() - dt.timedelta(days=1)
        self.assertEqual(
            serie,
            ["serie", "--id", "3118", "--producto", "GOA",
             "--desde", (ayer - dt.timedelta(days=6)).isoformat(),
             "--hasta", ayer.isoformat(), "--provincia", "MADRID"],
        )
        datos = self.datos(resultado)
        self.assertEqual(datos["producto"], "GOA")
        self.assertEqual(datos["precio_por_dia"], {"id": "3118", "provincia": "MADRID", "productos": []})

    def test_falta_id(self):
        resultado = self.herramienta("detalle_gasolinera")
        self.assertTrue(resultado["isError"])
        self.assertIn("falta id", self.texto(resultado))

    def test_error_del_cli_se_devuelve_como_error(self):
        def falla(argumentos):
            raise self.modulo.ErrorHerramienta("error del CLI: error: ninguna provincia coincide")

        self.modulo.ejecutar_cli = falla
        resultado = self.herramienta("precio_actual", provincia="Madrid")
        self.assertTrue(resultado["isError"])
        self.assertIn("ninguna provincia coincide", self.texto(resultado))


class Limites(Base):
    def test_limite_de_20_resultados(self):
        resultado = self.herramienta("precio_actual", provincia="Madrid", limite=21)
        self.assertTrue(resultado["isError"])
        texto = self.texto(resultado)
        self.assertIn("20 resultados", texto)
        self.assertIn("21", texto)
        self.assertIn("silencio", texto)
        self.assertEqual(self.llamadas, [])

    def test_limite_20_es_valido(self):
        self.herramienta("precio_actual", provincia="Madrid", limite=20)
        argumentos = self.llamadas[-1]
        self.assertEqual(argumentos[argumentos.index("--limite") + 1], "20")

    def test_limite_cero_o_negativo(self):
        for valor in (0, -3):
            resultado = self.herramienta("gasolineras_mas_baratas", limite=valor)
            self.assertTrue(resultado["isError"], valor)
            self.assertIn("1 o más", self.texto(resultado))

    def test_limite_no_entero(self):
        for valor in ("diez", 2.5, True):
            resultado = self.herramienta("precio_actual", limite=valor)
            self.assertTrue(resultado["isError"], valor)
            self.assertIn("número entero", self.texto(resultado))

    def test_maximo_7_dias(self):
        resultado = self.herramienta("detalle_gasolinera", id="3118", dias=8)
        self.assertTrue(resultado["isError"])
        texto = self.texto(resultado)
        self.assertIn("7 días", texto)
        self.assertIn("8", texto)
        self.assertEqual(self.llamadas, [])

    def test_dias_negativos(self):
        resultado = self.herramienta("detalle_gasolinera", id="3118", dias=-1)
        self.assertTrue(resultado["isError"])
        self.assertIn("negativo", self.texto(resultado))


class Historico(Base):
    def setUp(self):
        super().setUp()
        self.urls = []
        self.respuesta_http = {"consulta": {"combustible": "GOA"}, "filas": [{"fecha": "2026-01-01"}]}
        self.modulo.descargar_url = self.descargar_falso

    def descargar_falso(self, url):
        self.urls.append(url)
        return json.dumps(self.respuesta_http).encode("utf-8")

    def test_evolucion_va_a_la_api_del_worker(self):
        resultado = self.herramienta("historico", combustible="GOA", provincia="28",
                                     desde="2026-01-01", hasta="2026-11-29")
        self.assertEqual(self.datos(resultado), self.respuesta_http)
        self.assertEqual(len(self.urls), 1)
        self.assertTrue(self.urls[0].startswith(self.modulo.HISTORICO + "/api/evolucion?"))
        self.assertIn("combustible=GOA", self.urls[0])
        self.assertIn("provincia=28", self.urls[0])
        self.assertIn("desde=2026-01-01", self.urls[0])
        self.assertIn("hasta=2026-11-29", self.urls[0])

    def test_resuelve_el_nombre_de_la_provincia_con_el_cli(self):
        self.respuesta = [{"codigo": "28", "provincia": "MADRID", "ccaa": "Madrid"}]
        resultado = self.herramienta("historico", provincia="Madrid")
        self.assertFalse(resultado["isError"], self.texto(resultado))
        self.assertEqual(self.llamadas, [["provincias", "Madrid"]])
        self.assertIn("provincia=28", self.urls[0])

    def test_provincia_ambigua(self):
        self.respuesta = [
            {"codigo": "28", "provincia": "MADRID", "ccaa": "Madrid"},
            {"codigo": "29", "provincia": "MÁLAGA", "ccaa": "Andalucía"},
        ]
        resultado = self.herramienta("historico", provincia="ma")
        self.assertTrue(resultado["isError"])
        self.assertIn("provincias coinciden", self.texto(resultado))

    def test_comparativa_no_lleva_provincia(self):
        resultado = self.herramienta("historico", vista="comparativa", combustible="G95E5")
        self.assertFalse(resultado["isError"], self.texto(resultado))
        self.assertIn("/api/comparativa?", self.urls[0])
        self.assertNotIn("provincia=", self.urls[0])

    def test_comparativa_con_provincia_es_error(self):
        resultado = self.herramienta("historico", vista="comparativa", provincia="28")
        self.assertTrue(resultado["isError"])
        self.assertIn("no lleva provincia", self.texto(resultado))
        self.assertEqual(self.urls, [])

    def test_vista_desconocida(self):
        resultado = self.herramienta("historico", vista="inventada")
        self.assertTrue(resultado["isError"])
        self.assertIn("vista debe ser", self.texto(resultado))

    def test_fecha_imposible(self):
        for fecha in ("2026-13-01", "2026-02-30", "ayer"):
            resultado = self.herramienta("historico", desde=fecha)
            self.assertTrue(resultado["isError"], fecha)
            self.assertIn("AAAA-MM-DD", self.texto(resultado))

    def test_error_http_del_worker(self):
        cuerpo = io.BytesIO(b'{"error":"desde es posterior a hasta"}')

        def falla(url):
            raise urllib.error.HTTPError(url, 400, "mal", {}, cuerpo)

        self.modulo.descargar_url = falla
        resultado = self.herramienta("historico", desde="2026-11-29", hasta="2026-01-01")
        cuerpo.close()
        self.assertTrue(resultado["isError"])
        self.assertIn("desde es posterior a hasta", self.texto(resultado))

    def test_sin_conexion(self):
        def falla(url):
            raise urllib.error.URLError("sin red")

        self.modulo.descargar_url = falla
        resultado = self.herramienta("historico")
        self.assertTrue(resultado["isError"])
        self.assertIn("no se pudo consultar el histórico", self.texto(resultado))

    def test_cache_de_30_minutos(self):
        self.herramienta("historico", provincia="28")
        self.herramienta("historico", provincia="28")
        self.assertEqual(len(self.urls), 1)


class Cache(Base):
    def test_dos_consultas_iguales_llaman_una_vez_al_cli(self):
        self.herramienta("precio_actual", provincia="Madrid")
        self.herramienta("precio_actual", provincia="Madrid")
        self.assertEqual(len(self.llamadas), 1)

    def test_cada_consulta_distinta_va_al_cli(self):
        self.herramienta("precio_actual", provincia="Madrid")
        self.herramienta("precio_actual", provincia="Barcelona")
        self.assertEqual(len(self.llamadas), 2)

    def test_ttl_cero_no_reutiliza(self):
        os.environ["CARBURANTES_MCP_TTL"] = "0"
        self.herramienta("precio_actual", provincia="Madrid")
        self.herramienta("precio_actual", provincia="Madrid")
        self.assertEqual(len(self.llamadas), 2)

    def test_la_cache_corrupta_no_rompe(self):
        self.herramienta("precio_actual", provincia="Madrid")
        for nombre in os.listdir(self.cache):
            with open(os.path.join(self.cache, nombre), "w", encoding="utf-8") as fichero:
                fichero.write("{roto")
        resultado = self.herramienta("precio_actual", provincia="Madrid")
        self.assertFalse(resultado["isError"])
        self.assertEqual(len(self.llamadas), 2)

    def test_un_error_no_se_cachea(self):
        def falla(argumentos):
            self.llamadas.append(list(argumentos))
            raise self.modulo.ErrorHerramienta("sin red")

        self.modulo.ejecutar_cli = falla
        self.assertTrue(self.herramienta("precio_actual")["isError"])
        self.assertTrue(self.herramienta("precio_actual")["isError"])
        self.assertEqual(len(self.llamadas), 2)


if __name__ == "__main__":
    unittest.main()
