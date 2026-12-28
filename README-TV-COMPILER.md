# Compilador de Archipiélago Vivo TV

Este módulo mueve la resolución de parrilla fuera del navegador.

## Salidas públicas

- `/tv/feed.json`: export original más las videopresentaciones de las fichas verificadas.
- `/tv/schedule.json`: parrilla compilada con horizonte móvil de 7 días.
- `/tv/catalog-stats.json`: diagnóstico editorial por programa, canal y vídeo.
- `/tv/manifest.json`: versiones y URLs que consulta la TV.
- `/tv/catalogo/`: interfaz de revisión del catálogo.

## Diagnóstico editorial

Para cada programa y canal calcula:

- vídeos elegibles;
- horas únicas disponibles;
- horas programadas durante 7 días;
- uso medio diario;
- días estimados de cobertura;
- horas adicionales necesarias para alcanzar el objetivo de 7 días.

Para cada vídeo calcula:

- emisiones próximas 24 horas;
- emisiones próximas 7 días;
- horario exacto de cada emisión;
- canales en los que aparece;
- tiempo total emitido;
- separación media, mínima y máxima entre emisiones;
- datos editoriales y técnicos del feed.

Los vídeos se deduplican editorialmente por `youtube_id` dentro de cada programa.
Las emisiones se identifican mediante `airing_id`, de modo que un bloque global que
interrumpe un vídeo y luego lo reanuda no se contabiliza como dos reproducciones.

## Videopresentaciones de las fichas

`scripts/add-item-videos.js` añade al programa `archipielago-vivo` los vídeos
de las fichas verificadas, antes de compilar. Canales, programas, parrilla y el
resto del catálogo no cambian. Los vídeos nuevos entran en los bloques de
novedades durante 72 horas y después en la rotación de presentaciones.

- Si un vídeo o una ficha ya están en la hoja, manda la hoja.
- Si la base de datos no responde, se conservan los vídeos de la última vez.
- Si un vídeo se borra o deja de poder insertarse, no se programa y el workflow avisa.

Pruebas: `node --test test/*.test.js`

## Compilación manual

```bash
node scripts/compile-tv.js --input tv/feed.json --out tv
```

Variables opcionales:

```text
TV_SCHEDULE_DAYS=7
TV_TARGET_COVERAGE_DAYS=7
```
