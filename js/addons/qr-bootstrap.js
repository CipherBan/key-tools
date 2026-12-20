/* Optional QR activation: no QR libraries load before explicit opt-in. */
(function () {
  "use strict";
  const button = document.getElementById("qrToolsButton");
  if (!button) return;
  let initializing = null;
  let notice = null;
  let priorFocus = null;

  const css = document.createElement("style");
  css.textContent = `
#keyQRNotice { position:fixed; inset:0; z-index:100099; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.45); }
#keyQRNotice[hidden] { display:none; }
#keyQRNoticePanel { width:100%; max-width:480px; max-height:calc(100dvh - 32px); overflow-y:auto; background:#fff; border:1px solid #ccc; border-radius:8px; padding:24px; color:#222; box-shadow:0 12px 36px rgba(0,0,0,.16); font:14px/1.5 Arial,sans-serif; }
#keyQRNoticePanel h2 { font-size:20px; margin:0 0 10px; }
#keyQRNoticePanel p { margin:0 0 12px; }
#keyQRNoticePanel .key-qr-notice-actions { display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; margin-top:18px; }
#keyQRNoticePanel button { min-height:42px; padding:9px 16px; border:1px solid #ccc; border-radius:7px; background:#fff; color:#222; font:inherit; cursor:pointer; }
#keyQRNoticePanel button.key-qr-accept { background:#171717; color:#fff; border-color:#171717; }
#keyQRNoticePanel button:disabled { opacity:.55; cursor:default; }
#keyQRNoticeError { color:#962a2a; }
@media(max-width:560px) { #keyQRNotice {padding:10px;} #keyQRNoticePanel {padding:16px;} }
`;
  document.head.appendChild(css);

  function loadScript(file, globalName) {
    if (window[globalName]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(file, document.baseURI).href;
      script.onload = () => window[globalName]
        ? resolve()
        : reject(new Error("QR component unavailable: " + file));
      script.onerror = () => reject(new Error("Could not load local QR component: " + file));
      document.head.appendChild(script);
    });
  }

  function dismiss() {
    if (!notice || initializing) return;
    notice.hidden = true;
    if (priorFocus && priorFocus.isConnected) priorFocus.focus();
  }

  function ensureNotice() {
    if (notice) return notice;
    notice = document.createElement("div");
    notice.id = "keyQRNotice";
    notice.hidden = true;
    notice.innerHTML = `
      <section id="keyQRNoticePanel" role="dialog" aria-modal="true" aria-labelledby="keyQRNoticeTitle" aria-describedby="keyQRNoticeDescription">
        <h2 id="keyQRNoticeTitle">Enable offline QR tools?</h2>
        <div id="keyQRNoticeDescription">
          <p>This optional feature uses locally hosted <strong>qrcode-generator</strong> (MIT) and <strong>jsQR</strong> (Apache 2.0), originally from their public GitHub projects.</p>
          <p>QR images may be copied or photographed. Prefer an offline device, review scanned text before inserting it, and do not share private keys. Larger codes may be difficult for older cameras.</p>
          <p>Camera access starts only if you choose to allow it. Image scanning is also available.</p>
        </div>
        <p id="keyQRNoticeError" role="status" hidden></p>
        <div class="key-qr-notice-actions">
          <button type="button" id="keyQRCancel">Not now</button>
          <button type="button" class="key-qr-accept" id="keyQRAccept">Enable QR</button>
        </div>
      </section>`;
    document.body.appendChild(notice);
    notice.querySelector("#keyQRCancel").addEventListener("click", dismiss);
    notice.addEventListener("click", e => { if (e.target === notice) dismiss(); });
    notice.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); dismiss(); }
      if (e.key !== "Tab") return;
      const enabled = Array.from(notice.querySelectorAll("button:not(:disabled)"));
      if (enabled.length < 2) return;
      if (e.shiftKey && document.activeElement === enabled[0]) { e.preventDefault(); enabled[enabled.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === enabled[enabled.length - 1]) { e.preventDefault(); enabled[0].focus(); }
    });
    notice.querySelector("#keyQRAccept").addEventListener("click", async () => {
      if (initializing) return;
      const accept = notice.querySelector("#keyQRAccept");
      const errorText = notice.querySelector("#keyQRNoticeError");
      errorText.hidden = true;
      accept.disabled = true;
      accept.textContent = "Enabling…";
      button.disabled = true;
      initializing = (async () => {
        await loadScript("js/addons/qr-validator.js", "keyToolsQRPolicy");
        await loadScript("js/addons/qr-loader.js", "keyToolsQRAddon");
      })();
      try {
        await initializing;
        notice.hidden = true;
      } catch (error) {
        errorText.textContent = error.message || "Could not enable QR tools.";
        errorText.hidden = false;
      } finally {
        initializing = null;
        button.disabled = false;
        accept.disabled = false;
        accept.textContent = "Enable QR";
      }
    });
    return notice;
  }

  button.addEventListener("click", () => {
    if (window.keyToolsQRAddon) { window.keyToolsQRAddon.open(); return; }
    if (initializing) return;
    const dialog = ensureNotice();
    priorFocus = document.activeElement;
    dialog.hidden = false;
    dialog.querySelector("#keyQRAccept").focus();
  });
})();
