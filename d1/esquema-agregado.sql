-- Historia diaria agregada: una fila por provincia, combustible y día.
-- Todo va en una sola base: ~156 filas al día para 19 años caben de sobra
-- en el límite de 500 MB por base del plan gratuito.
-- La clave primaria ES el índice que piden las gráficas
-- (provincia, combustible, fecha). La tabla va WITHOUT ROWID para no repetir
-- la fila en un índice aparte: cuesta la mitad de escrituras, que es el
-- recurso escaso del plan gratuito.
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
