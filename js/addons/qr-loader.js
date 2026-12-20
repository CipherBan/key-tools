/* Optional, self-hosted QR interface. Loaded only after the user accepts the QR notice. */
(function () {
  "use strict";
  if (window.keyToolsQRAddon) { window.keyToolsQRAddon.open(); return; }

  const root = document.querySelector("main.json-fields");
  const policy = window.keyToolsQRPolicy;
  if (!root || !policy) throw new Error("QR validator is unavailable.");
  const base = new URL("js/addons/", document.baseURI);
  const loaded = new Map();
  const loadLibrary = (name, globalName) => {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    if (!loaded.has(name)) {
      loaded.set(name, new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL(name, base).href;
        script.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error("Library not initialized: " + name));
        script.onerror = () => reject(new Error("Could not load local file: " + name));
        document.head.appendChild(script);
      }).catch(error => { loaded.delete(name); throw error; }));
    }
    return loaded.get(name);
  };

  const css = document.createElement("style");
  css.textContent = `
#keyQRBackdrop { position:fixed; inset:0; z-index:100100; display:none; align-items:center; justify-content:center; padding:20px; background:rgba(0,0,0,.45); box-sizing:border-box; }
#keyQRBackdrop.is-open { display:flex; }
#keyQRPanel { width:100%; max-width:880px; height:min(90dvh,950px); min-height:0; padding:20px; border:1px solid #ccc; border-radius:8px; background:#fff; color:#222; display:flex; flex-direction:column; gap:12px; overflow:hidden; box-sizing:border-box; font:14px/1.5 Arial,sans-serif; }
#keyQRPanel button, #keyQRPanel label { cursor:pointer; font:inherit; }
#keyQRPanel button { border:1px solid #bbb; background:#fff; color:#222; border-radius:6px; min-height:40px; padding:8px 12px; }
#keyQRPanel button:hover { background:#eee; }
#keyQRPanel button:disabled { opacity:.55; cursor:default; }
#keyQRHeader { display:flex; justify-content:space-between; align-items:center; gap:12px; }
#keyQRHeader h2 { margin:0; font-size:18px; }
#keyQRScroll { overflow-y:auto; overflow-x:hidden; flex:1; min-height:0; display:flex; flex-direction:column; align-items:stretch; gap:10px; }\n#keyQRBackdrop.is-generating #keyQRScroll { overflow:hidden; }\n#keyQRGenerateArea:not([hidden]) { display:flex; flex:1 1 auto; min-height:0; flex-direction:column; gap:8px; }
#keyQRPanel .key-qr-actions { display:flex; flex-wrap:wrap; gap:8px; }
#keyQRPanel .key-qr-note { margin:0; color:#555; font-size:13px; overflow-wrap:anywhere; }
#keyQRStatus { margin:0; min-height:18px; font-size:13px; overflow-wrap:anywhere; }
#keyQRStatus[data-error="true"] { color:#a32121; }
#keyQRCanvasWrap[hidden] {display:none;}
#keyQRSensitiveGate { border:1px solid #d6ba84; background:#fffbf1; border-radius:7px; padding:14px; display:flex; flex-direction:column; gap:10px; }
#keyQRSensitiveGate[hidden] {display:none;}
#keyQRDownloadActions[hidden], #keyQRSizeTip[hidden] {display:none;}
#keyQRSensitiveGate p {margin:0; overflow-wrap:anywhere;}
#keyQRSensitiveGate button {align-self:flex-start; border-color:#a57b37;}
#keyQRCanvasWrap { display:flex; flex:1 1 auto; min-height:0; min-width:0; align-items:center; justify-content:center; width:100%; overflow:hidden; background:#fff; padding:8px; border:1px solid #ddd; border-radius:7px; }
#keyQRCanvas { display:block; flex:0 1 auto; max-width:100%; max-height:100%; width:auto; height:auto; object-fit:contain; image-rendering:pixelated; }
#keyQRVideo { width:100%; max-height:48dvh; object-fit:contain; background:#111; border-radius:7px; }
#keyQRPanel textarea { width:100%; min-height:88px; font:13px/1.4 monospace; padding:9px; resize:vertical; border:1px solid #bbb; border-radius:6px; background:#fafafa; }
#keyQRPanel .key-qr-file { display:inline-flex; align-items:center; justify-content:center; border:1px solid #bbb; border-radius:6px; min-height:40px; padding:8px 12px; }
#keyQRPanel .key-qr-field { overflow-wrap:anywhere; font-weight:bold; }
.key-qr-field-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:6px; flex-shrink:0; }\n.header-reg .key-qr-field-actions button, .key-qr-field-button { display:inline-flex; align-items:center; justify-content:center; min-height:32px; padding:5px 10px; border:1px solid #ccc; border-radius:5px; background:#f7f7f7; color:#222; font:12px/1.2 Arial,sans-serif; white-space:nowrap; cursor:pointer; }\n.header-reg .key-qr-field-actions button:hover, .key-qr-field-button:hover { background:#e9e9e9; }\n.block-reg .header-reg.key-qr-header { gap:10px; flex-wrap:wrap; }\n.block-reg .header-reg.key-qr-header > p { flex:1 1 150px; }
@media(max-width:600px) { #keyQRBackdrop { padding:10px; } #keyQRPanel { padding:12px; height:95dvh; gap:8px; } #keyQRPanel button { min-height:42px; } #keyQRCanvasWrap { padding:5px; } #keyQRSizeTip { font-size:12px; } }\n@media(max-height:470px) { #keyQRBackdrop { padding:4px; } #keyQRPanel { height:calc(100dvh - 8px); padding:8px; gap:5px; } #keyQRBackdrop.is-generating #keyQRScroll > .key-qr-note { display:none; } #keyQRSizeTip { display:none; } }
`;
  document.head.appendChild(css);

  const backdrop = document.createElement("div");
  backdrop.id = "keyQRBackdrop";
  backdrop.innerHTML = `
    <section id="keyQRPanel" role="dialog" aria-modal="true" aria-labelledby="keyQRTitle" tabindex="-1">
      <div id="keyQRHeader">
        <h2 id="keyQRTitle">QR Tools</h2>
        <button type="button" id="keyQRClose">Close</button>
      </div>
      <div id="keyQRScroll">
        <p class="key-qr-note">Offline QR transfer. Private keys and recovered secrets are not available for QR export. A QR image is visible to anyone who can photograph it.</p>
        <div class="key-qr-field" id="keyQRFieldName"></div>
        <p id="keyQRStatus" role="status" aria-live="polite"></p>
        <div id="keyQRGenerateArea" hidden>
          <div id="keyQRSensitiveGate" hidden role="group" aria-label="Sensitive QR confirmation">
            <strong>Private derivation material</strong>
            <p>The root chain is derived from your private key. A QR code can be photographed or saved. Reveal it only on a trusted offline device for a necessary transfer.</p>
            <button type="button" id="keyQRRevealSensitive">I understand — show root chain QR</button>
          </div>
          <div id="keyQRCanvasWrap"><canvas id="keyQRCanvas"></canvas></div>
          <p class="key-qr-note" id="keyQRSizeTip">Use a bright, large display. Long messages produce denser codes, which may be difficult for older 2 MP cameras and webcams. Move the devices closer or use image upload.</p>
          <div class="key-qr-actions" id="keyQRDownloadActions"><button type="button" id="keyQRDownload">Save QR PNG</button></div>
        </div>
        <div id="keyQRScanArea" hidden>
          <div class="key-qr-actions">
            <button type="button" id="keyQRStartCamera">Start camera</button>
            <label class="key-qr-file" for="keyQRImageFile">Scan image file</label>
            <input type="file" id="keyQRImageFile" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif" hidden>
          </div>
          <video id="keyQRVideo" autoplay playsinline muted hidden></video>
          <p class="key-qr-note">Camera requires browser permission and may not work from a local file or embedded iframe. Image upload works without a camera. Keep the code in focus and well-lit.</p>
          <label for="keyQRDecoded">Decoded text — review before inserting:</label>
          <textarea id="keyQRDecoded" readonly spellcheck="false"></textarea>
          <div class="key-qr-actions"><button type="button" id="keyQRInsert" disabled>Insert into field</button><button type="button" id="keyQRStopCamera" disabled>Stop camera</button></div>
        </div>
      </div>
    </section>`;
  root.appendChild(backdrop);

  const $ = id => backdrop.querySelector("#" + id);
  const status = (message, error = false) => {
    $("keyQRStatus").textContent = message;
    $("keyQRStatus").dataset.error = String(error);
  };
  const inputValue = el => (typeof el.value === "string" ? el.value : el.textContent);
  let active = null, camera = null, scanning = false, scanFrame = 0, lastFocus = null, generatedText = null, sensitiveApproved = false;
  const decodeCanvas = document.createElement("canvas");
  const decodeContext = decodeCanvas.getContext("2d", { willReadFrequently: true });

  async function stopCamera() {
    scanning = false;
    if (scanFrame) cancelAnimationFrame(scanFrame);
    scanFrame = 0;
    if (camera) {
      camera.getTracks().forEach(track => track.stop());
      camera = null;
    }
    $("keyQRVideo").pause();
    $("keyQRVideo").srcObject = null;
    $("keyQRVideo").hidden = true;
    $("keyQRStopCamera").disabled = true;
  }
  function close() {
    stopCamera();
    backdrop.classList.remove("is-open", "is-generating");
    $("keyQRDecoded").value = "";
    $("keyQRImageFile").value = "";
    active = null;
    generatedText = null;
    sensitiveApproved = false;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }
  function displayDecoded(text) {
    if (!active || active.action !== "scan") return;
    const check = policy.check(active.id, "scan", text);
    if (!check.ok) {
      $("keyQRDecoded").value = "";
      $("keyQRInsert").disabled = true;
      status(check.reason, true);
      return;
    }
    $("keyQRDecoded").value = text;
    $("keyQRInsert").disabled = false;
    status("QR decoded. Review the full text before inserting.");
    stopCamera();
  }
  function decodePixels(width, height, draw) {
    if (!decodeContext) throw new Error("Image decoding is unavailable on this browser.");
    if (!width || !height) throw new Error("Image contains no pixels.");
    const scale = Math.min(1, 1400 / Math.max(width, height));
    decodeCanvas.width = Math.max(1, Math.floor(width * scale));
    decodeCanvas.height = Math.max(1, Math.floor(height * scale));
    decodeContext.drawImage(draw, 0, 0, decodeCanvas.width, decodeCanvas.height);
    const data = decodeContext.getImageData(0, 0, decodeCanvas.width, decodeCanvas.height);
    return window.jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
  }
  async function cameraLoop() {
    if (!scanning || !active) return;
    const video = $("keyQRVideo");
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        const result = decodePixels(video.videoWidth, video.videoHeight, video);
        if (result) { displayDecoded(result.data); return; }
      } catch (error) { status("Camera frame could not be decoded.", true); }
    }
    if (scanning) scanFrame = requestAnimationFrame(cameraLoop);
  }
  async function startCamera() {
    if (!active || active.action !== "scan") return;
    try {
      await loadLibrary("jsQR.js", "jsQR");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Camera unavailable. Use an image file instead.");
      await stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!backdrop.classList.contains("is-open") || !active || active.action !== "scan") {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      camera = stream;
      const video = $("keyQRVideo");
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      scanning = true;
      $("keyQRStopCamera").disabled = false;
      $("keyQRInsert").disabled = true;
      $("keyQRDecoded").value = "";
      status("Point the camera at the QR code. Hold steady and avoid glare.");
      cameraLoop();
    } catch (error) {
      await stopCamera();
      status(error.message || "Could not open camera. Try image upload.", true);
    }
  }
  async function scanFile(file) {
    if (!file || !active || active.action !== "scan") return;
    await stopCamera();
    if (file.size > 16 * 1024 * 1024) { status("Image exceeds the 16 MB limit.", true); return; }
    let image, objectUrl;
    try {
      await loadLibrary("jsQR.js", "jsQR");
      if (typeof createImageBitmap === "function") {
        image = await createImageBitmap(file);
      } else {
        // Older browsers can decode a locally selected image without createImageBitmap.
        objectUrl = URL.createObjectURL(file);
        image = new Image();
        image.src = objectUrl;
        if (typeof image.decode === "function") {
          await image.decode();
        } else {
          await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = reject;
          });
        }
      }
      const result = decodePixels(image.width || image.naturalWidth, image.height || image.naturalHeight, image);
      if (result) displayDecoded(result.data);
      else status("No readable QR found. Try a larger, sharper image without glare.", true);
    } catch (error) {
      status("Could not read this image. Try PNG or JPEG instead.", true);
    } finally {
      if (image && typeof image.close === "function") image.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      $("keyQRImageFile").value = "";
    }
  }
  async function showGenerate() {
    const { id, element } = active;
    const text = inputValue(element); // Preserve exact bytes, including separators and whitespace.
    const check = policy.check(id, "generate", text);
    if (!check.ok) { status(check.reason, true); return; }
    const mustConfirm = Boolean(policy.fields[id].sensitive && !sensitiveApproved);
    $("keyQRSensitiveGate").hidden = !mustConfirm;
    $("keyQRCanvasWrap").hidden = mustConfirm;
    $("keyQRSizeTip").hidden = mustConfirm;
    $("keyQRDownloadActions").hidden = mustConfirm;
    $("keyQRGenerateArea").hidden = false;
    if (mustConfirm) { status("Sensitive export requires your confirmation."); return; }
    try {
      await loadLibrary("qrcode-generator.js", "qrcode");
      if (!active || active.id !== id) return;
      // Upstream defaults to truncating UTF-16 code units. Use its UTF-8 encoder.
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
      const qr = window.qrcode(0, "L");
      qr.addData(text, "Byte");
      qr.make();
      const count = qr.getModuleCount();
      // Full-resolution, crisp nearest-neighbor output (minimum 8 pixels per module).
      const modulePixels = Math.max(8, Math.ceil(720 / (count + 8)));
      const side = (count + 8) * modulePixels;
      const canvas = $("keyQRCanvas");
      canvas.width = canvas.height = side;
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, side, side);
      context.fillStyle = "#000";
      for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
        if (qr.isDark(y, x)) context.fillRect((x + 4) * modulePixels, (y + 4) * modulePixels, modulePixels, modulePixels);
      }
      generatedText = text;
      $("keyQRGenerateArea").hidden = false;
      status("QR ready (" + count + " × " + count + " modules, " + text.length + " characters).");
    } catch (error) {
      status("This content cannot fit in a single QR code. Consider shorter content or transferring a file.", true);
    }
  }
  async function openField(id) {
    const rule = policy.fields[id];
    const element = document.getElementById(id);
    if (!rule || !element) return;
    await stopCamera();
    lastFocus = document.activeElement;
    active = { id, element, action: rule.action };
    $("keyQRTitle").textContent = rule.action === "generate" ? "Generate QR" : "Scan QR";
    $("keyQRFieldName").textContent = rule.label;
    $("keyQRGenerateArea").hidden = true;
    $("keyQRScanArea").hidden = true;
    generatedText = null;
    sensitiveApproved = false;
    $("keyQRDecoded").value = "";
    $("keyQRInsert").disabled = true;
    status("");
    backdrop.classList.add("is-open");
    backdrop.classList.toggle("is-generating", rule.action === "generate");
    if (rule.action === "generate") {
      await showGenerate();
    } else {
      $("keyQRScanArea").hidden = false;
      status("Choose Camera or Scan image file.");
    }
    $("keyQRClose").focus();
  }
  function addFieldButtons() {
    for (const [id, rule] of Object.entries(policy.fields)) {
      const el = document.getElementById(id);
      if (!el || root.querySelector('[data-key-qr-for="' + id + '"]')) continue;
      const block = el.closest(".block-reg");
      if (!block) continue;

      // A QR button always belongs in the header of the specific field.
      // Existing Copy controls stay beside it; missing headers use the
      // field's own preceding label instead of appearing as loose buttons.
      let header = el.previousElementSibling;
      if (!header || !header.classList.contains("header-reg")) {
        header = null;
        const previous = el.previousElementSibling;
        if (previous && previous.tagName === "P") {
          header = document.createElement("div");
          header.className = "header-reg";
          block.insertBefore(header, previous);
          header.appendChild(previous);
        }
      }
      if (!header) {
        // Reuse an existing header when this block contains just one QR field
        // (e.g. packedOutput has a hidden Pack Keys button between header
        // and output). Never share a header across multiple QR fields.
        const siblings = Array.from(block.querySelectorAll("[id]"))
          .filter(node => node !== el && Object.prototype.hasOwnProperty.call(policy.fields, node.id));
        if (siblings.length === 0) header = block.querySelector(".header-reg");
      }
      if (!header) {
        // The safe fallback is a dedicated header, never an unlabelled button.
        header = document.createElement("div");
        header.className = "header-reg";
        const label = document.createElement("p");
        label.textContent = rule.label + ":";
        header.appendChild(label);
        el.insertAdjacentElement("beforebegin", header);
      }
      header.classList.add("key-qr-header");
      let actions = header.querySelector(".key-qr-field-actions");
      if (!actions) {
        actions = document.createElement("div");
        actions.className = "key-qr-field-actions";
        // Preserve existing copy buttons and their listeners.
        for (const child of Array.from(header.children)) {
          if (child.tagName === "BUTTON") actions.appendChild(child);
        }
        header.appendChild(actions);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = rule.action === "generate" ? "Show QR" : "Scan QR";
      button.className = "key-qr-field-button";
      button.dataset.keyQrFor = id;
      button.title = rule.action === "generate"
        ? "Generate QR from " + rule.label
        : "Scan QR into " + rule.label;
      button.setAttribute("aria-label", button.title);
      button.addEventListener("click", () => openField(id));
      actions.appendChild(button);
    }
  }
  $("keyQRClose").addEventListener("click", close);
  backdrop.addEventListener("click", event => { if (event.target === backdrop) close(); });
  document.addEventListener("keydown", event => {
    if (!backdrop.classList.contains("is-open")) return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    if (event.key === "Tab") {
      const focusable = Array.from(backdrop.querySelectorAll("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), label[for]")).filter(el => el.getClientRects().length);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  $("keyQRStartCamera").addEventListener("click", startCamera);
  $("keyQRStopCamera").addEventListener("click", stopCamera);
  $("keyQRImageFile").addEventListener("change", event => scanFile(event.target.files[0]));
  $("keyQRInsert").addEventListener("click", () => {
    if (!active || active.action !== "scan") return;
    const text = $("keyQRDecoded").value;
    const checked = policy.check(active.id, "scan", text);
    if (!checked.ok) { status(checked.reason, true); return; }
    const target = active.element;
    if (!target.isConnected || typeof target.value !== "string") return;
    target.value = text;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    close();
  });
  $("keyQRRevealSensitive").addEventListener("click", () => {
    if (!active || active.id !== "rootChainAll" || sensitiveApproved) return;
    sensitiveApproved = true;
    showGenerate();
  });
  $("keyQRDownload").addEventListener("click", () => {
    if (!active || active.action !== "generate" || $("keyQRGenerateArea").hidden) return;
    if (policy.fields[active.id].sensitive && !sensitiveApproved) return;
    const currentText = inputValue(active.element);
    const checked = policy.check(active.id, "generate", currentText);
    if (!checked.ok) { status(checked.reason, true); return; }
    if (currentText !== generatedText) { status("This output changed. Reopen its QR button to generate an updated code.", true); return; }
    const url = $("keyQRCanvas").toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = "key-tools-" + active.id + "-qr.png";
    link.click();
  });

  const open = () => {
    stopCamera();
    addFieldButtons();
    // Toolbar is an activation switch, not a general-purpose secret encoder.
    status("Select a QR or Scan QR button beside an approved field.");
    backdrop.classList.add("is-open");
    backdrop.classList.remove("is-generating");
    $("keyQRTitle").textContent = "QR Tools";
    $("keyQRFieldName").textContent = "";
    $("keyQRGenerateArea").hidden = true;
    $("keyQRScanArea").hidden = true;
    lastFocus = document.activeElement;
    active = null;
    generatedText = null;
    sensitiveApproved = false;
    $("keyQRClose").focus();
  };
  window.keyToolsQRAddon = Object.freeze({ open, openField });
  addFieldButtons();
  open();
})();
