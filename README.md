<p align="center">
  <a href="https://archipielagovivo.org/">
    <img src="https://archipielagovivo.org/logo.webp" alt="Archipiélago Vivo" width="180">
  </a>
</p>

<h1 align="center">Archipiélago Vivo · Data</h1>

<p align="center">
  Datos públicos estáticos de <a href="https://archipielagovivo.org/">Archipiélago Vivo</a>.
</p>

Archivos públicos que alimentan [Archipiélago Vivo TV](https://tv.archipielagovivo.org/). Se publican en `data.archipielagovivo.org`.

> **El mapa ya no lee estos datos.** El [mapa actual](https://archipielagovivo.org/map/) los toma de la base de datos del proyecto. La carpeta `map/` es del mapa anterior, hecho con uMap, y se sigue actualizando solo mientras aquel exista.

## De dónde salen

```text
Hoja de Google (canales, programas, parrilla y catálogo)
    │  Apps Script
    ▼
Este repositorio  ◄── Vídeos de las fichas verificadas (Supabase)
    │  GitHub Actions, cada hora
    ▼
data.archipielagovivo.org/tv/feed.json
    ▼
Archipiélago Vivo TV
```

Los archivos JSON y GeoJSON de `tv/` y `map/` los escriben las tareas automáticas. No se editan a mano: el cambio se perdería en la siguiente actualización.

## Estructura

| Ruta | Contenido |
|---|---|
| `tv/feed.json` | Canales, programas, vídeos y parrilla. Es lo que lee la TV |
| `tv/schedule.json` | Emisiones calculadas para los próximos 7 días |
| `tv/catalog-stats.json` | Horas y repeticiones por programa, canal y vídeo |
| `tv/manifest.json` | Versiones y direcciones de los archivos anteriores |
| `tv/catalogo/` | [Página para revisar el catálogo](https://data.archipielagovivo.org/tv/catalogo/) |
| `map/` | Datos del mapa anterior |
| `scripts/` | Añadir los vídeos de las fichas, actualizar sus enlaces al mapa y calcular la parrilla |
| `test/` | Pruebas de los scripts |

## Tareas automáticas

| Tarea | Cuándo | Qué hace |
|---|---|---|
| Update TV data | Cada hora | Descarga la programación, añade los vídeos de las fichas y publica si hay cambios |
| Update map data | Cada hora | Actualiza `map/`. Se puede apagar cuando se borre el mapa de uMap |

Para no esperar: **Actions → Update TV data → Run workflow**.

## Pruebas

```sh
node --test test/*.test.js
```

## Más información

- [Compilador de la TV](README-TV-COMPILER.md): cómo se calcula la parrilla y qué vídeos de las fichas entran.
- [`tv`](https://github.com/ArchipielagoVivo/tv): la página que la emite.
- [`archipielagovivo-app`](https://github.com/ArchipielagoVivo/archipielagovivo-app): la web, el mapa y la base de datos.

Aquí solo se publican datos públicos. No se suben datos de contacto privados ni copias de la hoja.
