#!/usr/bin/env node
"use strict";

/*
 * Cambia en el feed de la TV los enlaces al mapa antiguo (uMap, ?feature=ID)
 * por los del mapa actual. De ahí salen el enlace y el QR de cada ficha.
 *
 *   ITEMS_MAP_URL=… node scripts/update-map-links.js --feed nuevo/feed.json
 */

const fs = require("fs");

const OLD_MAP = /^https:\/\/umap\.openstreetmap\.fr\/[^?#]*archipielago-vivo_1422295\/?\?(?:[^#]*&)?feature=([A-Z0-9-]{4,32})(?:[&#].*)?$/i;

// Fichas que en el mapa actual tienen otro ID que en la hoja.
const NEW_IDS = { PEGVALFW: "ZARGMSAN" };

function newMapUrl(url, mapUrl) {
  const match = OLD_MAP.exec(String(url == null ? "" : url).trim());
  if (!match) return url;
  const id = match[1].toUpperCase();
  return mapUrl + encodeURIComponent(NEW_IDS[id] || id);
}

function updateMapLinks(node, mapUrl) {
  let changed = 0;
  if (!node || typeof node !== "object") return changed;
  for (const [key, value] of Object.entries(node)) {
    if (key === "map_url") {
      const next = newMapUrl(value, mapUrl);
      if (next !== value) {
        node[key] = next;
        changed += 1;
      }
    } else {
      changed += updateMapLinks(value, mapUrl);
    }
  }
  return changed;
}

function main() {
  const at = process.argv.indexOf("--feed");
  const file = at > 0 ? process.argv[at + 1] : "";
  const mapUrl = String(process.env.ITEMS_MAP_URL || "").trim();
  if (!file || !mapUrl) throw new Error("Faltan --feed o ITEMS_MAP_URL");

  const feed = JSON.parse(fs.readFileSync(file, "utf8"));
  const changed = updateMapLinks(feed, mapUrl);
  if (changed) fs.writeFileSync(file, JSON.stringify(feed));
  console.log(`Enlaces al mapa actualizados: ${changed}`);
}

if (require.main === module) main();

module.exports = { newMapUrl, updateMapLinks };
