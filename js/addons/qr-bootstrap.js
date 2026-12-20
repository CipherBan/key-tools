/* Tiny QR activation hook: QR libraries are never loaded until the user opts in. */
(function () {
  "use strict";
  const button = document.getElementById("qrToolsButton");
  if (!button) return;
  let initializing = null;

  function loadScript(file, globalName) {
    if (window[globalName]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(file, document.baseURI).href;
      script.onload = () => window[globalName] ? resolve() : reject(new Error("QR component unavailable: " + file));
      script.onerror = () => reject(new Error("Could not load the local QR component: " + file));
      document.head.appendChild(script);
    });
  }

  // Native confirmation is intentional: short, explicit and shown before add-on code loads.
  button.addEventListener("click", async () => {
    if (window.keyToolsQRAddon) { window.keyToolsQRAddon.open(); return; }
    if (initializing) return;
    const consent = window.confirm(
      "Enable optional offline QR tools?\n\n" +
      "Uses locally stored qrcode-generator (MIT) and jsQR (Apache 2.0), originally from their official GitHub projects. " +
      "Only approved public outputs and scan inputs are supported. " +
      "QR images can be photographed; never expose private keys or passwords. " +
      "Large QR codes may be difficult for older cameras. Camera access requires permission.\n\n" +
      "Continue?"
    );
    if (!consent) return;

    button.disabled = true;
    initializing = (async () => {
      await loadScript("js/addons/qr-validator.js", "keyToolsQRPolicy");
      await loadScript("js/addons/qr-loader.js", "keyToolsQRAddon");
    })();
    try {
      await initializing;
    } catch (error) {
      if (typeof window.showKeyToolsMessage === "function") {
        window.showKeyToolsMessage(error.message || "Could not enable QR tools.");
      } else {
        window.alert(error.message || "Could not enable QR tools.");
      }
    } finally {
      initializing = null;
      button.disabled = false;
    }
  });
})();
