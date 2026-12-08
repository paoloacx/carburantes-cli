"""Tests de `d1/cargar.py`, sin red: la nube se sustituye por un doble.

    python -m unittest discover -s tests -v
"""

import importlib.util
import pathlib
import unittest

RAIZ = pathlib.Path(__file__).resolve().parent.parent


def cargar_modulo():
    especificacion = importlib.util.spec_from_file_location("cargar", str(RAIZ / "d1" / "cargar.py"))
    modulo = importlib.util.module_from_spec(especificacion)
    especificacion.loader.exec_module(modulo)
    return modulo


def estacion(provincia, goa="", gasolina="", gasolina98="", ident="1", municipio="Fuenlabrada"):
    return {
        "IDProvincia": provincia,
        "IDEESS": ident,
        "Municipio": municipio,
        "Rótulo": "BALLENOIL",
        "Precio Gasoleo A": goa,
        "Precio Gasolina 95 E5": gasolina,
        "Precio Gasolina 98 E5": gasolina98,
    }


class NubeFalsa:
    """Se queda con las sentencias en vez de mandarlas a Cloudflare."""

    def __init__(self, clase=None):
        self.sentencias = []
        self.consultas = []
        self.clase = clase

    def insertar(self, base, tabla, columnas, filas, conflicto):
        return self.clase.insertar(self, base, tabla, columnas, filas, conflicto)

    def insertar_cola(self, base, tabla, columnas, filas, cola):
        return self.clase.insertar_cola(self, base, tabla, columnas, filas, cola)

    def _enviar(self, base, cabecera, valores, cola):
        self.sentencias.append((base, cabecera + ",".join(valores) + cola))
        return len(valores)

    def consultar(self, base, sql, parametros=None):
        self.consultas.append((base, " ".join(sql.split())))


class Esquema(unittest.TestCase):
    def test_el_esquema_tiene_las_tablas_que_consulta_el_worker(self):
        sql = (RAIZ / "d1" / "esquema-agregado.sql").read_text(encoding="utf-8")
        for tabla in ("agregado_diario", "provincia", "carga", "meta", "dia_provincia",
                      "nacional_dia", "provincia_mes"):
            self.assertIn("CREATE TABLE IF NOT EXISTS " + tabla, sql)


class Derivadas(unittest.TestCase):
    def setUp(self):
        self.modulo = cargar_modulo()
        self.nube = NubeFalsa(self.modulo.Nube)
        self.derivadas = self.modulo.Derivadas(self.nube, "base")

    def test_la_serie_nacional_pesa_por_estaciones(self):
        escritas = self.derivadas.dia("2021-03-05", [
            ("28", "GOA", 1.5, 1.4, 1.6, 10),
            ("08", "GOA", 1.4, 1.3, 1.5, 20),
        ])
        self.assertEqual(escritas, 1)
        base, sql = self.nube.sentencias[0]
        self.assertEqual(base, "base")
        self.assertIn("INSERT INTO nacional_dia", sql)
        self.assertIn("('GOA','2021-03-05',1.433,1.3,1.6,30)", sql)

    def test_el_mes_se_vuelca_al_cambiar_y_se_mezcla(self):
        self.derivadas.dia("2021-06-30", [("28", "GOA", 1.6, 1.5, 1.7, 10)])
        self.derivadas.dia("2021-05-31", [("28", "GOA", 1.5, 1.4, 1.6, 10)])
        meses = [sql for _, sql in self.nube.sentencias if "provincia_mes" in sql]
        self.assertEqual(len(meses), 1)
        self.assertIn("('GOA','2021-06','28',1.6,1.5,1.7,10)", meses[0])
        self.assertIn("provincia_mes.medio * provincia_mes.estaciones", meses[0])

    def test_volcar_no_repite_lo_ya_escrito(self):
        self.derivadas.dia("2021-06-30", [("28", "GOA", 1.6, 1.5, 1.7, 10)])
        self.assertGreater(self.derivadas.volcar(), 0)
        self.assertEqual(self.derivadas.volcar(), 0)


class Precalcular(unittest.TestCase):
    def test_las_tablas_derivadas_ponderan_por_estaciones(self):
        sql = (RAIZ / "d1" / "precalcular.sql").read_text(encoding="utf-8")
        self.assertEqual(sql.count("SUM(medio * estaciones) / SUM(estaciones)"), 2)
        self.assertIn("INSERT INTO nacional_dia", sql)
        self.assertIn("INSERT INTO provincia_mes", sql)
        self.assertIn("SUBSTR(fecha, 1, 7)", sql)


class Resumen(unittest.TestCase):
    def test_resumir_deja_rango_y_total_en_meta_sin_recorrer_la_tabla(self):
        modulo = cargar_modulo()
        nube = NubeFalsa()
        modulo.resumir(nube, "base")
        self.assertEqual(len(nube.consultas), 1)
        base, sql = nube.consultas[0]
        self.assertEqual(base, "base")
        self.assertIn("INSERT INTO meta", sql)
        self.assertIn("FROM carga WHERE clave LIKE 'agregado:%'", sql)
        self.assertNotIn("FROM agregado_diario", sql)


class Agregado(unittest.TestCase):
    def setUp(self):
        self.modulo = cargar_modulo()

    def test_media_minimo_maximo_y_estaciones(self):
        estaciones = [
            estacion("28", goa="1,500", gasolina="1,200"),
            estacion("28", goa="1,700", gasolina="", ident="2"),
            estacion("08", goa="1,600", ident="3"),
        ]
        filas = sorted(self.modulo.agregar(estaciones))
        self.assertEqual(
            filas,
            [
                ("08", "GOA", 1.6, 1.6, 1.6, 1),
                ("28", "G95E5", 1.2, 1.2, 1.2, 1),
                ("28", "GOA", 1.6, 1.5, 1.7, 2),
            ],
        )

    def test_estacion_sin_precios_no_genera_filas(self):
        self.assertEqual(self.modulo.agregar([estacion("28")]), [])

    def test_detalle_una_fila_por_estacion(self):
        estaciones = [
            estacion("28", goa="1,500", gasolina="1,200", ident="13166"),
            estacion("28", ident="9999"),
        ]
        filas = self.modulo.detalle_de(estaciones, "2026-11-29")
        self.assertEqual(
            filas,
            [("2026-11-29", "13166", "28", "Fuenlabrada", "BALLENOIL", 1.5, 1.2, None)],
        )

    def test_literal_escapa_comillas_y_nulos(self):
        self.assertEqual(self.modulo.literal("O'Donnell"), "'O''Donnell'")
        self.assertEqual(self.modulo.literal(None), "NULL")
        self.assertEqual(self.modulo.literal(1.5), "1.5")
        self.assertEqual(self.modulo.literal(7), "7")


class Inserciones(unittest.TestCase):
    def setUp(self):
        self.modulo = cargar_modulo()
        self.nube = self.modulo.Nube("", "")

    def test_lotes_por_debajo_del_limite_de_d1(self):
        falsa = NubeFalsa(self.modulo.Nube)
        filas = [("p{}".format(i), "GOA", 1.5, 1.5, 1.5, 10) for i in range(5000)]
        escritas = self.modulo.Nube.insertar(falsa, "base", "agregado_diario",
                                             ["provincia", "combustible", "medio", "minimo", "maximo", "estaciones"],
                                             filas, "provincia,combustible,fecha")
        self.assertEqual(escritas, 5000)
        self.assertGreater(len(falsa.sentencias), 1)
        for _, sql in falsa.sentencias:
            self.assertLessEqual(len(sql.encode("utf-8")), 100000)
            self.assertIn("ON CONFLICT (provincia,combustible,fecha) DO UPDATE SET", sql)

    def test_sin_filas_no_manda_nada(self):
        falsa = NubeFalsa(self.modulo.Nube)
        escritas = self.modulo.Nube.insertar(falsa, "base", "carga", ["clave"], [], "clave")
        self.assertEqual(escritas, 0)
        self.assertEqual(falsa.sentencias, [])

    def test_numero_entiende_comas_y_puntos(self):
        self.assertEqual(self.modulo.numero("1,819"), 1.819)
        self.assertEqual(self.modulo.numero("1.819"), 1.819)
        self.assertIsNone(self.modulo.numero(""))
        self.assertIsNone(self.modulo.numero("nada"))


if __name__ == "__main__":
    unittest.main()
