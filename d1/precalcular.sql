-- Rellena las dos tablas derivadas a partir de agregado_diario. Se puede
-- repetir: recalcula los valores en vez de acumularlos.

INSERT INTO nacional_dia (combustible, fecha, medio, minimo, maximo, estaciones)
SELECT combustible, fecha,
       ROUND(SUM(medio * estaciones) / SUM(estaciones), 3),
       MIN(minimo), MAX(maximo), SUM(estaciones)
FROM agregado_diario
GROUP BY combustible, fecha
ON CONFLICT (combustible, fecha) DO UPDATE SET
  medio = excluded.medio, minimo = excluded.minimo,
  maximo = excluded.maximo, estaciones = excluded.estaciones;

INSERT INTO provincia_mes (combustible, mes, provincia, medio, minimo, maximo, estaciones)
SELECT combustible, SUBSTR(fecha, 1, 7), provincia,
       ROUND(SUM(medio * estaciones) / SUM(estaciones), 3),
       MIN(minimo), MAX(maximo), SUM(estaciones)
FROM agregado_diario
GROUP BY combustible, SUBSTR(fecha, 1, 7), provincia
ON CONFLICT (combustible, mes, provincia) DO UPDATE SET
  medio = excluded.medio, minimo = excluded.minimo,
  maximo = excluded.maximo, estaciones = excluded.estaciones;
