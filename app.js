(function () {
  "use strict";

  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

  const QUIET = 4;
  const DEFAULT_SIZE = 666;
  const HIGHRES_SIZE = 4000;
  const CENTER_MODULES = 7;
  const MAX_BULK = 50;

  const DOT_CURVE = [
    [0, 0.157], [10, 0.165], [30, 0.179], [50, 0.24],
    [60, 0.298], [70, 0.358], [80, 0.475], [90, 0.649], [95, 0.824], [100, 1]
  ];

  const state = {
    type: "url",
    style: "dots",
    scannability: 50,
    scale: 1,
    photo: null,
    presetIndex: 0
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const els = {
    tabs: $$(".tab"),
    groups: $$(".field-group"),
    presets: $("#presets"),
    styles: $$(".style-card"),
    preview: $("#preview"),
    meta: $("#preview-meta"),
    status: $("#status"),
    scannability: $("#scannability"),
    scannabilityValue: $("#scannability-value"),
    scale: $("#scale"),
    scaleValue: $("#scale-value"),
    upload: $("#upload"),
    dlPng: $("#dl-png"),
    dlHighres: $("#dl-highres"),
    dlSvg: $("#dl-svg"),
    singleDownloads: $("#single-downloads"),
    bulkResults: $("#bulk-results"),
    bulkCount: $("#bulk-count"),
    urlError: $("#url-error")
  };

  /* ---------- picture presets ---------- */

  const PRESETS = [
    { name: "Mountain Lake", src: "assets/pictures/mountain-lake.jpg" },
    { name: "Berry Bowl", src: "assets/pictures/berry-bowl.jpg" },
    { name: "Autumn Tree", src: "assets/pictures/autumn-tree.jpg" },
    { name: "Desert Night", src: "assets/pictures/desert-night.jpg" },
    { name: "Flatiron", src: "assets/pictures/flatiron.jpg" },
    { name: "Coffee", src: "assets/pictures/coffee.jpg" },
    { name: "Surfer", src: "assets/pictures/surfer.jpg" },
    { name: "Forest Path", src: "assets/pictures/forest-path.jpg" }
  ];

  const presetSources = PRESETS.map((preset) => {
    const img = new Image();
    img.decoding = "async";
    img.src = preset.src;
    img.addEventListener("load", () => {
      if (currentPhoto() === img) scheduleRender();
    });
    return img;
  });

  function buildPresetButtons() {
    presetSources.forEach((src, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset" + (i === state.presetIndex ? " is-active" : "");
      btn.title = PRESETS[i].name;
      btn.setAttribute("aria-label", "Use " + PRESETS[i].name + " picture");
      const img = document.createElement("img");
      img.src = PRESETS[i].src;
      img.alt = "";
      img.draggable = false;
      btn.appendChild(img);
      btn.addEventListener("click", () => {
        state.photo = null;
        state.presetIndex = i;
        presetSources.forEach((_, j) => {
          els.presets.children[j].classList.toggle("is-active", j === i);
        });
        scheduleRender();
      });
      els.presets.appendChild(btn);
    });
  }

  function currentPhoto() {
    return state.photo || presetSources[state.presetIndex] || null;
  }

  /* ---------- payload builders ---------- */

  const escWifi = (v) => String(v).replace(/([\\;,:"])/g, "\\$1");
  const escVcard = (v) => String(v).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([;,])/g, "\\$1");

  function payloadFor(type) {
    const v = (id) => document.getElementById(id)?.value.trim() || "";
    switch (type) {
      case "url": return v("url");
      case "text": return v("text");
      case "email": {
        const to = v("email-to");
        if (!to) return "";
        const q = [];
        if (v("email-subject")) q.push("subject=" + encodeURIComponent(v("email-subject")));
        if (v("email-message")) q.push("body=" + encodeURIComponent(v("email-message")));
        return "mailto:" + to + (q.length ? "?" + q.join("&") : "");
      }
      case "phone": return v("phone") ? "tel:" + v("phone") : "";
      case "sms": {
        const phone = v("sms-phone");
        return phone ? "SMSTO:" + phone + ":" + v("sms-message") : "";
      }
      case "wifi": {
        const ssid = v("wifi-ssid");
        if (!ssid) return "";
        const enc = v("wifi-encryption") || "WPA";
        const pass = v("wifi-password");
        let out = "WIFI:T:" + enc + ";S:" + escWifi(ssid) + ";";
        if (enc !== "nopass" || pass) out += "P:" + escWifi(pass) + ";";
        if (document.getElementById("wifi-hidden").checked) out += "H:true;";
        return out + ";";
      }
      case "vcard": {
        const first = v("vc-first"), last = v("vc-last");
        if (!first && !last) return "";
        const lines = ["BEGIN:VCARD", "VERSION:3.0",
          "N:" + escVcard(last) + ";" + escVcard(first) + ";;;",
          "FN:" + escVcard((first + " " + last).trim())];
        const add = (key, val) => { if (val) lines.push(key + ":" + escVcard(val)); };
        add("ORG", v("vc-org")); add("TITLE", v("vc-title"));
        add("TEL", v("vc-phone")); add("EMAIL", v("vc-email"));
        const adr = ["", "", v("vc-street"), v("vc-city"), v("vc-state"), v("vc-postal"), v("vc-country")];
        if (adr.slice(2).some(Boolean)) lines.push("ADR:" + adr.map(escVcard).join(";"));
        add("URL", v("vc-website"));
        lines.push("END:VCARD");
        return lines.join("\n");
      }
      case "bulk": return v("bulk");
      default: return "";
    }
  }

  function validate(payload) {
    if (!payload) return "Enter the content for your QR code.";
    if (state.type === "url") {
      try {
        const u = new URL(payload);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
      } catch {
        return "Please enter a valid URL (including https://).";
      }
    }
    if (state.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.replace(/^mailto:/, "").split("?")[0])) {
      return "Please enter a valid email address.";
    }
    if (state.type === "phone" && payload.replace(/^tel:/, "").replace(/[^\d]/g, "").length < 3) {
      return "Please enter a valid phone number.";
    }
    if (state.type === "sms" && payload.replace(/^SMSTO:/, "").split(":")[0].replace(/[^\d]/g, "").length < 3) {
      return "Please enter a valid phone number.";
    }
    if (state.type === "wifi" && !document.getElementById("wifi-ssid").value.trim()) {
      return "Please enter the network name (SSID).";
    }
    if (state.type === "vcard" && !document.getElementById("vc-first").value.trim() && !document.getElementById("vc-last").value.trim()) {
      return "Please enter at least a first or last name.";
    }
    if (!canEncode(payload)) return "That content is too long for one QR code. Shorten it and try again.";
    return "";
  }

  function canEncode(payload) {
    try { makeQr(payload); return true; } catch { return false; }
  }

  /* ---------- QR helpers ---------- */

  function makeQr(payload) {
    const qr = qrcode(0, "H");
    qr.addData(payload);
    qr.make();
    return qr;
  }

  function alignmentCenters(version) {
    const table = {
      1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
      7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
      11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66],
      15: [6, 26, 48, 70], 16: [6, 26, 50, 74], 17: [6, 30, 54, 78],
      18: [6, 30, 56, 82], 19: [6, 30, 58, 86], 20: [6, 34, 62, 90],
      21: [6, 28, 50, 72, 94], 22: [6, 26, 50, 74, 98], 23: [6, 30, 54, 78, 102],
      24: [6, 28, 54, 80, 106], 25: [6, 32, 58, 84, 110], 26: [6, 30, 58, 86, 114],
      27: [6, 34, 62, 90, 118], 28: [6, 26, 50, 74, 98, 122], 29: [6, 30, 54, 78, 102, 126],
      30: [6, 26, 52, 78, 104, 130], 31: [6, 30, 56, 82, 108, 134], 32: [6, 34, 60, 86, 112, 138],
      33: [6, 30, 58, 86, 114, 142], 34: [6, 34, 62, 90, 118, 146], 35: [6, 30, 54, 78, 102, 126, 150],
      36: [6, 24, 50, 76, 102, 128, 154], 37: [6, 28, 54, 80, 106, 132, 158],
      38: [6, 32, 58, 84, 110, 136, 162], 39: [6, 26, 54, 82, 110, 138, 166],
      40: [6, 30, 58, 86, 114, 142, 170]
    };
    return table[version] || [];
  }

  function isFunctionModule(r, c, n, version) {
    if (r < 8 && c < 8) return true;
    if (r < 8 && c >= n - 8) return true;
    if (r >= n - 8 && c < 8) return true;
    if (r === 6 || c === 6) return true;
    const centers = alignmentCenters(version);
    for (const ar of centers) for (const ac of centers) {
      if (ar === 6 && ac === 6) continue;
      if (Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2) return true;
    }
    if (r === n - 8 && c === 8) return true;
    return false;
  }

  function dotFraction(s) {
    for (let i = 1; i < DOT_CURVE.length; i++) {
      const [x1, y1] = DOT_CURVE[i - 1], [x2, y2] = DOT_CURVE[i];
      if (s <= x2) return y1 + (y2 - y1) * (s - x1) / (x2 - x1);
    }
    return 1;
  }

  function drawCover(ctx, img, x, y, w, h, zoom) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const base = Math.max(w / iw, h / ih) * (zoom || 1);
    const dw = iw * base, dh = ih * base;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /* ---------- renderer ---------- */

  function renderCanvas(target, opts) {
    const { payload, style, scannability, scale, photo } = opts;
    const size = opts.size || DEFAULT_SIZE;
    const qr = makeQr(payload);
    const n = qr.getModuleCount();
    const version = (n - 17) / 4;
    const total = n + QUIET * 2;
    const cell = size / total;
    const qx = QUIET * cell;

    target.width = size;
    target.height = size;
    const ctx = target.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);

    if (style === "centered") {
      drawModules(ctx, qr, n, qx, cell, size, true, 1);
      const cm = Math.min(CENTER_MODULES, n - 12);
      const c0 = (n - cm) / 2;
      const px = qx + c0 * cell;
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, px, cm * cell, cm * cell);
      ctx.clip();
      drawCover(ctx, photo, px, px, cm * cell, cm * cell, 1);
      ctx.restore();
      return { qr, n, version };
    }

    const classic = scannability >= 100;
    ctx.save();
    ctx.beginPath();
    ctx.rect(qx, qx, n * cell, n * cell);
    ctx.clip();

    if (!classic) {
      drawCover(ctx, photo, qx, qx, n * cell, n * cell, scale);
      if (style === "layered") drawGhost(ctx, qr, n, qx, cell, size);
    }

    const frac = classic ? 1 : dotFraction(scannability);
    const dot = Math.max(1, frac * cell);
    const dotAlpha = classic ? 1 : 0.9;

    ctx.globalAlpha = dotAlpha;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (isFunctionModule(r, c, n, version)) continue;
        ctx.fillStyle = qr.isDark(r, c) ? "#000" : "#fff";
        const x = qx + c * cell + (cell - dot) / 2;
        const y = qx + r * cell + (cell - dot) / 2;
        ctx.fillRect(x, y, dot, dot);
      }
    }
    ctx.globalAlpha = 1;
    drawModules(ctx, qr, n, qx, cell, size, false, 1);
    ctx.restore();
    return { qr, n, version };
  }

  function drawModules(ctx, qr, n, qx, cell, size, all, alpha) {
    ctx.globalAlpha = alpha;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!all && !isFunctionModule(r, c, n, (n - 17) / 4)) continue;
        ctx.fillStyle = qr.isDark(r, c) ? "#000" : "#fff";
        ctx.fillRect(qx + c * cell, qx + r * cell, cell + 0.5, cell + 0.5);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(ctx, qr, n, qx, cell, size) {
    const off = document.createElement("canvas");
    off.width = off.height = size;
    const octx = off.getContext("2d");
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (isFunctionModule(r, c, n, (n - 17) / 4)) continue;
        octx.fillStyle = qr.isDark(r, c) ? "#000" : "#fff";
        octx.fillRect(qx + c * cell, qx + r * cell, cell, cell);
      }
    }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.filter = "blur(" + Math.max(2, cell * 0.22).toFixed(1) + "px)";
    ctx.drawImage(off, 0, 0);
    ctx.restore();
  }

  /* ---------- SVG export ---------- */

  function photoDataUrl(photo) {
    const max = 1200;
    const iw = photo.naturalWidth || photo.width;
    const ih = photo.naturalHeight || photo.height;
    if (!iw || !ih) return "";
    const side = Math.min(max, Math.max(iw, ih));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(iw * (side / Math.max(iw, ih))));
    c.height = Math.max(1, Math.round(ih * (side / Math.max(iw, ih))));
    const cx = c.getContext("2d");
    cx.drawImage(photo, 0, 0, c.width, c.height);
    const data = cx.getImageData(0, 0, c.width, c.height).data;
    let hasAlpha = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) { hasAlpha = true; break; }
    }
    return hasAlpha ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9);
  }

  function buildSvg(opts) {
    const { payload, style, scannability, scale, photo } = opts;
    const size = opts.size || DEFAULT_SIZE;
    const qr = makeQr(payload);
    const n = qr.getModuleCount();
    const version = (n - 17) / 4;
    const total = n + QUIET * 2;
    const cell = size / total;
    const qx = QUIET * cell;
    const f = (v) => Number(v.toFixed(2));
    const parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">');
    parts.push('<rect width="' + size + '" height="' + size + '" fill="#fff"/>');
    const href = photoDataUrl(photo);
    const clipId = "qrclip";

    if (style === "centered") {
      parts.push(modulesSvg(qr, n, qx, cell, version, true));
      const cm = Math.min(CENTER_MODULES, n - 12);
      const c0 = (n - cm) / 2;
      const px = f(qx + c0 * cell), w = f(cm * cell);
      parts.push('<image href="' + href + '" x="' + px + '" y="' + px + '" width="' + w + '" height="' + w + '" preserveAspectRatio="xMidYMid slice"/>');
    } else {
      parts.push('<clipPath id="' + clipId + '"><rect x="' + f(qx) + '" y="' + f(qx) + '" width="' + f(n * cell) + '" height="' + f(n * cell) + '"/></clipPath>');
      parts.push('<g clip-path="url(#' + clipId + ')">');
      const classic = scannability >= 100;
      if (!classic) {
        const zoom = scale;
        const cx = qx + n * cell / 2;
        if (zoom !== 1) {
          parts.push('<g transform="translate(' + f(cx) + ' ' + f(cx) + ') scale(' + zoom + ') translate(' + f(-cx) + ' ' + f(-cx) + ')">');
        }
        parts.push('<image href="' + href + '" x="' + f(qx) + '" y="' + f(qx) + '" width="' + f(n * cell) + '" height="' + f(n * cell) + '" preserveAspectRatio="xMidYMid slice"/>');
        if (zoom !== 1) parts.push("</g>");
        if (style === "layered") {
          parts.push('<filter id="soft"><feGaussianBlur stdDeviation="' + f(Math.max(2, cell * 0.22)) + '"/></filter>');
          parts.push('<g filter="url(#soft)" opacity="0.55">');
          for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            if (isFunctionModule(r, c, n, version)) continue;
            parts.push('<rect x="' + f(qx + c * cell) + '" y="' + f(qx + r * cell) + '" width="' + f(cell) + '" height="' + f(cell) + '" fill="' + (qr.isDark(r, c) ? "#000" : "#fff") + '"/>');
          }
          parts.push("</g>");
        }
      }
      const frac = classic ? 1 : dotFraction(scannability);
      const dot = frac * cell;
      const off = (cell - dot) / 2;
      parts.push('<g fill-opacity="' + (classic ? 1 : 0.9) + '">');
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (isFunctionModule(r, c, n, version)) continue;
        parts.push('<rect x="' + f(qx + c * cell + off) + '" y="' + f(qx + r * cell + off) + '" width="' + f(dot) + '" height="' + f(dot) + '" fill="' + (qr.isDark(r, c) ? "#000" : "#fff") + '"/>');
      }
      parts.push("</g>");
      parts.push(modulesSvg(qr, n, qx, cell, version, false));
      parts.push("</g>");
    }
    parts.push("</svg>");
    return parts.join("");
  }

  function modulesSvg(qr, n, qx, cell, version, all) {
    const f = (v) => Number(v.toFixed(2));
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!all && !isFunctionModule(r, c, n, version)) continue;
      out.push('<rect x="' + f(qx + c * cell) + '" y="' + f(qx + r * cell) + '" width="' + f(cell + 0.4) + '" height="' + f(cell + 0.4) + '" fill="' + (qr.isDark(r, c) ? "#000" : "#fff") + '"/>');
    }
    return out.join("");
  }

  /* ---------- downloads ---------- */

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function currentPayload() {
    const payload = payloadFor(state.type);
    return payload;
  }

  function downloadPng(size, name) {
    const payload = currentPayload();
    const err = validate(payload);
    if (err) { setStatus(err, true); return; }
    const c = document.createElement("canvas");
    renderCanvas(c, { payload, style: state.style, scannability: state.scannability, scale: state.scale, photo: currentPhoto(), size });
    c.toBlob((blob) => { if (blob) downloadBlob(blob, name); }, "image/png");
  }

  function downloadSvg() {
    const payload = currentPayload();
    const err = validate(payload);
    if (err) { setStatus(err, true); return; }
    const svg = buildSvg({ payload, style: state.style, scannability: state.scannability, scale: state.scale, photo: currentPhoto(), size: DEFAULT_SIZE });
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "photoqr-code.svg");
  }

  /* ---------- UI ---------- */

  function setStatus(text, isError) {
    els.status.textContent = text || "";
    els.status.classList.toggle("error", !!isError);
  }

  function setDownloadsEnabled(on) {
    [els.dlPng, els.dlHighres, els.dlSvg].forEach((b) => { b.disabled = !on; });
  }

  function renderStyleThumbs(payload) {
    if (!payload) return;
    const photo = currentPhoto();
    $$(".style-card").forEach((card) => {
      const c = card.querySelector("canvas");
      renderCanvas(c, {
        payload,
        style: card.dataset.style,
        scannability: card.dataset.style === "centered" ? 100 : 50,
        scale: 1,
        photo,
        size: 150
      });
    });
  }

  function renderBulk(lines) {
    const items = lines.slice(0, MAX_BULK);
    els.bulkResults.innerHTML = "";
    items.forEach((line, idx) => {
      const item = document.createElement("div");
      item.className = "bulk-item";
      const tooLong = !canEncode(line);
      const c = document.createElement("canvas");
      c.width = c.height = 300;
      try {
        renderCanvas(c, { payload: line, style: state.style, scannability: state.scannability, scale: state.scale, photo: currentPhoto(), size: 300 });
      } catch {
        c.getContext("2d").fillStyle = "#fff", c.getContext("2d").fillRect(0, 0, 300, 300);
      }
      item.appendChild(c);
      const label = document.createElement("p");
      label.textContent = tooLong ? "Too long: " + line : line;
      label.title = line;
      item.appendChild(label);
      const actions = document.createElement("div");
      actions.className = "mini-actions";
      const bPng = document.createElement("button");
      bPng.className = "btn";
      bPng.textContent = "PNG";
      bPng.disabled = tooLong;
      bPng.addEventListener("click", () => {
        const full = document.createElement("canvas");
        renderCanvas(full, { payload: line, style: state.style, scannability: state.scannability, scale: state.scale, photo: currentPhoto(), size: DEFAULT_SIZE });
        full.toBlob((blob) => { if (blob) downloadBlob(blob, "photoqr-" + (idx + 1) + ".png"); }, "image/png");
      });
      const bSvg = document.createElement("button");
      bSvg.className = "btn";
      bSvg.textContent = "SVG";
      bSvg.disabled = tooLong;
      bSvg.addEventListener("click", () => {
        const svg = buildSvg({ payload: line, style: state.style, scannability: state.scannability, scale: state.scale, photo: currentPhoto(), size: DEFAULT_SIZE });
        downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "photoqr-" + (idx + 1) + ".svg");
      });
      actions.appendChild(bPng);
      actions.appendChild(bSvg);
      item.appendChild(actions);
      els.bulkResults.appendChild(item);
    });
    if (lines.length > MAX_BULK) {
      const note = document.createElement("p");
      note.className = "bulk-note";
      note.textContent = "Showing the first " + MAX_BULK + " codes.";
      els.bulkResults.appendChild(note);
    }
  }

  let renderTimer = null;
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 120);
  }

  function render() {
    const isBulk = state.type === "bulk";
    els.preview.hidden = isBulk;
    els.singleDownloads.hidden = isBulk;
    els.bulkResults.hidden = !isBulk;
    els.bulkResults.innerHTML = "";

    if (isBulk) {
      const lines = payloadFor("bulk").split("\n").map((s) => s.trim()).filter(Boolean);
      if (!lines.length) {
        setStatus("Enter at least one line (max 50).", true);
        setDownloadsEnabled(false);
        clearPreview();
        return;
      }
      if (lines.length > MAX_BULK) setStatus("Using the first " + MAX_BULK + " lines.", true);
      else setStatus(lines.length + (lines.length === 1 ? " QR code" : " QR codes") + " ready.");
      setDownloadsEnabled(true);
      els.meta.textContent = "One QR code per line · max " + MAX_BULK;
      renderBulk(lines);
      return;
    }

    const payload = currentPayload();
    const err = validate(payload);
    if (err) {
      setStatus(err, true);
      setDownloadsEnabled(false);
      clearPreview();
      return;
    }
    setDownloadsEnabled(true);

    const info = renderCanvas(els.preview, {
      payload,
      style: state.style,
      scannability: state.scannability,
      scale: state.scale,
      photo: currentPhoto(),
      size: DEFAULT_SIZE
    });

    const styleName = state.style === "centered" ? "picture in the centre"
      : state.style === "dots" ? "picture with small dots" : "picture inside a QR code";
    els.meta.textContent = "Version " + info.version + " · " + info.n + "×" + info.n + " modules · error correction H · " + styleName;
    setStatus("Ready — generated locally in your browser.");
    renderStyleThumbs(payload);
  }

  function clearPreview() {
    const ctx = els.preview.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, els.preview.width, els.preview.height);
    els.meta.textContent = "Your code appears here.";
  }

  function updateControlsForStyle() {
    const centered = state.style === "centered";
    els.scannability.disabled = centered;
    els.scale.disabled = centered;
  }

  /* ---------- events ---------- */

  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.type = tab.dataset.type;
      els.tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      els.groups.forEach((g) => { g.hidden = g.dataset.for !== state.type; });
      scheduleRender();
    });
  });

  els.styles.forEach((card) => {
    card.addEventListener("click", () => {
      state.style = card.dataset.style;
      els.styles.forEach((c) => c.classList.toggle("is-active", c === card));
      updateControlsForStyle();
      scheduleRender();
    });
  });

  els.scannability.addEventListener("input", () => {
    state.scannability = Number(els.scannability.value);
    els.scannabilityValue.textContent = state.scannability;
    scheduleRender();
  });

  els.scale.addEventListener("input", () => {
    state.scale = Number(els.scale.value);
    els.scaleValue.textContent = state.scale.toFixed(1) + "×";
    scheduleRender();
  });

  els.upload.addEventListener("change", () => {
    const file = els.upload.files && els.upload.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setStatus("File size must not exceed 10MB.", true); return; }
    if (!file.type.startsWith("image/")) { setStatus("Please select an image file.", true); return; }
    const img = new Image();
    img.onload = () => {
      state.photo = img;
      state.presetIndex = -1;
      $$(".preset").forEach((p) => p.classList.remove("is-active"));
      setStatus("Picture loaded — it stays on your device.");
      scheduleRender();
    };
    img.onerror = () => setStatus("That image could not be loaded.", true);
    img.src = URL.createObjectURL(file);
  });

  $$(".field-group input, .field-group textarea, .field-group select").forEach((el) => {
    el.addEventListener("input", scheduleRender);
    el.addEventListener("change", scheduleRender);
  });

  const bulkInput = document.getElementById("bulk");
  bulkInput.addEventListener("input", () => {
    const count = bulkInput.value.split("\n").filter((l) => l.trim()).length;
    els.bulkCount.textContent = count + " of " + MAX_BULK + " lines used.";
  });

  els.dlPng.addEventListener("click", () => downloadPng(DEFAULT_SIZE, "photoqr-code.png"));
  els.dlHighres.addEventListener("click", () => downloadPng(HIGHRES_SIZE, "photoqr-code-high-resolution.png"));
  els.dlSvg.addEventListener("click", downloadSvg);

  /* ---------- init ---------- */

  buildPresetButtons();
  updateControlsForStyle();
  render();
})();
