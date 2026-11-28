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
https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes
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

Todas aceptan `--json`, `--csv` y `--limite`.

### `carburantes precio`

Los precios de ahora mismo, del más barato al más caro. El producto por defecto
es el gasóleo A.

Los precios y la hora que aparecen en los ejemplos de `precio` son los del día en
que se escribió esta página: cambian cada media hora. Los de `dia` y `serie` no
se mueven, porque son de días ya cerrados.

```sh
$ carburantes precio --provincia Madrid --limite 5
MADRID · Gasóleo A habitual · 862 estaciones · precios de 28/11/2026 23:02:01
mostrando 5 de 862 estaciones
fecha       precio  municipio    rótulo     dirección                        id
2026-11-28   1,439  Fuenlabrada  BALLENOIL  CALLE CONSTITUCION, 81           13166
2026-11-28   1,439  Fuenlabrada  PETROPRIX  CALLE CONSTITUCION (DE LA), 100  13633
2026-11-28   1,439  Fuenlabrada  PLENERGY   CALLE DE LA CONSTITUCIÓN, 69     16116
2026-11-28   1,439  Fuenlabrada  PETROPRIX  AVENIDA DE LA CANTUEÑA, 8        13255
2026-11-28   1,439  Fuenlabrada  PLENERGY   CALLE ENEBRO, 17                 14558
```

Con `--producto` se cambia de carburante y con `--municipio` se recorta a un
pueblo o ciudad:

```sh
$ carburantes precio --provincia Madrid --municipio Alcalá --producto G95E5 --limite 5
MADRID · Gasolina 95 E5 · 32 estaciones · precios de 28/11/2026 23:02:02
mostrando 5 de 32 estaciones
fecha       precio  municipio          rótulo     dirección                                         id
2026-11-28   1,299  Alcalá de Henares  ALCAMPO    C.C. LA DEHESA, AUTOVIA MADRID-BARCELONA km 34,0  3079
2026-11-28   1,339  Alcalá de Henares  PLENERGY   AVENIDA AVENIDA DE MADRID, 9                      16489
2026-11-28   1,339  Alcalá de Henares  PLENERGY   AVENIDA DE MADRID, 60                             14083
2026-11-28   1,339  Alcalá de Henares  LAVAPLUS   AVENIDA AJALVIR, 3                                15959
2026-11-28   1,339  Alcalá de Henares  BALLENOIL  CARRETERA M-300 (MARGEN IZQUIERDO) KM. 26,9       3153
```

Y con `--cerca` se buscan las estaciones alrededor de unas coordenadas, con
`--radio` en kilómetros (5 por defecto). Sigue ordenando por precio y añade la
distancia al lado. Esa distancia es en línea recta desde el punto que le des, no
en coche:

```sh
$ carburantes precio --provincia Madrid --cerca 40.4168,-3.7038 --radio 2 --limite 5
MADRID · Gasóleo A habitual · 11 estaciones · precios de 28/11/2026 23:02:03
a menos de 2.0 km de 40.4168, -3.7038
mostrando 5 de 11 estaciones
fecha       precio   km  municipio  rótulo     dirección                                         id
2026-11-28   1,699  1,3  Madrid     BLANCA     GLORIETA EMBAJADORES, 0                           4508
2026-11-28   1,699  1,4  Madrid     BALLENOIL  RONDA SEGOVIA, 37                                 3213
2026-11-28   1,699  1,5  Madrid     BLANCA     CALLE SEGOVIA C/V A PASEO VIRGEN DEL PUERTO, S/N  4520
2026-11-28   1,759  2,0  Madrid     SHELL      CALLE GOYA, 24                                    4710
2026-11-28   1,799  1,4  Madrid     REPSOL     PASEO SANTA MARIA DE LA CABEZA, 18                3218
```

### `carburantes dia FECHA`

El archivo de un día pasado, también de barato a caro. La fecha se puede
escribir de varias formas, y `ayer` vale.

```sh
$ carburantes dia 2026-11-20 --provincia Madrid --limite 5
MADRID · Gasóleo A habitual · 863 estaciones · archivo del 2026-11-20
mostrando 5 de 863 estaciones
fecha       precio  municipio    rótulo               dirección                                                                  id
2026-11-20   1,549  Alcorcón     ALCAMPO              AVENIDA EUROPA, S/N                                                        10658
2026-11-20   1,549  Fuenlabrada  ALCAMPO FUENLABRADA  CC. LORANCA ALCAMPO FUENLABRADA (AV. PABLO IGLESIAS, S/N, CIUDAD LORANCA)  4660
2026-11-20   1,559  Alcorcón     PLENERGY             AUTOVIA M-506, KM 9, SENTIDO, 28922 ALCORCÓN, MADRID KM. 9                 3098
2026-11-20   1,559  Alcorcón     PLENERGY             CR M-506 MOSTOLES-FUENLABRADA KM. 4                                        3092
2026-11-20   1,559  Alcorcón     PLENERGY             TRAVESÍA DE MÓSTOLES, 6                                                    16534
```

### `carburantes serie`

La evolución diaria de un producto: mínimo, media y máximo de cada jornada. Por
defecto mira los últimos 30 días.

```sh
$ carburantes serie --provincia Madrid --desde 2026-11-21 --hasta 2026-11-27
2026-11-21  863 estaciones
2026-11-22  863 estaciones
2026-11-23  863 estaciones
2026-11-24  863 estaciones
2026-11-25  861 estaciones
2026-11-26  862 estaciones
2026-11-27  862 estaciones
media del periodo: 1,771 · del 2026-11-21 al 2026-11-27: -0,056
fecha       estaciones  mínimo  media  máximo
2026-11-21         863   1,538  1,796   1,999
2026-11-22         863   1,538  1,793   1,999
2026-11-23         863   1,519  1,786   1,999
2026-11-24         863   1,509  1,774   1,983
2026-11-25         861   1,469  1,761   1,983
2026-11-26         862   1,449  1,748   1,983
2026-11-27         862   1,439  1,740   1,983
```

Al final de la lista deja un resumen con la media del periodo y cuánto ha
cambiado del primer día al último. Si quieres el país entero, se puede omitir
`--provincia`, pero entonces cada día son 12 MB: el CLI avisa antes de empezar.

### `carburantes provincias` y `carburantes productos`

Los dos listados que hacen falta para el resto: las 52 provincias con su código
y los 30 productos con su abreviatura y si tienen precio.

```sh
$ carburantes provincias madrid
código  provincia  ccaa
    28  MADRID     Madrid
```

```sh
$ carburantes productos gasolina
abreviatura  producto                precio en la api
G95E5        Gasolina 95 E5          sí
G95E10       Gasolina 95 E10         sí
G95E25       Gasolina 95 E25         sí
G95E85       Gasolina 95 E85         sí
G95E5+       Gasolina 95 E5 Premium  sí
G98E5        Gasolina 98 E5          sí
G98E10       Gasolina 98 E10         sí
GNAV         Gasolina de aviación    no
GREN         Gasolina renovable      sí
```

### Opciones comunes

| Opción | Para qué |
|---|---|
| `--provincia P` | provincia por nombre o por código (`28`, `8`, `Madrid`) |
| `--municipio M` | filtra por municipio, sin distinguir mayúsculas ni acentos |
| `--producto ABREV` | producto por abreviatura (`GOA`, `G95E5`, `GLP`…) o por parte del nombre |
| `--cerca LAT,LON` | solo las estaciones dentro del radio |
| `--radio KM` | radio de `--cerca`, 5 km por defecto |
| `--limite N` | corta la lista en N filas |
| `--json` / `--csv` | salida para programas |

El nombre del municipio y de la provincia se buscan por texto: `alcala` encuentra
`Alcalá de Henares`, y `madrid` sirve tanto para la provincia como para el
municipio.

## `--json` y `--csv`

Escriben solo los datos. La línea de resumen y los avisos van por la salida de
error, así que se pueden encadenar con otras herramientas sin ensuciar nada.

```sh
$ carburantes precio --provincia Madrid --producto G95E5 --limite 3 --json
MADRID · Gasolina 95 E5 · 857 estaciones · precios de 28/11/2026 23:02:11
mostrando 3 de 857 estaciones
[
  {
    "fecha": "2026-11-28",
    "precio": 1.185,
    "municipio": "Fuenlabrada",
    "rotulo": "BALLENOIL",
    "direccion": "CALLE CONSTITUCION, 81",
    "id": "13166"
  },
  {
    "fecha": "2026-11-28",
    "precio": 1.185,
    "municipio": "Fuenlabrada",
    "rotulo": "PETROPRIX",
    "direccion": "CALLE CONSTITUCION (DE LA), 100",
    "id": "13633"
  },
  {
    "fecha": "2026-11-28",
    "precio": 1.185,
    "municipio": "Fuenlabrada",
    "rotulo": "PLENERGY",
    "direccion": "CALLE DE LA CONSTITUCIÓN, 69",
    "id": "16116"
  }
]
```

```sh
$ carburantes serie --provincia Madrid --desde 2026-11-25 --hasta 2026-11-27 --csv
2026-11-25  861 estaciones
2026-11-26  862 estaciones
2026-11-27  862 estaciones
media del periodo: 1,750 · del 2026-11-25 al 2026-11-27: -0,021
fecha,estaciones,minimo,media,maximo
2026-11-25,861,1.469,1.761,1.983
2026-11-26,862,1.449,1.748,1.983
2026-11-27,862,1.439,1.74,1.983
```

En `precio` y `dia` las columnas son `fecha, precio, municipio, rotulo,
direccion, id` —con `distancia_km` de más cuando se usa `--cerca`—, y en `serie`,
`fecha, estaciones, minimo, media, maximo`. El CSV lleva el punto decimal y las
comas de las direcciones entre comillas, para que lo lean bien las hojas de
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
```

## Licencia

MIT. Ver [LICENSE](LICENSE).
