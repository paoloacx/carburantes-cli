-- Detalle por gasolinera y día: una fila por estación, con los tres
-- combustibles de las gráficas. Las bases de detalle van por año
-- (`carburantes-detalle-2026`, …), de modo que ninguna se acerca a 500 MB.
-- Igual que el agregado: la clave primaria (fecha, id_estacion) es el índice.
CREATE TABLE IF NOT EXISTS detalle_dia (
  fecha TEXT NOT NULL,
  id_estacion TEXT NOT NULL,
  provincia TEXT NOT NULL,
  municipio TEXT,
  rotulo TEXT,
  goa REAL,
  g95e5 REAL,
  g98e5 REAL,
  PRIMARY KEY (fecha, id_estacion)
) WITHOUT ROWID;

-- progreso de la carga, para reanudarla sin repetir filas
CREATE TABLE IF NOT EXISTS carga (
  clave TEXT PRIMARY KEY,
  filas INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT NOT NULL,
  nota TEXT
);
