(function () {
  "use strict";
  var CFG = window.CONFIG || {};
  var STATUS = {
    A: { name: "Reporte oficial citado", desc: "Hay una cifra o un reporte de una entidad oficial, citado por prensa" },
    B: { name: "Daños reportados por prensa", desc: "Prensa o autoridades locales reportan daños, sin cifra oficial" },
    C: { name: "Lluvia o pronóstico, sin daños puntuales", desc: "Hay lluvia medida o pronosticada, sin daños puntuales publicados" },
    D: { name: "Sin reportes en las fuentes", desc: "No encontré información. No significa que esté bien" }
  };
  var KIND = {
    of: ["Oficial, citado", "kind of"],
    pr: ["Prensa", "kind"],
    es: ["Especialista", "kind"],
    au: ["Local, no oficial", "kind"],
    ci: ["Ciudadano, sin verificar", "kind"]
  };
  var LVL = { red: "Rojo", orange: "Naranja", none: "Sin dato", ok: "Sin alerta" };

  var D, MAP, markers = {}, selectedId = null;
  var activeStatus = { A: true, B: true, C: true, D: true };
  var activeRegion = "all";
  var NS = "http://www.w3.org/2000/svg";
  var lastCard = { text: "", title: "" };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function osm(q) { return "https://www.openstreetmap.org/search?query=" + encodeURIComponent(q); }
  function srcLinks(ids) {
    return String(ids).split(",").map(function (id) {
      var s = D.sources[id.trim()];
      return s ? '<a href="' + esc(s.u) + '">' + esc(s.n) + "</a>" : "";
    }).filter(Boolean).join(", ");
  }
  function srcNames(ids) {
    return String(ids).split(",").map(function (id) { var s = D.sources[id.trim()]; return s ? s.n : ""; }).filter(Boolean).join(", ");
  }

  /* Formas por estado: círculo lleno, rombo, círculo hueco grueso, círculo punteado */
  function shapeSvg(st, size) {
    var col = "var(--" + st.toLowerCase() + ")";
    var inner = "";
    if (st === "A") inner = '<circle r="11" fill="' + col + '" stroke="var(--surface)" stroke-width="2"/>';
    else if (st === "B") inner = '<path d="M0,-13 L13,0 L0,13 L-13,0 Z" fill="' + col + '" stroke="var(--surface)" stroke-width="2"/>';
    else if (st === "C") inner = '<circle r="10" fill="var(--surface)" stroke="' + col + '" stroke-width="4"/>';
    else inner = '<circle r="9" fill="var(--surface)" stroke="' + col + '" stroke-width="2.5" stroke-dasharray="4 3"/>';
    return '<svg width="' + size + '" height="' + size + '" viewBox="-17 -17 34 34" aria-hidden="true"><circle class="halo" r="16" fill="none" stroke="var(--ink)" stroke-width="3"/>' + inner + "</svg>";
  }

  function load() {
    return fetch(CFG.DATA_URL || "data.json").then(function (r) {
      if (!r.ok) throw new Error("No se pudo leer data.json");
      return r.json();
    });
  }

  function renderStatic() {
    $("updated").textContent = "Última revisión: " + D.meta.updatedLabel + ". " + D.meta.note;

    $("alerts").innerHTML = D.alerts.map(function (a) {
      return '<div class="card stripe ' + (a.level === "red" ? "" : a.level) + '"><div class="kicker">' + esc(a.title) + "</div><p>" + esc(a.body) + '</p><p class="src">' + srcLinks(a.src.join(",")) + "</p></div>";
    }).join("");

    $("srcs").innerHTML = Object.keys(D.sources).map(function (k) {
      var s = D.sources[k];
      return '<tr><td><a href="' + esc(s.u) + '">' + esc(s.n) + "</a></td><td>" + esc(s.t) + "</td></tr>";
    }).join("");

    /* ríos */
    var rv = '<thead><tr><th>Río y estación</th><th>m³/s</th><th>Nivel</th><th>Cuándo</th></tr></thead><tbody>';
    D.rivers.forEach(function (r) {
      rv += "<tr><td>" + esc(r.r) + ": " + esc(r.st) + '</td><td class="num">' + (r.v == null ? "sin dato" : r.v.toLocaleString("es-PE", { minimumFractionDigits: 2 })) +
        '</td><td><span class="lvl ' + r.lvl + '">' + LVL[r.lvl] + "</span></td><td>" + esc(r.w) + (r.s ? '<div class="src">' + srcLinks(r.s) + "</div>" : "") + "</td></tr>";
    });
    $("rivers").innerHTML = rv + "</tbody>";

    /* lluvia */
    $("rain").innerHTML = D.rainTable.map(function (d) {
      return '<div class="rrow"><span>' + esc(d.l) + '</span><span class="rbar" aria-hidden="true"><i style="width:' + Math.min(100, d.mm / 150 * 100).toFixed(1) + '%"></i></span><span class="rnum">' + d.mm + " mm</span></div>";
    }).join("");

    /* otras zonas */
    $("others").innerHTML = D.otherRegions.map(function (o) {
      return '<div class="card"><h3>' + esc(o.name) + "</h3><p>" + esc(o.text) + '</p><p class="src">' + srcLinks(o.s) + "</p></div>";
    }).join("");

    /* reportes revisados */
    $("reportes").innerHTML = D.reportes.length
      ? "<ul class='plain'>" + D.reportes.map(function (r) { return "<li>" + esc(r.text) + "</li>"; }).join("") + "</ul>"
      : '<p class="src">Todavía no hay reportes ciudadanos publicados. Solo se publican después de revisarlos.</p>';
  }

  /* ---------- línea de tiempo ---------- */
  var tlKind = "all";
  function renderTimeline() {
    var f = $("tl-filter");
    f.innerHTML = "";
    [["all", "Todo"], ["of", "Solo oficial citado"]].concat(D.regions.filter(function (r) { return r.id !== "all"; }).map(function (r) { return [r.id, r.name]; })).forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip" + (tlKind === o[0] ? " on" : ""); b.textContent = o[1];
      b.addEventListener("click", function () { tlKind = o[0]; renderTimeline(); });
      f.appendChild(b);
    });
    var h = "";
    D.timeline.forEach(function (day) {
      var evs = day.e.filter(function (e) { return tlKind === "all" || (tlKind === "of" ? e.k === "of" : e.reg === tlKind); });
      if (!evs.length) return;
      h += '<h3 class="day">' + esc(day.d) + "</h3>";
      evs.forEach(function (e) {
        h += '<div class="ev"><time>' + esc(e.h) + '</time><div><span class="' + KIND[e.k][1] + '">' + KIND[e.k][0] + "</span>" + esc(e.t) +
          '<div class="reg">' + esc(e.reg) + " · " + srcLinks(e.s) + "</div></div></div>";
      });
    });
    $("timeline").innerHTML = h || "<p>Sin eventos con ese filtro.</p>";
  }

  /* ---------- mapa ---------- */
  function placeById(id) { return D.places.filter(function (p) { return p.id === id; })[0]; }

  function initMap() {
    MAP = L.map("map", { zoomControl: true, scrollWheelZoom: true }).setView([-5.0, -80.4], 8);
    L.tileLayer(CFG.TILE_URL, { maxZoom: 17, attribution: CFG.TILE_ATTRIB }).addTo(MAP);
    var el = MAP.getContainer();
    function zoomCls() { el.classList.toggle("zoom-low", MAP.getZoom() < 8); }
    MAP.on("zoomend", zoomCls); zoomCls();

    D.places.forEach(function (p) {
      var icon = L.divIcon({ className: "mk", html: shapeSvg(p.status, 34), iconSize: [34, 34], iconAnchor: [17, 17] });
      var m = L.marker([p.lat, p.lon], { icon: icon, title: p.short + ": " + STATUS[p.status].name, keyboard: true, riseOnHover: true }).addTo(MAP);
      m.bindTooltip(p.short, { permanent: true, direction: p.lab === "l" ? "left" : "right", offset: [p.lab === "l" ? -12 : 12, 0], className: "ml" });
      m.on("click", function () { select(p.id, false); });
      markers[p.id] = m;
    });
    D.reportes.forEach(function (r) {
      if (r.lat == null || r.lon == null) return;
      var icon = L.divIcon({ className: "mk", html: shapeSvg("D", 26), iconSize: [26, 26], iconAnchor: [13, 13] });
      L.marker([r.lat, r.lon], { icon: icon, title: "Reporte ciudadano revisado" }).addTo(MAP).bindPopup(esc(r.text));
    });
  }

  function applyFilters() {
    D.places.forEach(function (p) {
      var show = activeStatus[p.status] && (activeRegion === "all" || p.region === activeRegion);
      var m = markers[p.id];
      if (show && !MAP.hasLayer(m)) m.addTo(MAP);
      if (!show && MAP.hasLayer(m)) MAP.removeLayer(m);
    });
  }

  function renderChips() {
    var c = $("chips"); c.innerHTML = "";
    Object.keys(STATUS).forEach(function (k) {
      var b = document.createElement("button");
      b.className = "chip"; b.type = "button"; b.setAttribute("aria-pressed", "true"); b.title = STATUS[k].desc;
      b.innerHTML = shapeSvg(k, 24) + "<span>" + esc(STATUS[k].name) + "</span>";
      b.addEventListener("click", function () {
        activeStatus[k] = !activeStatus[k];
        b.setAttribute("aria-pressed", String(activeStatus[k]));
        applyFilters();
      });
      c.appendChild(b);
    });
    var r = $("regions"); r.innerHTML = "";
    D.regions.forEach(function (rg) {
      var b = document.createElement("button");
      b.className = "chip" + (rg.id === "all" ? " on" : ""); b.type = "button"; b.textContent = rg.name;
      b.addEventListener("click", function () {
        activeRegion = rg.id;
        Array.prototype.forEach.call(r.children, function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        MAP.flyTo([rg.lat, rg.lon], rg.z, { duration: 0.8 });
        applyFilters();
      });
      r.appendChild(b);
    });
  }

  /* ---------- búsqueda ---------- */
  var SEARCH = [];
  function renderSearch() {
    var dl = $("places-list"), html = "";
    D.places.forEach(function (p) {
      SEARCH.push({ label: p.name, id: p.id });
      html += '<option value="' + esc(p.name) + '"></option>';
      (p.urbs || []).forEach(function (u) {
        var lab = u + " (" + p.short + ")";
        SEARCH.push({ label: lab, id: p.id, urb: u });
        html += '<option value="' + esc(lab) + '"></option>';
      });
    });
    dl.innerHTML = html;
    $("q").addEventListener("change", function () {
      var v = this.value.trim().toLowerCase();
      if (!v) return;
      var hit = SEARCH.filter(function (s) { return s.label.toLowerCase() === v; })[0] ||
        SEARCH.filter(function (s) { return s.label.toLowerCase().indexOf(v) !== -1; })[0];
      if (!hit) { this.setCustomValidity("No encontré ese lugar. Prueba con el distrito."); this.reportValidity(); this.setCustomValidity(""); return; }
      select(hit.id, true, hit.urb);
    });
  }

  /* ---------- panel ---------- */
  function shorten(t, n) {
    if (t.length <= n) return t;
    var cut = t.slice(0, n), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
    return (i > n * 0.5 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, "") + "…");
  }

  function select(id, fly, urb) {
    selectedId = id;
    Object.keys(markers).forEach(function (k) {
      var ic = markers[k]._icon;
      if (ic) ic.classList.toggle("sel", k === id);
    });
    var p = placeById(id);
    if (fly) MAP.flyTo([p.lat, p.lon], Math.max(MAP.getZoom(), 11), { duration: 0.8 });
    var h = "<h2>" + esc(p.name) + "</h2>";
    h += '<span class="pill ' + p.status + '">' + esc(STATUS[p.status].name) + "</span>";
    h += '<p class="sum">' + esc(p.summary) + "</p>";
    if (p.approx) h += '<p class="src">Ubicación aproximada del distrito en el mapa.</p>';
    var order = { of: 0, pr: 1, au: 2, es: 3, ci: 4 };
    var reps = p.reps || p.reports;
    reps = reps.slice().sort(function (a, b) { return order[a.k] - order[b.k]; });
    if (reps.length) {
      h += '<ul class="rep">';
      reps.forEach(function (r, i) {
        h += '<li' + (i >= 5 ? ' class="extra" hidden' : "") + '><span class="' + KIND[r.k][1] + '">' + KIND[r.k][0] + "</span>" + esc(r.t) +
          '<div class="src">' + esc(r.when || "") + (r.when ? " · " : "") + srcLinks(r.s) + "</div></li>";
      });
      h += "</ul>";
      if (reps.length > 5) h += '<button class="btn ghost more" type="button" id="more">Mostrar los ' + (reps.length - 5) + " reportes restantes</button>";
    }
    if (p.rain && p.rain.length) {
      h += '<h3 style="margin-top:14px">Lluvia medida</h3><ul class="plain">';
      p.rain.forEach(function (r) { h += "<li>" + esc(r.l) + ": <strong>" + r.mm + " mm</strong> (" + esc(r.w) + ") · " + srcLinks(r.s) + "</li>"; });
      h += "</ul>";
    }
    h += '<div class="gap">' + esc(p.gap) + "</div>";
    h += '<p style="margin:12px 0 0"><a href="' + esc(osm(p.osmq)) + '">Abrir ' + esc(p.short) + " en OpenStreetMap</a></p>";
    if (p.urbs) {
      h += '<p class="src" style="margin:12px 0 0">Zonas citadas (abren su ubicación aproximada):</p><div class="urbs">';
      p.urbs.forEach(function (u) { h += '<a data-u="' + esc(u) + '" href="' + esc(osm(u + ", " + p.osmq)) + '">' + esc(u) + "</a>"; });
      h += "</div>";
    }
    h += '<div class="sharebtns" style="margin-top:14px"><button class="btn" type="button" id="p-card">Imagen para compartir</button></div>';
    var panel = $("panel");
    panel.innerHTML = h;
    var more = $("more");
    if (more) more.addEventListener("click", function () {
      Array.prototype.forEach.call(panel.querySelectorAll(".extra"), function (x) { x.hidden = false; });
      more.remove();
    });
    $("p-card").addEventListener("click", function () { cardForPlace(p); location.hash = "compartir"; });
    if (urb) {
      var a = panel.querySelector('a[data-u="' + urb.replace(/"/g, "") + '"]');
      if (a) { a.classList.add("flash"); a.focus(); }
    }
  }

  /* ---------- imagen para compartir ---------- */
  function wrap(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function drawCard(spec) {
    var c = $("card"), ctx = c.getContext("2d");
    var W = c.width, H = c.height, PAD = 80;
    ctx.fillStyle = "#F1EFE8"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#1a1a1a";
    ctx.textBaseline = "top";
    ctx.font = "500 28px Outfit, Arial, sans-serif";
    ctx.fillText("MAPA DE LA LLUVIA · NORTE DEL PERÚ", PAD, PAD);
    ctx.fillRect(PAD, PAD + 44, 120, 6);
    var y = PAD + 90;
    ctx.font = "700 68px Outfit, Arial, sans-serif";
    wrap(ctx, spec.title, W - 2 * PAD).slice(0, 3).forEach(function (l) { ctx.fillText(l, PAD, y); y += 78; });
    ctx.fillStyle = "#5F5E5A";
    ctx.font = "500 34px Outfit, Arial, sans-serif";
    wrap(ctx, spec.sub, W - 2 * PAD).slice(0, 2).forEach(function (l) { ctx.fillText(l, PAD, y + 8); y += 44; });
    y += 36;
    ctx.fillStyle = "#1a1a1a";
    var limit = H - 270;
    spec.items.forEach(function (it) {
      ctx.font = "500 38px Outfit, Arial, sans-serif";
      var lines = wrap(ctx, it, W - 2 * PAD - 40);
      var need = lines.length * 50 + 24;
      if (y + need > limit) return;
      ctx.fillRect(PAD, y + 14, 14, 14);
      lines.forEach(function (l) { ctx.fillText(l, PAD + 40, y); y += 50; });
      y += 24;
    });
    ctx.fillStyle = "#1a1a1a"; ctx.fillRect(0, H - 220, W, 220);
    ctx.fillStyle = "#F1EFE8";
    ctx.font = "700 30px Outfit, Arial, sans-serif";
    ctx.fillText("No es un aviso oficial. Un lugar sin reportes no es un lugar seguro.", PAD, H - 195);
    ctx.font = "500 28px Outfit, Arial, sans-serif";
    ctx.fillStyle = "#cfcdc4";
    wrap(ctx, "Fuentes: " + spec.sources, W - 2 * PAD).slice(0, 2).forEach(function (l, i) { ctx.fillText(l, PAD, H - 140 + i * 36); });
    ctx.fillText("Revisión: " + D.meta.updatedLabel + " · " + location.host + location.pathname.replace(/index\.html$/, ""), PAD, H - 58);
    $("b-dl").disabled = false;
  }

  function setShare(title, text) {
    lastCard = { title: title, text: text };
    $("b-wa").href = "https://wa.me/?text=" + encodeURIComponent(text);
  }

  function ready(fn) {
    var p = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load("700 40px Outfit"), document.fonts.load("500 30px Outfit")]) : Promise.resolve();
    p.then(fn, fn);
  }

  function cardForOverview() {
    var items = D.meta.headline.slice();
    var counts = { A: 0, B: 0, C: 0, D: 0 };
    D.places.forEach(function (p) { counts[p.status]++; });
    items.push("En el mapa: " + counts.A + " zonas con reporte oficial citado, " + counts.B + " con daños en prensa, " + counts.C + " con lluvia sin daños puntuales y " + counts.D + " sin información.");
    var src = "SENAMHI, INDECI, COER vía La República, RPP, Infobae y El Comercio";
    ready(function () { drawCard({ title: "Lluvias en el norte: qué se sabe hoy", sub: "28 de noviembre de 2026", items: items, sources: src }); });
    setShare("Resumen", "Lluvias en el norte del Perú: qué se sabe (28 nov 2026)\n\n" + items.map(function (i) { return "• " + i; }).join("\n") +
      "\n\nNo es un aviso oficial. Mapa con fuentes por lugar: " + location.href.split("#")[0]);
    $("share-msg").textContent = "Imagen generada. Si no se descarga, mantén presionada la vista previa para guardarla.";
  }

  function cardForPlace(p) {
    var order = { of: 0, pr: 1, au: 2, es: 3, ci: 4 };
    var reps = p.reports.slice().sort(function (a, b) { return order[a.k] - order[b.k]; }).slice(0, 3);
    var items = reps.map(function (r) { return shorten(r.t, 150); });
    if (!items.length) items = [p.summary];
    items.push(p.gap);
    var ids = {}; reps.forEach(function (r) { String(r.s).split(",").forEach(function (x) { ids[x.trim()] = 1; }); });
    var src = Object.keys(ids).map(function (k) { return D.sources[k] ? D.sources[k].n : ""; }).filter(Boolean).join(", ") || "Sin fuentes específicas";
    ready(function () { drawCard({ title: p.name + ": qué se sabe", sub: STATUS[p.status].name + " · 28 de noviembre de 2026", items: items, sources: src }); });
    setShare(p.name, p.name + ": qué se sabe (28 nov 2026)\nNivel de evidencia: " + STATUS[p.status].name + "\n\n" + items.map(function (i) { return "• " + i; }).join("\n") +
      "\n\nFuentes: " + src + "\nNo es un aviso oficial. " + location.href.split("#")[0]);
    $("share-msg").textContent = "Imagen de " + p.short + " generada.";
  }

  function initShare() {
    $("b-card").addEventListener("click", cardForOverview);
    $("b-dl").addEventListener("click", function () {
      var c = $("card");
      c.toBlob(function (blob) {
        if (!blob) { $("share-msg").textContent = "No pude crear el archivo. Mantén presionada la vista previa para guardarla."; return; }
        try {
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = "lluvias-norte-peru.png";
          document.body.appendChild(a); a.click(); a.remove();
        } catch (e) { $("share-msg").textContent = "Tu navegador bloqueó la descarga. Mantén presionada la vista previa para guardarla."; }
      }, "image/png");
    });
    $("b-copy").addEventListener("click", function () {
      var t = lastCard.text || "";
      if (!t) { $("share-msg").textContent = "Primero genera la imagen o el resumen."; return; }
      try {
        navigator.clipboard.writeText(t).then(function () { $("share-msg").textContent = "Texto copiado."; }, function () { $("share-msg").textContent = "No pude copiar. Selecciona el texto manualmente."; });
      } catch (e) { $("share-msg").textContent = "No pude copiar en este navegador."; }
    });
    cardForOverview();
  }

  /* ---------- reportes ciudadanos ---------- */
  function reportText() {
    function v(id) { return $(id).value.trim(); }
    return "REPORTE CIUDADANO (sin verificar)\n" +
      "Lugar: " + v("f-lugar") + "\nDistrito: " + v("f-dist") + "\nQué veo: " + v("f-tipo") + "\nAltura del agua: " + v("f-nivel") +
      "\nHora aproximada: " + v("f-hora") + "\nDetalle: " + v("f-det") + "\nEnlace: " + v("f-link");
  }
  function initForm() {
    var action = (CFG.FORM_ACTION || "").trim();
    var map = CFG.FORM_FIELDS || {};
    var ids = { lugar: "f-lugar", distrito: "f-dist", tipo: "f-tipo", nivel: "f-nivel", hora: "f-hora", detalle: "f-det", enlace: "f-link" };
    var msg = $("f-msg"), sent = false;
    function valid() {
      if (!$("f-lugar").value.trim() || !$("f-dist").value.trim()) { msg.textContent = "Completa el lugar y el distrito para que se pueda revisar."; return false; }
      return true;
    }
    $("f-copy").addEventListener("click", function () {
      if (!valid()) return;
      try { navigator.clipboard.writeText(reportText()).then(function () { msg.textContent = "Mensaje copiado."; }, function () { msg.textContent = "No pude copiar."; }); }
      catch (e) { msg.textContent = "No pude copiar en este navegador."; }
    });
    $("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!valid()) return;
      if ($("f-web").value) { msg.textContent = "Gracias."; return; }
      if (!action) { msg.textContent = "El envío todavía no está activado en este sitio. Puedes copiar el mensaje."; return; }
      if (sent) { msg.textContent = "Ya enviaste este reporte. Recarga la página si quieres enviar otro."; return; }
      $("f-send").disabled = true;
      msg.textContent = "Enviando...";
      var fr = document.getElementById("f-frame");
      if (!fr) { fr = document.createElement("iframe"); fr.id = "f-frame"; fr.name = "f-frame"; fr.style.display = "none"; fr.title = "envio"; document.body.appendChild(fr); }
      var hf = document.createElement("form");
      hf.method = "POST"; hf.action = action; hf.target = "f-frame"; hf.acceptCharset = "UTF-8"; hf.style.display = "none";
      function add(n, v) { var i = document.createElement("input"); i.type = "hidden"; i.name = n; i.value = v; hf.appendChild(i); }
      Object.keys(ids).forEach(function (k) { if (map[k]) add(map[k], $(ids[k]).value.trim()); });
      add("fvv", "1"); add("pageHistory", "0"); add("submit", "Submit");
      document.body.appendChild(hf);
      var done = false;
      fr.onload = function () { if (done) return; done = true; sent = true; msg.textContent = "Enviado. Queda como sin verificar y no aparece en el mapa hasta que se revise."; };
      hf.submit();
      setTimeout(function () { if (!done) { done = true; sent = true; msg.textContent = "Enviado. Queda como sin verificar y no aparece en el mapa hasta que se revise."; } hf.remove(); }, 4000);
    });
  }

  load().then(function (d) {
    D = d;
    renderStatic();
    renderTimeline();
    initMap();
    renderChips();
    renderSearch();
    select("piura", false);
    initShare();
    initForm();
  }).catch(function (e) {
    document.querySelector(".wrap").insertAdjacentHTML("afterbegin", '<div class="notice">No pude cargar los datos (' + esc(e.message) + "). Si abriste el archivo directo desde tu computadora, usa un servidor local o la dirección publicada.</div>");
  });
})();
