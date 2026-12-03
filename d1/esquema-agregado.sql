-- Historia diaria agregada: una fila por provincia, combustible y día.
-- Todo va en una sola base: ~156 filas al día, 19 años son unos 50 MB.
-- La clave primaria ES el índice que piden las gráficas
-- (provincia, combustible, fecha). La tabla va WITHOUT ROWID para no repetir
-- la fila en un índice aparte: cuesta la mitad de escrituras.
CREATE TABLE IF NOT EXISTS agregado_diario (
  fecha TEXT NOT NULL,
  provincia TEXT NOT NULL,
  combustible TEXT NOT NULL,
  medio REAL NOT NULL,
  minimo REAL NOT NULL,
  maximo REAL NOT NULL,
  estaciones INTEGER NOT NULL,
  PRIMARY KEY (provincia, combustible, fecha)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS provincia (
  codigo TEXT PRIMARY KEY,
  nombre TEXT NOT NULL
);

-- qué días ya están cargados: así la carga se puede repetir sin duplicar
CREATE TABLE IF NOT EXISTS carga (
  clave TEXT PRIMARY KEY,
  filas INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT NOT NULL,
  nota TEXT
);

-- Resumen de la tabla grande. Las consultas de las gráficas empiezan aquí en
-- vez de recorrer agregado_diario entera: mirar solo el rango de fechas de
-- 300.000 filas cuesta 300.000 lecturas y el plan gratis tiene 5 millones al día.
CREATE TABLE IF NOT EXISTS meta (
  clave TEXT PRIMARY KEY,
  desde TEXT,
  hasta TEXT,
  filas INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT NOT NULL
);

-- Qué provincias ya están escritas para cada día. Así el cron sabe cuándo un
-- día nuevo está completo y no vuelve a sumar filas que ya contó.
CREATE TABLE IF NOT EXISTS dia_provincia (
  fecha TEXT NOT NULL,
  provincia TEXT NOT NULL,
  PRIMARY KEY (fecha, provincia)
) WITHOUT ROWID;
