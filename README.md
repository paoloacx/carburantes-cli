# carburantes

Precios de carburante en las gasolineras españolas, hoy o cualquier día desde
2007, desde el terminal. Sin claves, sin registro y sin dependencias.

Sirve para ver dónde está el gasóleo más barato de la provincia, para saber
cuánto costaba la gasolina un día concreto del año pasado y para seguir la
evolución de un producto en un municipio a lo largo de los días.

## De dónde salen los datos

Del servicio REST de precios de carburantes del Ministerio para la Transición
Ecológica y el Reto Demográfico:

```
https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes
```

Se usan dos ficheros distintos:

| Fichero | Qué trae | Tamaño |
|---|---|---|
| `EstacionesTerrestres` | los precios en vigor, que se actualizan cada media hora | unos 12 MB de España entera, 1 MB por provincia |
| `EstacionesTerrestresHist/FECHA` | el archivo de un día, desde el 1 de enero de 2007 hasta ayer | igual |

Los dos admiten el filtro `FiltroProvincia`, que es lo que usa el CLI cuando le
pasas `--provincia`: así se descarga solo esa provincia en vez del país entero.

Cosas que conviene saber antes de leer las cifras:

- No hay un histórico de cada media hora, solo el archivo de cada día. Si un
  precio cambió dos veces en la misma jornada, aquí se ve el del cierre.
- El histórico termina ayer. Para el precio de ahora mismo está `precio`.
- Hay 30 productos en la lista del ministerio, pero solo 23 llevan precio en el
  fichero. Gasóleo C, fuelóleos, querosenos y gasolina de aviación no lo tienen:
  `carburantes productos` marca en cuáles hay dato.
- Son 8.112 municipios y unas 11.500 estaciones. Un municipio puede no tener
  ninguna, y una estación no vender todos los productos.

## Requisitos

- Python 3.9 o superior. Usa solo la biblioteca estándar.
- Conexión a internet.

Si usas el Python de python.org en macOS, ejecuta antes una vez
`/Applications/Python 3.X/Install Certificates.command`: sin eso, ese Python no
puede verificar ningún HTTPS. El CLI avisa con un mensaje claro si se encuentra
ese caso. Y si el servidor del ministerio corta el saludo TLS por defecto (pasa
con OpenSSL 3), reintenta la conexión con el nivel de cifrado clásico y lo dice
por la salida de error.

## Instalación

```sh
git clone https://github.com/paoloacx/carburantes-cli.git
cd carburantes-cli
./carburantes --help
```

Para tenerlo en el PATH:

```sh
cp carburantes ~/.local/bin/carburantes
chmod +x ~/.local/bin/carburantes
```

## Comandos

Todas aceptan `--json`, `--csv`, `--limite` y `--ancho`.

### `carburantes precio`

Los precios de ahora mismo, del más barato al más caro. El producto por defecto
es el gasóleo A.

Los precios y la hora que aparecen en los ejemplos de `precio` son los del día en
que se escribió esta página: cambian cada media hora. Los de `dia` y `serie` no
se mueven, porque son de días ya cerrados.

```sh
$ carburantes precio --provincia Madrid --limite 3
MADRID · Gasóleo A habitual · 862 estaciones · precios de 29/11/2026 15:34:18
mostrando 3 de 862 estaciones
fecha       precio  municipio    rótulo     dirección                                      id
2026-11-29   1,439  Fuenlabrada  BALLENOIL  CALLE CONSTITUCION, 81                         13166
2026-11-29   1,439  Fuenlabrada  BALLENOIL  POLIGONO PL VPV.036.PPI-2. TRIANGULO N 1, S/N  15951
2026-11-29   1,439  Fuenlabrada  PETROPRIX  AVENIDA DE LA CANTUEÑA, 8                      13255
```

Con `--producto` se cambia de carburante y con `--municipio` se recorta a un
pueblo o ciudad. También hay `--rotulo` (Repsol, Ballenoil…), `--cp`,
`--localidad` y `--24h`:

```sh
$ carburantes precio --provincia Madrid --rotulo ballenoil --limite 2
$ carburantes precio --provincia Madrid --24h --cp 28001
```

Con `--cerca` se buscan las estaciones alrededor de unas coordenadas, con
`--radio` en kilómetros (5 por defecto). La distancia es en línea recta desde el
punto que le des, no en coche. Por defecto ordena por precio; con
`--orden distancia` pone primero lo que tienes al lado:

```sh
$ carburantes precio --provincia Madrid --cerca 40.4168,-3.7038 --radio 2 --orden distancia --limite 3
MADRID · Gasóleo A habitual · 11 estaciones · precios de 29/11/2026 15:34:19
a menos de 2.0 km de 40.4168, -3.7038
ordenado por distancia
mostrando 3 de 11 estaciones
fecha       precio   km  municipio  rótulo     dirección                           id
2026-11-29   1,699  1,3  Madrid     BLANCA     GLORIETA EMBAJADORES, 0             4508
2026-11-29   1,699  1,4  Madrid     BALLENOIL  RONDA SEGOVIA, 37                   3213
2026-11-29   1,789  1,4  Madrid     REPSOL     PASEO SANTA MARIA DE LA CABEZA, 18  3218
```

### Comparar dos productos

`--producto` acepta varios, separados por comas. En vez de una columna `precio`
sale una por producto, la tabla se ordena por el primero, y las estaciones que no
venden alguno aparecen con `—` en vez de desaparecer de la lista:

```sh
$ carburantes precio --provincia Madrid --producto GOA,G95E5 --limite 3
MADRID · GOA, G95E5 · 864 estaciones · precios de 29/11/2026 15:40:49
mostrando 3 de 864 estaciones
fecha       municipio    rótulo       GOA  G95E5  dirección                                      id
2026-11-29  Fuenlabrada  BALLENOIL  1,439  1,185  CALLE CONSTITUCION, 81                         13166
2026-11-29  Fuenlabrada  BALLENOIL  1,439  1,185  POLIGONO PL VPV.036.PPI-2. TRIANGULO N 1, S/N  15951
2026-11-29  Fuenlabrada  PETROPRIX  1,439  1,185  AVENIDA DE LA CANTUEÑA, 8                      13255
```

En JSON y CSV la clave de cada producto es su abreviatura, y vale `null` (JSON) o
vacío (CSV) cuando esa estación no lo vende. También funciona en `dia` y con
`--cerca`, que añade la columna `km`. `serie` sigue mirando un producto cada vez.

### `carburantes dia FECHA`

El archivo de un día pasado, también de barato a caro. La fecha se puede
escribir de varias formas, y `ayer` vale.

```sh
$ carburantes dia 2026-11-20 --provincia Madrid --limite 3
MADRID · Gasóleo A habitual · 863 estaciones · archivo del 2026-11-20
mostrando 3 de 863 estaciones
fecha       precio  municipio    rótulo               dirección                                                                  id
2026-11-20   1,549  Alcorcón     ALCAMPO              AVENIDA EUROPA, S/N                                                        10658
2026-11-20   1,549  Fuenlabrada  ALCAMPO FUENLABRADA  CC. LORANCA ALCAMPO FUENLABRADA (AV. PABLO IGLESIAS, S/N, CIUDAD LORANCA)  4660
2026-11-20   1,559  Alcorcón     PLENERGY             TRAVESÍA DE MÓSTOLES, 6                                                    16534
```

### `carburantes serie`

La evolución diaria de un producto: mínimo, media y máximo de cada jornada. Por
defecto mira los últimos 30 días.

```sh
$ carburantes serie --provincia Madrid --desde 2026-11-25 --hasta 2026-11-27
2026-11-25  861 estaciones
2026-11-26  862 estaciones
2026-11-27  862 estaciones
media del periodo: 1,750 · del 2026-11-25 al 2026-11-27: -0,021
fecha       estaciones  mínimo  media  máximo
2026-11-25         861   1,469  1,761   1,983
2026-11-26         862   1,449  1,748   1,983
2026-11-27         862   1,439  1,740   1,983
```

Al final de la lista deja un resumen con la media del periodo y cuánto ha
cambiado del primer día al último. Si quieres el país entero, se puede omitir
`--provincia`, pero entonces cada día son 12 MB: el CLI avisa antes de empezar.

Los días se descargan en paralelo, seis a la vez: 30 días tardan unos 12
segundos la primera vez. A partir de ahí, los días pasados ya están en caché y
la misma consulta tarda décimas de segundo.

### `carburantes gasolinera ID`

La ficha de una estación por su IDEESS: rótulo, dirección, horario, coordenadas
y el precio de todos los productos que vende.

```sh
$ carburantes gasolinera 3118 --provincia Madrid
3118 · REPSOL
CARRETERA M-114 KM. 1 28864-AJALVIR (MADRID)
L-D: 06:00-22:00 · 40,5267, -3,4816
producto            precio
Gasolina 95 E5       1,549
Gasolina 98 E5       1,709
Gasóleo A habitual   1,819
Diésel renovable     1,929
```

`--provincia` no hace falta, pero sin ella se descarga el fichero del país
entero (unos 12 MB) para encontrar una sola estación. Con `--json` sale un
objeto con los datos y la lista `productos`; con `--csv`, una fila por producto.

El mismo `--id` vale para `precio`, `dia` y `serie`: `carburantes serie --id
3118 --provincia Madrid` da el precio de esa estación día a día.

### `carburantes provincias`, `municipios` y `productos`

Los listados que hacen falta para el resto: las 52 provincias con su código, los
8.112 municipios y los 30 productos con su abreviatura y si tienen precio.

```sh
$ carburantes provincias alava
código  provincia    ccaa
    01  ARABA/ÁLAVA  País Vasco
```

```sh
$ carburantes municipios --provincia Madrid --limite 3
código  municipio          provincia
  4276  Acebeda (La)       MADRID
  4277  Ajalvir            MADRID
  4278  Alameda del Valle  MADRID
```

```sh
$ carburantes productos gasolina
abreviatura  producto                precio en la api
G95E5        Gasolina 95 E5          sí
G95E10       Gasolina 95 E10         sí
G95E25       Gasolina 95 E25         sí
G95E85       Gasolina 95 E85         sí
```

### Opciones comunes

| Opción | Para qué |
|---|---|
| `--provincia P` | provincia por nombre o por código (`28`, `8`, `Madrid`) |
| `--municipio M` | filtra por municipio, sin distinguir mayúsculas ni acentos |
| `--producto ABREV[,ABREV]` | producto por abreviatura (`GOA`, `G95E5`, `GLP`…) o por parte del nombre; varios separados por comas para compararlos |
| `--rotulo R` | filtra por rótulo de la estación |
| `--cp CP` | filtra por código postal |
| `--localidad L` | filtra por localidad |
| `--24h` | solo estaciones abiertas las 24 horas |
| `--id ID` | solo la estación con ese IDEESS |
| `--cerca LAT,LON` | solo las estaciones dentro del radio |
| `--radio KM` | radio de `--cerca`, 5 km por defecto |
| `--orden precio\|distancia` | orden de `--cerca`, precio por defecto |
| `--limite N` | corta la lista en N filas (0 no escribe filas) |
| `--ancho N` | ancho de la tabla; 0 no recorta. Por defecto, el del terminal |
| `--json` / `--csv` | salida para programas |
| `-q`, `--quiet` | no escribe el resumen ni los avisos |
| `--debug` | muestra la traza si algo revienta de forma inesperada |
| `--sin-cache` | no lee ni escribe la caché |
| `--vaciar-cache` | borra la caché y sale |
| `--timeout SEG` / `--reintentos N` | espera por petición y número de intentos |
| `--version` | la versión del CLI |

El nombre del municipio y de la provincia se buscan por texto: `alcala` encuentra
`Alcalá de Henares`, y `madrid` sirve tanto para la provincia como para el
municipio. Las opciones globales (`--quiet`, `--debug`, `--sin-cache`,
`--timeout`, `--reintentos`) valen delante o detrás del comando.

## Caché

Lo que no cambia nunca, no se vuelve a descargar:

- los días del histórico ya cerrados, para siempre;
- los catálogos de provincias, municipios y productos, una semana.

Los precios de ahora mismo no se guardan nunca, porque cambian cada media hora.
La caché va a `$CARBURANTES_CACHE`, o a `$XDG_CACHE_HOME/carburantes`, o a
`~/.cache/carburantes`. Se borra con `carburantes --vaciar-cache` o se ignora con
`--sin-cache`.

## `--json` y `--csv`

Escriben solo los datos, y siempre escriben algo válido: si la consulta no
devuelve nada, `--json` imprime `[]` y `--csv` la cabecera. Así se pueden
encadenar con otras herramientas sin comprobar antes si hay filas. La línea de
resumen y los avisos van por la salida de error.

```sh
$ carburantes precio --provincia Madrid --producto G95E5 --limite 1 --json
MADRID · Gasolina 95 E5 · 857 estaciones · precios de 29/11/2026 15:34:42
mostrando 1 de 857 estaciones
[
  {
    "fecha": "2026-11-29",
    "precio": 1.185,
    "municipio": "Fuenlabrada",
    "rotulo": "BALLENOIL",
    "direccion": "CALLE CONSTITUCION, 81",
    "id": "13166"
  }
]
```

```sh
$ carburantes serie --provincia Madrid --desde 2026-11-25 --hasta 2026-11-27 --csv
fecha,estaciones,minimo,media,maximo
2026-11-25,861,1.469,1.761,1.983
2026-11-26,862,1.449,1.748,1.983
2026-11-27,862,1.439,1.740,1.983
```

En `precio` y `dia` las columnas son `fecha, precio, municipio, rotulo,
direccion, id` —con `distancia_km` de más cuando se usa `--cerca`—, en `serie`
`fecha, estaciones, minimo, media, maximo` y en `municipios` `codigo, municipio,
provincia`. El CSV lleva el punto decimal, siempre tres decimales en los precios,
y las comas de las direcciones entre comillas, para que lo lean bien las hojas de
cálculo y los programas.

## Códigos de salida

| Código | Significado |
|---|---|
| 0 | hay datos |
| 1 | la consulta se hizo bien pero no hay ninguna estación que encaje |
| 2 | error de uso o de red |

## Ejemplos con otras herramientas

```sh
# las cinco gasolineras más baratas de España ahora mismo
carburantes precio --json | jq -r '.[:5][] | "\(.precio)  \(.municipio)  \(.rotulo)"'

# cuánto ha cambiado el gasóleo en Madrid en una semana
carburantes serie --provincia Madrid --desde 2026-11-21 --hasta 2026-11-27 --json \
  | jq '.[0].media as $a | .[-1].media as $b | {antes: $a, ahora: $b, diferencia: ($b - $a)}'

# la gasolinera 24 h más cercana al centro de Madrid
carburantes precio --provincia Madrid --cerca 40.4168,-3.7038 --radio 5 --24h \
  --orden distancia --limite 1 --json
```

## MCP

[MCP](https://modelcontextprotocol.io) es el enchufe estándar con el que una IA
consulta datos de un servicio. Aquí hay dos, con las mismas cuatro
herramientas:

- **remoto**, en Cloudflare: una URL, sin instalar nada, para cualquiera;
- **local**, en tu ordenador: cubre toda España y los 23 productos.

| Herramienta | Qué devuelve |
|---|---|
| `precio_actual` | precios vigentes de un combustible, de barato a caro (20 como máximo) |
| `gasolineras_mas_baratas` | las más baratas, ya ordenadas (5 por defecto) |
| `detalle_gasolinera` | la ficha de una estación por su IDEESS y sus últimos días de precio |
| `historico` | la serie diaria guardada (desde 2017): evolución por combustible o comparativa entre provincias |

### MCP remoto: una URL

```
https://carburantes-precios.paolocorreyero.workers.dev/mcp
```

Se añade esa dirección como servidor MCP (transporte «streamable HTTP», sin
claves ni registro) y ya está:

```json
{
  "mcpServers": {
    "carburantes": {
      "url": "https://carburantes-precios.paolocorreyero.workers.dev/mcp"
    }
  }
}
```

Lo que hay dentro y lo que no:

- **Una provincia por consulta**: el fichero de toda España son 12 MB y no da
  tiempo a leerlo en una sola invocación; el de una provincia sí.
- **20 resultados** como máximo por consulta; si se piden más, error claro.
- Sin `provincia` no hay precios al día: la herramienta remite a la web, que sí
  tiene todas las provincias, y a `historico`, que devuelve la serie nacional.
- `historico` sale de la serie guardada (desde 2017); los precios al
  día, del Ministerio.
- `detalle_gasolinera` admite hasta 7 días de histórico de esa estación.

### MCP local: opcional

`carburantes-mcp` es un programa del repositorio que corre en tu máquina, sin
dependencias: ejecuta `carburantes ... --json` y devuelve su salida. Sirve para
lo que el remoto no puede: **toda España** y **cualquiera de los 23 productos**.

```sh
git clone https://github.com/paoloacx/carburantes-cli.git
cd carburantes-cli
./carburantes-mcp    # JSON-RPC por la entrada y la salida estándar
```

En un cliente MCP con transporte stdio:

```json
{
  "mcpServers": {
    "carburantes": {
      "command": "python3",
      "args": ["/ruta/a/carburantes-cli/carburantes-mcp"]
    }
  }
}
```

En Vibe, en `~/.vibe/config.toml`:

```toml
[[mcp_servers]]
name = "carburantes"
transport = "stdio"
command = "python3"
args = ["/ruta/a/carburantes-cli/carburantes-mcp"]
```

Los límites del ministerio se comprueban aquí también: **7 días** por consulta,
**20 resultados** y **30 minutos de caché**. La caché va a
`$CARBURANTES_MCP_CACHE` o `~/.cache/carburantes-mcp`, y `CARBURANTES_MCP_TTL`
cambia su vida en segundos. Con `CARBURANTES_HISTORICO` se apunta `historico` a
otro Worker.

## Web e historia diaria

Las gráficas están en:

**https://carburantes-precios.paolocorreyero.workers.dev**

Una línea por combustible, selector de provincia (o España entera) y rango de
fechas, más una comparativa entre provincias del periodo elegido. La dirección
guarda el estado (provincia, fechas y combustibles), así que un enlace se puede
compartir tal cual, y hay un botón para bajar la serie visible en CSV. Los
sirve un Worker con una base D1 y un cron que añade cada día.

### Endpoints de solo lectura

| Endpoint | Qué devuelve |
|---|---|
| `GET /api/rango` | primera y última fecha cargadas, filas, provincias y combustibles |
| `GET /api/evolucion?combustible=GOA&provincia=28&desde=2026-01-01&hasta=2026-11-29` | media, mínimo, máximo y estaciones de cada día; sin `provincia`, España entera ponderada por estaciones |
| `GET /api/comparativa?combustible=GOA&desde=…&hasta=…` | media del periodo por provincia, de la más barata a la más cara; agrupa por meses completos, así que un rango que empieza a mitad de mes se lleva el mes entero |
| `GET /api/estado` | rango disponible, número de filas y combustibles |

Las respuestas de `/api/*` se guardan en la caché del Worker: repetir la misma
consulta (recargar la página, cambiar de provincia y volver) no vuelve a tocar
la base.

### Tablas

`carburantes-agregado`:

```sql
CREATE TABLE agregado_diario (
  fecha TEXT NOT NULL, provincia TEXT NOT NULL, combustible TEXT NOT NULL,
  medio REAL NOT NULL, minimo REAL NOT NULL, maximo REAL NOT NULL,
  estaciones INTEGER NOT NULL,
  PRIMARY KEY (provincia, combustible, fecha)
) WITHOUT ROWID;
```

La clave primaria **es** el índice por (provincia, combustible, fecha) que
piden las gráficas. `WITHOUT ROWID` evita guardar cada fila dos veces (tabla e
índice), así un día nuevo cuesta una escritura por fila en vez de 1,5.

Dos tablas pequeñas la acompañan:

```sql
CREATE TABLE meta (
  clave TEXT PRIMARY KEY, desde TEXT, hasta TEXT,
  filas INTEGER NOT NULL DEFAULT 0, actualizado TEXT NOT NULL
);

CREATE TABLE dia_provincia (
  fecha TEXT NOT NULL, provincia TEXT NOT NULL,
  PRIMARY KEY (fecha, provincia)
) WITHOUT ROWID;
```

`meta` guarda el rango y el total de filas, que es lo que devuelve `/api/rango`:
pedir el mínimo y el máximo de la tabla grande recorre sus 300.000 filas, y
saberlo por adelantado sale casi gratis. `dia_provincia` apunta qué provincias
ya están escritas para cada día, para que el cron, que reintenta, no sume dos
veces lo que ya contó.

Dos más guardan las sumas ya hechas, para que dibujar una línea de España
entera o comparar provincias no recorra la tabla diaria:

```sql
CREATE TABLE nacional_dia (
  combustible TEXT NOT NULL, fecha TEXT NOT NULL, medio REAL NOT NULL,
  minimo REAL NOT NULL, maximo REAL NOT NULL, estaciones INTEGER NOT NULL,
  PRIMARY KEY (combustible, fecha)
) WITHOUT ROWID;

CREATE TABLE provincia_mes (
  combustible TEXT NOT NULL, mes TEXT NOT NULL, provincia TEXT NOT NULL,
  medio REAL NOT NULL, minimo REAL NOT NULL, maximo REAL NOT NULL,
  estaciones INTEGER NOT NULL,
  PRIMARY KEY (combustible, mes, provincia)
) WITHOUT ROWID;
```

El cron las va completando con el día nuevo y el cargador hace lo mismo con los
días que va metiendo, así que cargar historia no obliga a recalcular nada: el
día recién escrito tiene todas las provincias en memoria y de ahí sale la fila
nacional, y los meses se acumulan y se vuelcan al cambiar de mes (mezclar dos
parciales por número de estaciones da el mismo resultado que calcular el mes
entero). Cuesta tres escrituras por día más una tanda por mes, y cero lecturas.

Si alguna vez hay que rehacerlas desde la tabla diaria entera:

```sh
npx wrangler d1 execute carburantes-agregado --remote --file d1/precalcular.sql
```

Detalle por gasolinera, una base por año (`carburantes-detalle-2026`, …). Por
defecto no se carga: ese detalle se pregunta en vivo con el MCP, que para eso
está, y así la web solo guarda lo que dibujan las gráficas.

```sql
CREATE TABLE detalle_dia (
  fecha TEXT NOT NULL, id_estacion TEXT NOT NULL, provincia TEXT NOT NULL,
  municipio TEXT, rotulo TEXT, goa REAL, g95e5 REAL, g98e5 REAL,
  PRIMARY KEY (fecha, id_estacion)
) WITHOUT ROWID;
```

### Carga inicial, por lotes y reanudable

```sh
# solo el agregado, que es lo que dibujan las gráficas
python3 d1/cargar.py --desde 2021-07-01 --hasta 2022-12-31
```

Descarga el fichero de cada día (12 MB con todas las provincias), agrega y
escribe por lotes. Cada día terminado se apunta en la tabla `carga`, y los
`INSERT … ON CONFLICT DO UPDATE` no duplican filas: se puede repetir sin miedo.
Va de lo más reciente hacia atrás y se puede cortar con `--max-filas`, así que
la historia se completa en varias pasadas. La autenticación sale de
`CLOUDFLARE_API_TOKEN` o del token de `wrangler login`.

Si es la primera vez en tu cuenta, el cargador busca una base llamada
`carburantes-agregado` y, si no la hay, la crea con su tabla. Los identificadores
quedan en `d1/bases.json`, que no se versiona: cada cuenta usa los suyos.

### Actualización diaria

El cron `*/15 * * * *` del Worker agrega **una provincia por invocación**, porque
cada ejecución tiene un tope de CPU pequeño y el fichero provincial ya pesa lo
suyo: descarga el día cerrado de esa provincia y hace upsert de tres filas. Con
96 huecos al día, las 52 provincias caben en trece horas, de sobra antes de que
llegue el día siguiente.

Siempre empieza por el día más antiguo que falte, no por el de ayer: si el
Ministerio se cae unos días, el cron los va recuperando de uno en uno en vez de
dejar el hueco. Un día se da por terminado cuando están sus 52 provincias (cada
una apuntada en `dia_provincia`, con datos o sin ellos) y solo entonces avanza
`meta.hasta`, así que las gráficas nunca muestran medio día como último dato.
Los errores de red y los 503 se apuntan y se reintentan en la siguiente vuelta.
Se puede disparar a mano:

```sh
npx wrangler dev --remote --test-scheduled --config worker/wrangler.toml
curl "http://localhost:8787/__scheduled?cron=*"
```

Para desplegar: `npx wrangler deploy --config worker/wrangler.toml`.

## Tests

```sh
python -m unittest discover -s tests -v
```

Las 107 pruebas no tocan la red: la API se sustituye por respuestas fijas y
Cloudflare por un doble. Cubren el parseo de precios y fechas, los catálogos,
los filtros, el orden, el formato de las tres salidas, la comparación de
productos, la ficha de una estación con `--id`, la caché y los códigos de
salida; en `tests/test_mcp.py` el protocolo MCP, los límites de la API, la caché
de 30 minutos y la herramienta `historico`; y en `tests/test_d1.py` los agregados, el escapado del SQL
y el troceado de los INSERT del cargador. El CI las pasa en Python 3.9, 3.11 y
3.13, comprueba la sintaxis del Worker y `ruff` revisa el estilo.

## Licencia

MIT. Ver [LICENSE](LICENSE).
