const numberFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  territoryId: "medellin",
  stationId: "inundacion",
  dayIndex: FILM_DAYS - 1,
  playing: false,
  pack: null,
  token: 0,
  timer: null,
  broken: {},
  note: "",
  compareIndex: null,
  playAt: -1,
  linked: false
};

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(function (entry) {
    if (entry[0] === "class") node.className = entry[1];
    else if (entry[1] != null) node.setAttribute(entry[0], entry[1]);
  });
  (children || []).forEach(function (child) {
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return node;
}

function currentTerritory() {
  return territoryById(state.territoryId);
}

function currentStation() {
  return stationById(state.stationId);
}

function currentFrame() {
  if (!state.pack || state.pack.error || !state.pack.history) return null;
  return state.pack.history[state.dayIndex] || null;
}

function currentKey() {
  const frame = currentFrame();
  return frame ? frame.date : null;
}

function stopPlay() {
  state.playing = false;
  state.linked = false;
  state.compareIndex = null;
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
}

function ensureStation() {
  const fit = currentStation().fits[state.territoryId];
  if (!fit || fit.state === "no") state.stationId = DEFAULT_STATION[state.territoryId];
}

function amount(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return numberFormat.format(value);
}

function dayPhrase(station, clear, rain, temp, wave, radar) {
  const rainText = amount(rain);
  const tempText = amount(temp);
  const waveText = amount(wave);
  const radarText = radar ? "El radar pasó sobre el punto." : "El radar no pasó sobre el punto.";
  if (station === "bosque") {
    return clear
      ? "Hay foto para mirar el verdor." + (rainText ? " La lluvia de este día fue " + rainText + " mm." : " Sin dato de lluvia.")
      : "Sin foto." + (rainText ? " La lluvia fue " + rainText + " mm." : " Sin dato de lluvia.") + " El verdor no se puede leer.";
  }
  if (station === "sequia") {
    return clear
      ? "Hay foto del día." + (tempText ? " La máxima fue " + tempText + " °C." : "") + (rainText ? " La lluvia fue " + rainText + " mm." : "")
      : "Sin foto." + (tempText ? " Máxima " + tempText + " °C." : "") + (rainText ? " Lluvia " + rainText + " mm." : "");
  }
  if (station === "manglar") {
    return (clear ? "Hay foto de la franja." : "Sin foto.") + (waveText ? " La ola máxima fue " + waveText + " m." : " Sin dato de ola.");
  }
  if (station === "agua") {
    return clear
      ? "Hay foto para mirar el agua." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.")
      : "Sin foto." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.") + " El tamaño del agua no se ve.";
  }
  if (station === "inundacion") {
    return clear
      ? "Hay foto." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.") + " Esta imagen todavía no mide si el agua se salió."
      : "Sin foto." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.") + (radar == null ? "" : " " + radarText);
  }
  if (station === "cultivo") {
    return (clear ? "Hay foto del día." : "Sin foto.") + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.");
  }
  if (station === "suelo") {
    return clear
      ? "Hay foto para mirar suelo abierto." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.")
      : "Sin foto." + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.");
  }
  if (station === "fuego") {
    return (clear ? "Hay foto." : "Sin foto.") + (rainText ? " Llovió " + rainText + " mm." : " Sin dato de lluvia.") + " El punto de calor de este día no está conectado.";
  }
  return (clear ? "Hay foto de la costa." : "Sin foto.")
    + (waveText ? " La ola máxima fue " + waveText + " m." : " Sin dato de ola.")
    + (clear ? " El retroceso de unos metros no se distingue aquí." : "");
}

function renderSwitch() {
  const host = document.getElementById("switch");
  host.replaceChildren();
  territories.forEach(function (territory) {
    const button = el("button", {
      type: "button",
      "aria-pressed": territory.id === state.territoryId ? "true" : "false"
    }, [
      el("strong", null, [territory.name]),
      el("span", null, [territory.region])
    ]);
    button.addEventListener("click", function () {
      if (state.territoryId === territory.id) return;
      state.territoryId = territory.id;
      ensureStation();
      state.note = "";
      loadTerritory();
    });
    host.append(button);
  });
}

function renderActions() {
  const play = document.getElementById("play");
  const last = document.getElementById("last-clear");
  const ready = state.pack && !state.pack.error;
  play.disabled = !ready;
  last.disabled = !ready;
  if (reduceMotion) play.textContent = "Día siguiente";
  else play.textContent = state.playing ? "Pausa" : "Reproducir";
  play.setAttribute("aria-pressed", state.playing ? "true" : "false");
}

function onPreviewError(image) {
  const failed = image.getAttribute("src");
  if (!failed || state.broken[failed]) return;
  state.broken[failed] = true;
  if (state.playing) {
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    advancePlay();
    return;
  }
  renderScene();
  renderReading();
}

function sceneImage() {
  const image = document.createElement("img");
  image.addEventListener("error", function () { onPreviewError(image); });
  return image;
}

function fillSceneImage(image, caption, frame, territory, label) {
  const satellite = frame.satellite || "Sentinel-2";
  const alt = (label ? label + ". " : "") + territory.name + ", " + formatLong(frame.date) + ". " + satellite + ", recorte alrededor del punto.";
  if (image.getAttribute("src") !== frame.preview) image.src = frame.preview;
  image.alt = alt;
  caption.replaceChildren(
    el("span", { class: "dot" + (frame.source === "sentinel" ? " sentinel" : ""), "aria-hidden": "true" }),
    (label ? label + " · " : "") + satellite + " · " + formatLong(frame.date)
  );
  const holder = image.parentElement;
  if (holder) {
    let year = holder.querySelector(":scope > .scene-year");
    if (!year) {
      year = el("p", { class: "scene-year", "aria-hidden": "true" });
      holder.append(year);
    }
    year.textContent = frame.date.slice(0, 4);
  }
}

function renderPair(host, territory, before, after) {
  host.classList.add("comparing");
  if (host.querySelectorAll(".pane").length !== 2) {
    host.replaceChildren();
    [0, 1].forEach(function () {
      const pane = el("div", { class: "pane" });
      pane.append(sceneImage(), el("p", { class: "scene-date" }));
      host.append(pane);
    });
  }
  const panes = host.querySelectorAll(".pane");
  fillSceneImage(panes[0].querySelector("img"), panes[0].querySelector(".scene-date"), before, territory, "Antes");
  fillSceneImage(panes[1].querySelector("img"), panes[1].querySelector(".scene-date"), after, territory, "Después");
}

function renderScene() {
  const host = document.getElementById("scene");
  const territory = currentTerritory();
  if (!state.pack) {
    host.classList.remove("comparing");
    host.replaceChildren(el("p", { class: "scene-note" }, ["Leyendo la lluvia y las pasadas del satélite."]));
    return;
  }
  if (state.pack.error || !currentFrame()) {
    host.classList.remove("comparing");
    host.replaceChildren(el("p", { class: "scene-note" }, ["No pude leer las imágenes de este punto."]));
    return;
  }
  const frame = currentFrame();
  const before = state.playing && state.compareIndex != null ? state.pack.history[state.compareIndex] : null;
  if (before && before.preview && frame.preview && !state.broken[before.preview] && !state.broken[frame.preview]) {
    renderPair(host, territory, before, frame);
    return;
  }
  host.classList.remove("comparing");
  const key = frame.date;
  const broken = frame.preview && state.broken[frame.preview];
  if (!frame.preview && !frame.failed) {
    host.replaceChildren(
      el("p", { class: "scene-note" }, [formatLong(key)]),
      el("p", { class: "scene-sub" }, ["Preparando esta imagen."])
    );
    return;
  }
  if (frame.preview && !broken) {
    if (host.querySelector(".pane")) host.replaceChildren();
    let image = host.querySelector("img");
    let caption = host.querySelector(".scene-date");
    if (!image) {
      host.replaceChildren();
      image = sceneImage();
      caption = el("p", { class: "scene-date" });
      host.append(image, caption);
    }
    fillSceneImage(image, caption, frame, territory);
    return;
  }
  const sentence = broken
    ? "La vista previa no cargó. Las cifras del día siguen disponibles."
    : "Sin foto este día.";
  host.replaceChildren(
    el("p", { class: "scene-note" }, [formatLong(key)]),
    el("p", { class: "scene-sub" }, [sentence])
  );
}

function figure(value, label) {
  return el("div", { class: "figure" }, [
    el("b", null, [value]),
    el("span", null, [label])
  ]);
}

function renderReading() {
  const host = document.getElementById("reading");
  const territory = currentTerritory();
  const station = currentStation();
  const fit = station.fits[territory.id];
  if (!state.pack || state.pack.error || !currentFrame()) {
    host.replaceChildren(
      el("p", { class: "kicker" }, [territory.name]),
      el("p", null, [territory.lead])
    );
    return;
  }
  const frame = currentFrame();
  const key = frame.date;
  const weather = state.pack.weather[key] || {};
  const wave = state.pack.waves ? state.pack.waves[key] : null;
  const clear = Boolean(frame.preview) && !state.broken[frame.preview];
  const figures = [
    figure(amount(weather.rain) == null ? "sin dato" : amount(weather.rain) + " mm", "Lluvia"),
    figure(amount(weather.tmax) == null ? "sin dato" : amount(weather.tmax) + " °C", "Máxima")
  ];
  if (station.series === "ola") {
    figures.push(figure(
      !territory.marine ? "—" : (amount(wave) == null ? "sin dato" : amount(wave) + " m"),
      territory.marine ? "Ola máxima" : "Sin ola: no hay costa"
    ));
  }
  if (frame.cloud != null) figures.push(figure(amount(frame.cloud) + " %", "Nube sobre el punto"));
  host.replaceChildren(
    el("p", { class: "date" }, [formatLong(key)]),
    el("h2", null, [station.title]),
    el("p", { class: "stamp " + fit.state }, [STAMP[fit.state]]),
    el("div", { class: "figures" }, figures),
    el("p", { class: "phrase" }, [dayPhrase(station.id, clear, weather.rain, weather.tmax, wave, null)]),
    el("p", { class: "context" }, [fit.text]),
    state.note ? el("p", { class: "note" }, [state.note]) : el("span", { class: "note", hidden: "hidden" })
  );
}

// Inicio de Landsat 8 operativo: fin del tramo en que solo Landsat 7 (con falla) fotografiaba seguido.
const SLC_GAP = ["2003-05-31", "2013-04-11"];

function dayValue(key) {
  const parts = key.split("-").map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function filmScale(history) {
  const start = Date.UTC(Number(history[0].date.slice(0, 4)), 0, 1);
  const end = Date.UTC(Number(history[history.length - 1].date.slice(0, 4)) + 1, 0, 1);
  return function (key) {
    return Math.min(100, Math.max(0, ((dayValue(key) - start) / (end - start)) * 100));
  };
}

function nearestIndex(history, fraction) {
  const start = Date.UTC(Number(history[0].date.slice(0, 4)), 0, 1);
  const end = Date.UTC(Number(history[history.length - 1].date.slice(0, 4)) + 1, 0, 1);
  const target = start + fraction * (end - start);
  let best = 0;
  let bestGap = Infinity;
  history.forEach(function (frame, index) {
    if (frame.failed) return;
    const gap = Math.abs(dayValue(frame.date) - target);
    if (gap < bestGap) {
      bestGap = gap;
      best = index;
    }
  });
  return best;
}

function syncFilm() {
  const history = state.pack && state.pack.history;
  const frame = currentFrame();
  if (!history || !frame) return;
  const scale = filmScale(history);
  const cursor = document.querySelector("#film .cursor");
  if (cursor) cursor.style.left = scale(frame.date) + "%";
  const scrub = document.querySelector("#film .scrub");
  if (scrub) {
    scrub.value = String(state.dayIndex);
    scrub.setAttribute("aria-valuetext", (frame.satellite || "Sentinel-2") + ", " + formatLong(frame.date));
  }
  document.querySelectorAll("#film .tick").forEach(function (tick) {
    const item = history[Number(tick.dataset.i)];
    tick.classList.toggle("failed", Boolean(item && item.failed));
  });
}

function jumpTo(index) {
  stopPlay();
  state.note = "";
  reveal(index).then(function (ok) {
    if (!ok) syncFilm();
  });
}

function renderFilm() {
  const host = document.getElementById("film");
  const legend = document.getElementById("legend");
  host.replaceChildren();
  const history = state.pack && state.pack.history;
  if (!history || !history.length) {
    legend.textContent = "";
    return;
  }
  const scale = filmScale(history);
  const ticks = el("div", { class: "ticks", "aria-hidden": "true" });
  const firstYear = Number(history[0].date.slice(0, 4));
  const lastYear = Number(history[history.length - 1].date.slice(0, 4));
  if (SLC_GAP[1] > history[0].date && SLC_GAP[0] < history[history.length - 1].date) {
    const left = scale(SLC_GAP[0]);
    const band = el("div", { class: "gap-band", style: "left:" + left + "%;width:" + (scale(SLC_GAP[1]) - left) + "%" }, [
      el("span", null, ["Landsat 7 con falla · pocas fotos"])
    ]);
    ticks.append(band);
  }
  history.forEach(function (frame, index) {
    const height = Math.max(30, Math.round(((CLEAR_MAX_CLOUD - frame.cloud) / CLEAR_MAX_CLOUD) * 100));
    ticks.append(el("i", {
      class: "tick" + (frame.source === "sentinel" ? " sentinel" : "") + (frame.failed ? " failed" : ""),
      style: "left:" + scale(frame.date) + "%;height:" + height + "%",
      "data-i": String(index)
    }));
  });
  ticks.append(el("span", { class: "cursor" }));
  const years = el("div", { class: "years", "aria-hidden": "true" });
  const step = lastYear - firstYear > 20 ? 5 : 2;
  for (let year = Math.ceil(firstYear / step) * step; year <= lastYear; year += step) {
    years.append(el("span", { style: "left:" + scale(year + "-01-01") + "%" }, [String(year)]));
  }
  const scrub = el("input", {
    type: "range",
    class: "scrub",
    min: "0",
    max: String(history.length - 1),
    step: "1",
    value: String(state.dayIndex),
    "aria-label": "Foto del archivo"
  });
  scrub.addEventListener("input", function () {
    jumpTo(Number(scrub.value));
  });
  host.append(ticks, years, scrub);

  // Con el ratón o el dedo se elige por fecha (posición real en la línea), no por número de foto.
  function fractionAt(event) {
    const rect = ticks.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  }
  let dragging = false;
  host.onpointerdown = function (event) {
    dragging = true;
    host.setPointerCapture(event.pointerId);
    event.preventDefault();
    const cursor = host.querySelector(".cursor");
    cursor.style.left = fractionAt(event) * 100 + "%";
  };
  host.onpointermove = function (event) {
    if (!dragging) return;
    host.querySelector(".cursor").style.left = fractionAt(event) * 100 + "%";
  };
  host.onpointerup = function (event) {
    if (!dragging) return;
    dragging = false;
    jumpTo(nearestIndex(history, fractionAt(event)));
  };

  const first = history[0];
  const last = history[history.length - 1];
  legend.textContent = history.length + " fotos entre el "
    + formatLong(first.date) + " y el " + formatLong(last.date)
    + ". Sentinel-2 ocupa el día cuando hay foto de 10 m; Landsat, los demás. Landsat 7 desde junio de 2003 no entra: una falla del satélite deja franjas vacías en sus fotos, por eso de 2003 a 2013 hay pocas imágenes. Todas usan el mismo encuadre.";
  syncFilm();
}

function renderStations() {
  const host = document.getElementById("stations");
  host.replaceChildren();
  const territory = currentTerritory();
  stations.forEach(function (station) {
    const fit = station.fits[territory.id];
    if (fit.state === "no") return;
    const button = el("button", {
      type: "button",
      "aria-pressed": station.id === state.stationId ? "true" : "false"
    }, [station.title]);
    button.addEventListener("click", function () {
      stopPlay();
      state.stationId = station.id;
      state.note = "";
      renderStations();
      renderScene();
      renderReading();
      renderActions();
    });
    host.append(button);
  });
}

function renderWarning() {
  const node = document.getElementById("warning");
  node.textContent = state.pack && state.pack.warnings ? state.pack.warnings : "";
}

function holdReading() {
  const host = document.getElementById("reading");
  const territory = currentTerritory();
  const station = currentStation();
  host.replaceChildren(
    el("p", { class: "date" }, ["Reproduciendo"]),
    el("h2", null, [station.title]),
    el("p", { class: "phrase" }, [territory.name + ". A la izquierda la foto anterior y a la derecha la que sigue."])
  );
}

function paintDay() {
  renderScene();
  if (!state.playing) renderReading();
  renderActions();
  syncFilm();
}

function renderAll() {
  renderSwitch();
  renderActions();
  renderScene();
  renderReading();
  renderFilm();
  renderStations();
  renderWarning();
  const lead = document.getElementById("lead");
  lead.textContent = currentTerritory().lead;
}

function moveDay(step) {
  if (!state.pack || state.pack.error || !state.pack.history) return;
  stopPlay();
  state.note = "";
  const next = state.dayIndex + step;
  if (next < 0 || next >= state.pack.history.length) return;
  reveal(next);
}

function goToEnd(index) {
  if (!state.pack || state.pack.error || !state.pack.history) return;
  stopPlay();
  state.note = "";
  reveal(index);
}

function lastClear() {
  if (!state.pack || state.pack.error || !state.pack.history.length) return;
  stopPlay();
  state.note = "";
  revealLatest(state.token);
}

let revealToken = 0;

function ensurePreview(frame, territory) {
  if (frame.failed) return Promise.resolve(false);
  if (frame.preview && !state.broken[frame.preview]) return Promise.resolve(true);
  if (frame.pending) return frame.pending;
  frame.pending = fitWindow(frame.itemId, territory.lon, territory.lat, frame.source || "sentinel", territory.window).then(function (windowBox) {
    frame.pending = null;
    if (!windowBox) {
      frame.failed = true;
      return false;
    }
    frame.preview = previewUrl(frame.itemId, windowBox, frame.source || "sentinel");
    return true;
  });
  return frame.pending;
}

function warmNext(index) {
  const history = state.pack && state.pack.history;
  if (!history) return;
  let next = index + 1;
  while (next < history.length && history[next].failed) next += 1;
  const frame = history[next];
  if (!frame) return;
  ensurePreview(frame, currentTerritory()).then(function (ok) {
    if (!ok || !frame.preview) return;
    const image = new Image();
    image.src = frame.preview;
  });
}

async function reveal(index, pairWithShown) {
  const pack = state.pack;
  if (!pack || pack.error) return false;
  const token = ++revealToken;
  const frame = pack.history[index];
  if (frame.failed) return false;
  if (!frame.preview || state.broken[frame.preview]) {
    const ok = await ensurePreview(frame, currentTerritory());
    if (token !== revealToken || pack !== state.pack) return false;
    if (!ok) return false;
  }
  if (state.broken[frame.preview]) return false;
  const shown = state.dayIndex;
  state.note = "";
  state.dayIndex = index;
  if (state.playing && pairWithShown !== false && shown >= 0 && shown !== index) {
    const previous = pack.history[shown];
    if (previous && previous.preview && !state.broken[previous.preview]) state.compareIndex = shown;
  } else if (!state.playing || pairWithShown === false) {
    state.compareIndex = null;
  }
  paintDay();
  if (state.playing) warmNext(index);
  return true;
}

function play() {
  if (!state.pack || state.pack.error || !state.pack.history.length) return;
  if (reduceMotion) {
    moveDay(1);
    return;
  }
  if (state.playing) {
    stopPlay();
    renderScene();
    renderReading();
    renderActions();
    return;
  }
  // "Al final" = no queda ninguna foto utilizable después de la actual (las descartadas no cuentan).
  const history = state.pack.history;
  let ahead = state.dayIndex + 1;
  while (ahead < history.length && history[ahead].failed) ahead += 1;
  const atEnd = ahead >= history.length;
  state.playAt = atEnd ? -1 : state.dayIndex;
  state.linked = !atEnd;
  state.playing = true;
  state.note = "";
  state.compareIndex = null;
  holdReading();
  renderActions();
  advancePlay();
}

async function advancePlay() {
  if (!state.playing || !state.pack || state.pack.error) return;
  const history = state.pack.history;
  let next = state.playAt + 1;
  while (next < history.length && history[next].failed) next += 1;
  if (next >= history.length) {
    stopPlay();
    paintDay();
    return;
  }
  state.playAt = next;
  const ok = await reveal(next, state.linked);
  if (!state.playing) return;
  if (!ok) return advancePlay();
  state.linked = true;
  state.timer = setTimeout(advancePlay, 1600);
}

async function loadTerritory() {
  const territory = currentTerritory();
  const token = ++state.token;
  stopPlay();
  state.pack = null;
  state.dayIndex = 0;
  renderAll();
  const end = filmDays(1)[0];
  const [historyResult, weatherResult, wavesResult] = await Promise.allSettled([
    loadImageHistory(territory, end),
    loadArchive(territory, "1984-01-01", end),
    territory.marine ? loadWaves(territory) : Promise.resolve(null)
  ]);
  if (token !== state.token) return;
  if (historyResult.status !== "fulfilled" || !historyResult.value.history.length) {
    state.pack = { error: "historial" };
    renderAll();
    return;
  }
  const warnings = [];
  if (historyResult.value.truncated) warnings.push("El archivo trae más pasadas de las que cupieron en esta lectura.");
  if (historyResult.value.partial) warnings.push(historyResult.value.partial);
  if (weatherResult.status !== "fulfilled") warnings.push("La lluvia de esos días no respondió.");
  if (territory.marine && wavesResult.status !== "fulfilled") warnings.push("La serie de ola no respondió.");
  state.pack = {
    history: historyResult.value.history,
    weather: weatherResult.status === "fulfilled" ? weatherResult.value : {},
    waves: wavesResult.status === "fulfilled" ? wavesResult.value : null,
    warnings: warnings.join(" ")
  };
  state.dayIndex = state.pack.history.length - 1;
  renderAll();
  revealLatest(token);
}

// Abre en la foto más reciente que cubre el encuadre completo; si la última no lo cubre, retrocede.
async function revealLatest(token) {
  const history = state.pack.history;
  for (let index = history.length - 1, tries = 0; index >= 0 && tries < 25; index -= 1, tries += 1) {
    if (token !== state.token || state.playing) return;
    if (await reveal(index)) return;
  }
  if (token === state.token) {
    renderScene();
    syncFilm();
  }
}

document.getElementById("play").addEventListener("click", play);
document.getElementById("last-clear").addEventListener("click", lastClear);
document.addEventListener("keydown", function (event) {
  if (event.target.closest("input, textarea")) return;
  if (event.key === "ArrowRight") {
    event.preventDefault();
    moveDay(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    moveDay(-1);
  } else if (event.key === "Home") {
    event.preventDefault();
    goToEnd(0);
  } else if (event.key === "End") {
    event.preventDefault();
    goToEnd(state.pack && state.pack.history ? state.pack.history.length - 1 : 0);
  } else if (event.key === " " && event.target === document.body) {
    event.preventDefault();
    if (reduceMotion) moveDay(1);
    else play();
  }
});

renderAll();
loadTerritory();
