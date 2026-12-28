"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { newMapUrl, updateMapLinks } = require("../scripts/update-map-links.js");

const MAP = "https://mapa.test/map/?item=";
const OLD = "https://umap.openstreetmap.fr/es/map/archipielago-vivo_1422295";

test("los enlaces del mapa antiguo llevan a la misma ficha en el actual", () => {
  assert.equal(newMapUrl(`${OLD}?feature=JFUKDKZZ`, MAP), `${MAP}JFUKDKZZ`);
  assert.equal(newMapUrl(`${OLD}?a=1&feature=JFUKDKZZ#7/28/-15`, MAP), `${MAP}JFUKDKZZ`);
});

test("la ficha que cambió de ID usa el nuevo", () => {
  assert.equal(newMapUrl(`${OLD}?feature=PEGVALFW`, MAP), `${MAP}ZARGMSAN`);
});

test("lo demás no se toca", () => {
  for (const url of [`${MAP}ABCDEFGH`, "https://umap.openstreetmap.fr/es/map/otro_1?feature=ABCDEFGH", "", null, undefined]) {
    assert.equal(newMapUrl(url, MAP), url);
  }
});

test("cambia todos los map_url del feed, estén donde estén", () => {
  const feed = {
    entities: { A: { map_url: `${OLD}?feature=JFUKDKZZ`, name: "A" } },
    videos: { x: { map_url: `${OLD}?feature=JFUKDKZZ` } },
    media: [{ provider_url: OLD, map_url: null }]
  };
  assert.equal(updateMapLinks(feed, MAP), 2);
  assert.equal(feed.entities.A.map_url, `${MAP}JFUKDKZZ`);
  assert.equal(feed.videos.x.map_url, `${MAP}JFUKDKZZ`);
  assert.equal(feed.media[0].provider_url, OLD);
});
