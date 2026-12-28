"use strict";

// node --test test/
const test = require("node:test");
const assert = require("node:assert/strict");
const { addEntries, collectEntries } = require("../scripts/add-item-videos.js");

const NOW = Date.parse("2026-12-28T12:00:00Z");
const ROW = {
  id: "ABCDEFGH", name: "Colectivo de prueba", area: "La Palma", locality: "Tazacorte",
  img: "ABCDEFGH/logo.webp", youtube_id: "aaaaaaaaaaa", duration_seconds: 90,
  verified_at: "2026-12-28T10:00:00+00:00"
};

const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
const fakeFetch = (rows, oembed = reply(200, { title: "Hola", author_name: "Canal" })) => async url =>
  String(url).includes("/oembed") ? oembed : rows;

const collect = (fetchImpl, previous = null) => collectEntries({
  previous, fetchImpl, nowMs: NOW, newForHours: 72,
  apiUrl: "https://api.test", apiKey: "k", mapUrl: "https://mapa.test/?id="
});

const feed = () => ({
  media: [{ media_id: "YT-bbbbbbbbbbb", youtube_id: "bbbbbbbbbbb", type: "entity", entity_id: "HOJAHOJA", playable: true, duration_seconds: 600 }],
  entities: { HOJAHOJA: { entity_id: "HOJAHOJA" } }, entity_media: [], videos: {},
  policy: { entity_rotation: { current_full_cycle_hours: 2, tiers: [{ max_minutes: 10, full_cycle_hours: 2 }, { max_minutes: null, full_cycle_hours: 6 }] } }
});

test("añade el vídeo, la ficha y ajusta la rotación", async () => {
  const f = feed();
  assert.deepEqual(addEntries(f, await collect(fakeFetch(reply(200, [ROW])))), ["ABCDEFGH"]);
  assert.equal(f.media[1].title, "Hola");
  assert.equal(f.media[1].is_new_entity, true);
  assert.equal(f.entities.ABCDEFGH.map_url, "https://mapa.test/?id=ABCDEFGH");
  assert.equal(f.entities.ABCDEFGH.img, "https://api.test/storage/v1/object/public/item-images/ABCDEFGH/logo.webp");
  assert.equal(f.policy.entity_rotation.current_full_cycle_hours, 6);
  assert.equal(f.policy.entity_rotation.total_duration_seconds, 690);
});

test("sin fichas el feed no cambia", async () => {
  const f = feed();
  addEntries(f, await collect(fakeFetch(reply(200, []))));
  assert.deepEqual(f, feed());
});

test("la hoja manda: ni vídeos ni fichas repetidas", async () => {
  const f = feed();
  const rows = [{ ...ROW, youtube_id: "bbbbbbbbbbb" }, { ...ROW, id: "HOJAHOJA" }];
  assert.deepEqual(addEntries(f, await collect(fakeFetch(reply(200, rows)))), []);
  assert.deepEqual(f, feed());
});

test("si la base de datos falla, conserva los anteriores", async () => {
  const before = feed();
  addEntries(before, await collect(fakeFetch(reply(200, [ROW]))));
  const f = feed();
  assert.deepEqual(addEntries(f, await collect(fakeFetch(reply(503)), before)), ["ABCDEFGH"]);
  assert.deepEqual(f, before);
});

test("si la ficha se retira, su vídeo desaparece", async () => {
  const before = feed();
  addEntries(before, await collect(fakeFetch(reply(200, [ROW]))));
  assert.deepEqual(await collect(fakeFetch(reply(200, [])), before), []);
});

test("descarta vídeos que ya no se pueden insertar y datos no válidos", async () => {
  assert.deepEqual(await collect(fakeFetch(reply(200, [ROW]), reply(401))), []);
  assert.deepEqual(await collect(fakeFetch(reply(200, [{ ...ROW, duration_seconds: null }, { ...ROW, youtube_id: "x" }, null]))), []);
});

test("si YouTube no contesta, el vídeo sigue con el título anterior", async () => {
  const before = feed();
  addEntries(before, await collect(fakeFetch(reply(200, [ROW]))));
  const [entry] = await collect(fakeFetch(reply(200, [ROW]), reply(503)), before);
  assert.equal(entry.media.title, "Hola");
});
