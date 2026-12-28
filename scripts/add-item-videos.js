#!/usr/bin/env node
"use strict";

/*
 * Añade al feed de la TV las videopresentaciones de las fichas verificadas.
 *
 * Los canales, programas, parrilla y el resto del catálogo siguen viniendo
 * del feed original. Aquí solo se suman vídeos al programa de presentaciones.
 * La vista pública tv_videos ya filtra: ficha verificada, vídeo no privado,
 * permiso para la TV y duración comprobada.
 *
 *   ITEMS_API_URL=… ITEMS_API_KEY=… ITEMS_MAP_URL=… \
 *     node scripts/add-item-videos.js --feed nuevo/feed.json --previous tv/feed.json
 *
 * Si no hay vídeos que añadir, el feed queda exactamente como estaba.
 * Si la base de datos no responde, se conservan los de la última vez.
 */

const fs = require("fs");

const SOURCE = "ficha";
const PROGRAM_ID = "archipielago-vivo";
const TIMEOUT_MS = 15000;

const text = value => String(value == null ? "" : value).trim();
const warn = message => console.log(`::warning::${message}`);

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i += 2) out[argv[i].replace(/^--/, "")] = argv[i + 1];
  return out;
}

function isValidRow(row) {
  return Boolean(row) &&
    /^[A-Z0-9-]{4,32}$/.test(row.id) &&
    /^[A-Za-z0-9_-]{11}$/.test(row.youtube_id) &&
    Number.isInteger(row.duration_seconds) && row.duration_seconds > 0 &&
    text(row.name) !== "";
}

async function fetchRows({ apiUrl, apiKey, fetchImpl = fetch }) {
  const res = await fetchImpl(`${apiUrl}/rest/v1/tv_videos?select=*&order=id`, {
    headers: { apikey: apiKey },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error("respuesta no válida");
  return rows;
}

/*
 * oEmbed es público y no necesita clave.
 * { ok: true, title, author } · { ok: false } si el vídeo ya no se puede
 * insertar · { ok: null } si YouTube no contesta y no se sabe.
 */
async function lookUpVideo(youtubeId, fetchImpl = fetch) {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`);
  try {
    const res = await fetchImpl(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if ([400, 401, 403, 404].includes(res.status)) return { ok: false };
    if (!res.ok) return { ok: null };
    const data = await res.json();
    return { ok: true, title: text(data.title), author: text(data.author_name) };
  } catch {
    return { ok: null };
  }
}

function buildEntry(row, video, { apiUrl, mapUrl, nowMs, newForHours }) {
  const img = text(row.img);
  const verifiedAt = row.verified_at ? new Date(row.verified_at).toISOString() : "";
  const age = nowMs - Date.parse(verifiedAt);
  const watchUrl = `https://www.youtube.com/watch?v=${row.youtube_id}`;

  const entity = {
    entity_id: row.id,
    name: text(row.name),
    map_url: mapUrl + encodeURIComponent(row.id),
    island: text(row.area),
    municipality: text(row.locality),
    img: !img || /^https?:\/\//i.test(img) ? img : `${apiUrl}/storage/v1/object/public/item-images/${img}`,
    status: "Activo",
    source: SOURCE,
    source_updated_at: verifiedAt,
    synced_at: verifiedAt
  };

  const media = {
    media_id: `YT-${row.youtube_id}`,
    provider: "youtube",
    provider_id: row.youtube_id,
    provider_url: watchUrl,
    embed_url: `https://www.youtube.com/embed/${row.youtube_id}`,
    youtube_id: row.youtube_id,
    type: "entity",
    media_type: "profile",
    program_id: PROGRAM_ID,
    tv_description: "",
    display_description: `Presentación de ${entity.name}`,
    tags: [],
    channels: ["general"],
    rights_status: "authorized",
    source: SOURCE,
    status: "Activo",
    embeddable: true,
    privacy_status: "",
    title: video.title || entity.name,
    description: "",
    channel_title: video.author || "",
    thumbnail: `https://i.ytimg.com/vi/${row.youtube_id}/hqdefault.jpg`,
    published_at: "",
    youtube_tags: "",
    duration_seconds: row.duration_seconds,
    youtube_license: "",
    metadata_updated_at: verifiedAt,
    entity_id: row.id,
    entity_ids: [row.id],
    entity_relation_type: "map_profile",
    entity_created_at: verifiedAt,
    is_new_entity: age >= 0 && age <= newForHours * 3600000,
    active: true,
    review_required: false,
    provider_supported_by_frontend: true,
    playable: true,
    schedulable: true
  };

  return { entity, media };
}

// Entradas que ya se añadieron en la publicación anterior.
function previousEntries(previous) {
  return ((previous && previous.media) || [])
    .filter(media => media.source === SOURCE && previous.entities && previous.entities[media.entity_id])
    .map(media => ({ media, entity: previous.entities[media.entity_id] }));
}

function addEntries(feed, entries) {
  const videos = new Set(feed.media.map(item => item.youtube_id).filter(Boolean));
  const entities = new Set(feed.media.flatMap(item => [item.entity_id, ...(item.entity_ids || [])]).filter(Boolean));
  const added = [];

  for (const { entity, media } of entries) {
    // La hoja manda sobre lo que ya tiene, también si allí está desactivado.
    if (videos.has(media.youtube_id) || entities.has(entity.entity_id)) {
      console.log(`Ya está en la hoja o repetido: ${entity.entity_id}`);
      continue;
    }
    videos.add(media.youtube_id);
    entities.add(entity.entity_id);
    added.push(entity.entity_id);

    feed.media.push(media);
    feed.entities = { ...feed.entities, [entity.entity_id]: entity };
    if (Array.isArray(feed.entity_media)) {
      feed.entity_media.push({
        entity_id: entity.entity_id,
        media_id: media.media_id,
        relation_type: "map_profile",
        is_primary: true,
        status: "Activo"
      });
    }
    feed.videos = {
      ...feed.videos,
      [media.youtube_id]: {
        entity_id: entity.entity_id,
        name: entity.name,
        map_url: entity.map_url,
        img: entity.img,
        date_created: media.entity_created_at
      }
    };
  }

  if (added.length) updateRotation(feed);
  return added;
}

// Con más vídeos, la vuelta completa puede necesitar más horas.
function updateRotation(feed) {
  const rotation = feed.policy && feed.policy.entity_rotation;
  if (!rotation) return;
  const playable = feed.media.filter(item => item.type === "entity" && item.playable === true);
  const seconds = playable.reduce((sum, item) => sum + (Number(item.duration_seconds) || 60), 0);
  rotation.total_playable_entities = new Set(playable.map(item => item.entity_id)).size;
  rotation.total_playable_media = playable.length;
  rotation.total_duration_seconds = seconds;
  const tier = (rotation.tiers || []).find(item => item.max_minutes === null || seconds <= item.max_minutes * 60);
  if (tier) rotation.current_full_cycle_hours = tier.full_cycle_hours;
}

async function collectEntries({ previous, apiUrl, apiKey, mapUrl, newForHours, nowMs = Date.now(), fetchImpl = fetch }) {
  const old = previousEntries(previous);
  let rows;
  try {
    rows = await fetchRows({ apiUrl, apiKey, fetchImpl });
  } catch (err) {
    warn(`No se pudieron leer las videopresentaciones (${err.message}). Se conservan las ${old.length} anteriores.`);
    return old;
  }

  const entries = [];
  for (const row of rows) {
    if (!isValidRow(row)) {
      warn(`Videopresentación con datos no válidos: ${text(row && row.id).replace(/[^A-Z0-9-]/g, "")}`);
      continue;
    }
    const video = await lookUpVideo(row.youtube_id, fetchImpl);
    if (video.ok === false) {
      warn(`El vídeo de la ficha ${row.id} ya no se puede ver fuera de YouTube. No se programa.`);
      continue;
    }
    if (video.ok === null) {
      const before = old.find(entry => entry.media.youtube_id === row.youtube_id);
      if (before) Object.assign(video, { title: before.media.title, author: before.media.channel_title });
    }
    entries.push(buildEntry(row, video, { apiUrl, mapUrl, nowMs, newForHours }));
  }
  return entries;
}

async function main() {
  const args = parseArgs(process.argv);
  const apiUrl = text(process.env.ITEMS_API_URL).replace(/\/+$/, "");
  const apiKey = text(process.env.ITEMS_API_KEY);
  const mapUrl = text(process.env.ITEMS_MAP_URL);
  if (!args.feed || !apiUrl || !apiKey || !mapUrl) {
    throw new Error("Faltan --feed, ITEMS_API_URL, ITEMS_API_KEY o ITEMS_MAP_URL");
  }

  const feed = JSON.parse(fs.readFileSync(args.feed, "utf8"));
  const previous = args.previous && fs.existsSync(args.previous)
    ? JSON.parse(fs.readFileSync(args.previous, "utf8"))
    : null;
  const newForHours = Number(feed.policy && feed.policy.entity_new && feed.policy.entity_new.new_for_hours) || 72;

  const entries = await collectEntries({ previous, apiUrl, apiKey, mapUrl, newForHours });
  const added = addEntries(feed, entries);
  if (added.length) fs.writeFileSync(args.feed, JSON.stringify(feed));
  console.log(`Videopresentaciones añadidas: ${added.length}${added.length ? ` (${added.join(", ")})` : ""}`);
}

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { addEntries, collectEntries, isValidRow };
