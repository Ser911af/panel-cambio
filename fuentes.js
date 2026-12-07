const STAC = "https://planetarycomputer.microsoft.com/api/stac/v1/search";

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const crosses = (yi > lat) !== (yj > lat);
    if (crosses && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function coversPoint(feature, lon, lat) {
  const geometry = feature.geometry;
  if (!geometry) return false;
  if (geometry.type === "Polygon") return pointInRing(lon, lat, geometry.coordinates[0]);
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some(function (polygon) {
      return pointInRing(lon, lat, polygon[0]);
    });
  }
  return false;
}

function previewUrl(itemId, windowBox, source) {
  const box = windowBox.map(function (value) { return value.toFixed(5); }).join(",");
  const base = "https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/" + box + "/1200x800.png?item="
    + encodeURIComponent(itemId) + "&nodata=0&coord_crs=EPSG:4326";
  if (source === "landsat") {
    return base
      + "&collection=landsat-c2-l2"
      + "&assets=red&assets=green&assets=blue"
      + "&rescale=7000,24000&rescale=7000,24000&rescale=7000,24000"
      + "&color_formula=" + encodeURIComponent("gamma RGB 1.15");
  }
  return base
    + "&collection=sentinel-2-l2a"
    + "&assets=visual"
    + "&asset_bidx=" + encodeURIComponent("visual|1,2,3");
}

async function readPoint(itemId, lon, lat, source) {
  const collection = source === "landsat" ? "landsat-c2-l2" : "sentinel-2-l2a";
  const assets = source === "landsat" ? "&assets=red&assets=green&assets=blue" : "&assets=visual";
  const url = "https://planetarycomputer.microsoft.com/api/data/v1/item/point/"
    + lon.toFixed(5) + "," + lat.toFixed(5)
    + "?collection=" + collection + "&item=" + encodeURIComponent(itemId) + assets;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.values || null;
  } catch (error) {
    return null;
  }
}

// Máscara de nubes de cada imagen, leída en los puntos del encuadre.
// Landsat qa_pixel: bit 1 nube dilatada, bit 3 nube, bit 4 sombra de nube.
// Sentinel-2 SCL: 3 sombra, 8 y 9 nube, 10 cirros.
async function readMask(itemId, lon, lat, source) {
  const collection = source === "landsat" ? "landsat-c2-l2" : "sentinel-2-l2a";
  const asset = source === "landsat" ? "qa_pixel" : "SCL";
  const url = "https://planetarycomputer.microsoft.com/api/data/v1/item/point/"
    + lon.toFixed(5) + "," + lat.toFixed(5)
    + "?collection=" + collection + "&item=" + encodeURIComponent(itemId) + "&assets=" + asset;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.values ? payload.values[0] : null;
  } catch (error) {
    return null;
  }
}

function maskIsCloud(value, source) {
  if (value == null) return false;
  if (source === "landsat") return (value & ((1 << 1) | (1 << 3) | (1 << 4))) !== 0;
  return value === 3 || value === 8 || value === 9 || value === 10;
}

// Una nube es brillante en rojo, verde y azul a la vez. Landsat L2: reflectancia = DN * 0,0000275 - 0,2,
// así que 18000 es ~0,30. Sentinel-2 visual es de 8 bits.
function pixelIsBright(values, source) {
  if (!Array.isArray(values) || values.length < 3) return false;
  const floor = source === "landsat" ? 18000 : 200;
  return values.slice(0, 3).every(function (value) { return value > floor; });
}

function pixelHasGround(values, source) {
  const floor = source === "landsat" ? 100 : 5;
  return Array.isArray(values) && values.some(function (value) { return value > floor; });
}

// La vista previa sale a 1200x800: el encuadre es 3:2 para que la foto no se estire.
const WINDOW_ASPECT = 1.5;

function windowBoxFor(lon, lat, delta) {
  const dx = delta * WINDOW_ASPECT;
  return [lon - dx, lat - delta, lon + dx, lat + delta];
}

function windowSamples(lon, lat, delta) {
  const box = windowBoxFor(lon, lat, delta);
  return [
    [box[0], box[1]],
    [box[2], box[1]],
    [box[0], box[3]],
    [box[2], box[3]],
    [lon, lat]
  ];
}

// Un solo encuadre para todas las fotos: Antes y Después siempre muestran el mismo lugar.
// Si una escena no cubre el encuadre completo, ese día se salta en vez de hacer zoom.
async function fitWindow(itemId, lon, lat, source, delta) {
  const reads = await Promise.all(windowSamples(lon, lat, delta).map(function (sample) {
    return readPoint(itemId, sample[0], sample[1], source);
  }));
  if (!reads.every(function (values) { return pixelHasGround(values, source); })) return null;
  if (reads.filter(function (values) { return pixelIsBright(values, source); }).length >= 2) return null;
  // La nube de la escena entera puede ser baja y aun así tapar el encuadre: se mira la máscara aquí.
  const masks = await Promise.all(windowSamples(lon, lat, delta).map(function (sample) {
    return readMask(itemId, sample[0], sample[1], source);
  }));
  const cloudy = masks.filter(function (value) { return maskIsCloud(value, source); }).length;
  if (cloudy >= 2) return null;
  return windowBoxFor(lon, lat, delta);
}

async function searchCollection(collection, bbox, start, end) {
  let url = STAC;
  let method = "POST";
  let body = {
    collections: [collection],
    bbox: bbox,
    datetime: start + "T00:00:00Z/" + end + "T23:59:59Z",
    limit: 100,
    sortby: [{ field: "datetime", direction: "desc" }]
  };
  const features = [];
  let truncated = false;
  for (let page = 0; page < 4; page += 1) {
    const options = { method: method };
    if (method === "POST") {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(collection);
    const payload = await response.json();
    const batch = payload.features || [];
    batch.forEach(function (feature) { features.push(feature); });
    const next = (payload.links || []).find(function (link) { return link.rel === "next"; });
    if (!next || batch.length < 100) break;
    if (page === 3) {
      truncated = true;
      break;
    }
    url = next.href;
    method = String(next.method || "GET").toUpperCase();
    body = next.body || null;
    if (method === "POST" && !body) method = "GET";
  }
  return { features: features, truncated: truncated };
}

async function loadArchive(territory, start, end) {
  const url = "https://archive-api.open-meteo.com/v1/archive?latitude=" + territory.lat
    + "&longitude=" + territory.lon
    + "&start_date=" + start
    + "&end_date=" + end
    + "&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max"
    + "&timezone=America%2FBogota";
  const response = await fetch(url);
  if (!response.ok) throw new Error("lluvia");
  const payload = await response.json();
  const byDate = {};
  payload.daily.time.forEach(function (day, index) {
    byDate[day] = {
      rain: payload.daily.precipitation_sum[index],
      tmax: payload.daily.temperature_2m_max[index],
      tmin: payload.daily.temperature_2m_min[index]
    };
  });
  return byDate;
}

async function loadWaves(territory) {
  const url = "https://marine-api.open-meteo.com/v1/marine?latitude=" + territory.lat
    + "&longitude=" + territory.lon
    + "&daily=wave_height_max,wave_period_max"
    + "&timezone=America%2FBogota&past_days=60&forecast_days=1";
  const response = await fetch(url);
  if (!response.ok) throw new Error("ola");
  const payload = await response.json();
  const byDate = {};
  payload.daily.time.forEach(function (day, index) {
    byDate[day] = payload.daily.wave_height_max[index];
  });
  return byDate;
}

async function opticalByDay(features, days, territory) {
  const groups = {};
  features.forEach(function (feature) {
    const key = bogotaKey(feature.properties.datetime);
    if (days.indexOf(key) === -1) return;
    if (!coversPoint(feature, territory.lon, territory.lat)) return;
    const cloud = feature.properties["eo:cloud_cover"];
    if (cloud == null) return;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ feature: feature, cloud: cloud });
  });
  const byDay = {};
  const jobs = days.map(function (day) {
    return chooseScene(groups[day] || [], territory).then(function (chosen) {
      byDay[day] = chosen;
    });
  });
  await Promise.all(jobs);
  return byDay;
}

async function chooseScene(candidates, territory) {
  const ordered = candidates.slice().sort(function (a, b) { return a.cloud - b.cloud; });
  const clearOnes = ordered.filter(function (candidate) { return candidate.cloud < CLEAR_MAX_CLOUD; });
  for (let i = 0; i < clearOnes.length; i += 1) {
    const windowBox = await fitWindow(clearOnes[i].feature.id, territory.lon, territory.lat, "sentinel", territory.window);
    if (windowBox) {
      return {
        state: "clear",
        cloud: clearOnes[i].cloud,
        preview: previewUrl(clearOnes[i].feature.id, windowBox, "sentinel")
      };
    }
  }
  if (!ordered.length) return { state: "empty", cloud: null, preview: null };
  return { state: ordered[0].cloud < CLEAR_MAX_CLOUD ? "empty" : "cloudy", cloud: ordered[0].cloud, preview: null };
}

function radarByDay(features, days, territory) {
  const marks = {};
  features.forEach(function (feature) {
    const key = bogotaKey(feature.properties.datetime);
    if (days.indexOf(key) === -1) return;
    if (coversPoint(feature, territory.lon, territory.lat)) marks[key] = true;
  });
  return marks;
}

function preloadPreviews(optical, days) {
  const urls = [];
  for (let i = days.length - 1; i >= 0 && urls.length < 15; i -= 1) {
    const preview = optical[days[i]] && optical[days[i]].preview;
    if (preview) urls.push(preview);
  }
  urls.forEach(function (url) {
    const image = new Image();
    image.src = url;
  });
}

async function fetchStac(body) {
  let url = STAC;
  let method = "POST";
  const features = [];
  let truncated = false;
  for (let page = 0; page < 8; page += 1) {
    const options = { method: method };
    if (method === "POST") {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    if (!response.ok) throw new Error("historial");
    const payload = await response.json();
    const batch = payload.features || [];
    batch.forEach(function (feature) { features.push(feature); });
    const next = (payload.links || []).find(function (link) { return link.rel === "next"; });
    if (!next || batch.length < 100) break;
    if (page === 7) {
      truncated = true;
      break;
    }
    url = next.href;
    method = String(next.method || "GET").toUpperCase();
    body = next.body || null;
    if (method === "POST" && !body) method = "GET";
  }
  return { features: features, truncated: truncated };
}

function satelliteName(feature, source) {
  if (source === "sentinel") return "Sentinel-2";
  const platform = String(feature.properties.platform || "");
  const match = platform.match(/landsat-(\d+)/i);
  return match ? "Landsat " + match[1] : "Landsat";
}

// Landsat 7 perdió el corrector de líneas (SLC) el 31 de mayo de 2003: desde entonces
// sus fotos traen franjas vacías en diagonal. No entran a la película.
function landsat7Striped(feature, date) {
  return /landsat-7/i.test(String(feature.properties.platform || "")) && date >= "2003-05-31";
}

function rememberScene(best, feature, territory, source) {
  if (!coversPoint(feature, territory.lon, territory.lat)) return;
  const cloud = feature.properties["eo:cloud_cover"];
  if (cloud == null || cloud >= CLEAR_MAX_CLOUD) return;
  const date = bogotaKey(feature.properties.datetime);
  if (source === "landsat" && landsat7Striped(feature, date)) return;
  // Tier 2: la escena no se pudo ubicar bien, casi siempre por nube. No entra.
  if (source === "landsat" && feature.properties["landsat:collection_category"] === "T2") return;
  const incoming = {
    date: date,
    itemId: feature.id,
    cloud: cloud,
    preview: null,
    failed: false,
    source: source,
    satellite: satelliteName(feature, source)
  };
  const current = best[date];
  if (!current || (incoming.source === "sentinel" && current.source !== "sentinel") || (current.source === incoming.source && cloud < current.cloud)) {
    best[date] = incoming;
  }
}

async function loadImageHistory(territory, endDate) {
  const point = { type: "Point", coordinates: [territory.lon, territory.lat] };
  const sortby = [{ field: "datetime", direction: "asc" }];
  function bodyFor(collection, start) {
    return {
      collections: [collection],
      intersects: point,
      datetime: start + "T00:00:00Z/" + endDate + "T23:59:59Z",
      query: { "eo:cloud_cover": { lt: CLEAR_MAX_CLOUD } },
      limit: 100,
      sortby: sortby
    };
  }
  const [sentinelResult, landsatResult] = await Promise.allSettled([
    fetchStac(bodyFor("sentinel-2-l2a", "2017-01-01")),
    fetchStac(bodyFor("landsat-c2-l2", "1984-01-01"))
  ]);
  if (sentinelResult.status !== "fulfilled" && landsatResult.status !== "fulfilled") throw new Error("historial");
  const best = {};
  if (landsatResult.status === "fulfilled") {
    landsatResult.value.features.forEach(function (feature) {
      rememberScene(best, feature, territory, "landsat");
    });
  }
  if (sentinelResult.status === "fulfilled") {
    sentinelResult.value.features.forEach(function (feature) {
      rememberScene(best, feature, territory, "sentinel");
    });
  }
  const history = Object.keys(best).sort().map(function (date) { return best[date]; });
  const notes = [];
  if (landsatResult.status !== "fulfilled") notes.push("Landsat no respondió.");
  if (sentinelResult.status !== "fulfilled") notes.push("Sentinel-2 no respondió.");
  const truncated = (sentinelResult.status === "fulfilled" && sentinelResult.value.truncated)
    || (landsatResult.status === "fulfilled" && landsatResult.value.truncated);
  return { history: history, truncated: truncated, partial: notes.join(" ") };
}

async function loadPack(territory, days) {
  const warnings = [];
  const jobs = [
    loadArchive(territory, days[0], days[days.length - 1]),
    territory.marine ? loadWaves(territory) : Promise.resolve(null),
    searchCollection("sentinel-2-l2a", territory.bbox, days[0], days[days.length - 1]),
    searchCollection("sentinel-1-grd", territory.bbox, days[0], days[days.length - 1])
  ];
  const [weatherResult, wavesResult, opticalResult, radarResult] = await Promise.allSettled(jobs);
  if (weatherResult.status !== "fulfilled") return { error: "clima" };
  if (opticalResult.status !== "fulfilled") warnings.push("El catálogo óptico no respondió.");
  if (radarResult.status !== "fulfilled") warnings.push("El catálogo de radar no respondió.");
  if (territory.marine && wavesResult.status !== "fulfilled") warnings.push("La serie de ola no respondió.");
  if (opticalResult.status === "fulfilled" && opticalResult.value.truncated) {
    warnings.push("Alguna pasada óptica antigua pudo quedar fuera.");
  }
  if (radarResult.status === "fulfilled" && radarResult.value.truncated) {
    warnings.push("Alguna pasada de radar antigua pudo quedar fuera.");
  }
  const optical = opticalResult.status === "fulfilled"
    ? await opticalByDay(opticalResult.value.features, days, territory)
    : blankOptical(days);
  const radar = radarResult.status === "fulfilled"
    ? radarByDay(radarResult.value.features, days, territory)
    : {};
  if (opticalResult.status === "fulfilled") preloadPreviews(optical, days);
  return {
    days: days,
    weather: weatherResult.value,
    waves: wavesResult.status === "fulfilled" ? wavesResult.value : null,
    optical: optical,
    radar: radar,
    warnings: warnings.join(" ")
  };
}

function blankOptical(days) {
  const byDay = {};
  days.forEach(function (day) {
    byDay[day] = { state: "empty", cloud: null, preview: null };
  });
  return byDay;
}
