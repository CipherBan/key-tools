/* Offline QR addon policy. Never changes cryptographic values or algorithms. */
(function () {
  "use strict";

  // Explicit opt-in for every QR-enabled field; never infer permission from tag names.
  const fields = Object.freeze({
    publicKeyReg: { action: "generate", label: "Root public key" },
    packedOutput: { action: "generate", label: "Packed public keys" },
    profilePub: { action: "generate", label: "Profile public key" },
    channelPub: { action: "generate", label: "Channel public key" },
    signatureOutput: { action: "generate", label: "Authentication signature" },
    proveOutput: { action: "generate", label: "Child/delete signature" },
    challenge: { action: "scan", label: "Authentication challenge" },
    challengeChild: { action: "scan", label: "Child/delete challenge" },
    recoveryOutput: { action: "scan", label: "Recovery token" }
  });

  const secretIds = [
    "privateKeyReg", "privateKeyInput", "inputPrivateKey", "privateRoot",
    "profilePriv", "channelPriv", "rootChainAll", "recoveredSecret"
  ];
  const forbidden = /(?:-----BEGIN (?:[A-Z ]*PRIVATE KEY|OPENSSH PRIVATE KEY)-----|(?:["']?(?:rootPrivateKey|profilePrivateKey|channelPrivateKey|privateKey|passphrase|password|seedPhrase|mnemonic|rootChain)["']?\s*[:=]))/i;
  const maxLength = 7000; // QR capacity is lower; encoder reports oversized payloads.

  function check(id, action, value) {
    const rule = fields[id];
    if (!rule || rule.action !== action) {
      return { ok: false, reason: "QR transfer is not allowed for this field." };
    }
    if (typeof value !== "string" || value.length === 0) {
      return { ok: false, reason: "The selected field is empty." };
    }
    if (value.length > maxLength) {
      return { ok: false, reason: "QR content is too long for safe single-code transfer." };
    }
    if (forbidden.test(value)) {
      return { ok: false, reason: "Possible private or password material detected. QR transfer blocked." };
    }
    // Also compare against sensitive values already present on this page.
    for (const secretId of secretIds) {
      const element = document.getElementById(secretId);
      const secret = element && (typeof element.value === "string" ? element.value : element.textContent);
      if (secret && secret.trim().length >= 12 && value.includes(secret.trim())) {
        return { ok: false, reason: "Content matches sensitive material on this device. QR transfer blocked." };
      }
    }
    if (id === "recoveryOutput" && action === "scan") {
      // Preserve the existing two-part recovery token; do not rewrite or decode it.
      if (!/^[0-9a-fA-F]{66,130}\.[A-Za-z0-9+/=]+$/.test(value)) {
        return { ok: false, reason: "Recovery token must contain a public key, a dot, and encrypted data." };
      }
    }
    return { ok: true };
  }

  window.keyToolsQRPolicy = Object.freeze({ fields, check, maxLength });
})();
