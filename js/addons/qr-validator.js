/* Offline QR addon policy. Never changes cryptographic values or algorithms. */
(function () {
  "use strict";

  // Explicit opt-in for every QR-enabled field; never infer permission from tag names.
  const fields = Object.freeze({
    publicKeyReg: { action: "generate", label: "Root public key" },
    packedOutput: { action: "generate", label: "Packed public keys" },
    profilePub: { action: "generate", label: "Profile public key" },
    channelPub: { action: "generate", label: "Channel public key" },
    rootChainAll: { action: "generate", label: "Root chain", sensitive: true },
    rootChainHash: { action: "generate", label: "Root chain hash" },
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
    // Only outbound generation is checked for secret-like content. Incoming QR
    // data is untrusted text and may legitimately contain arbitrary JSON labels,
    // punctuation and recovery token formats. Never rewrite scanned strings.
    if (action === "generate") {
      if (forbidden.test(value)) {
        return { ok: false, reason: "Possible private or password material detected. QR transfer blocked." };
      }
      for (const secretId of secretIds) {
        const element = document.getElementById(secretId);
        const secret = element && (typeof element.value === "string" ? element.value : element.textContent);
        if (secretId === id && rule.sensitive) continue; // Explicitly allowed only after in-app confirmation.
        if (secret && secret.trim().length >= 12 && value.includes(secret.trim())) {
          return { ok: false, reason: "Content matches sensitive material on this device. QR transfer blocked." };
        }
      }
    }
    return { ok: true };
  }

  window.keyToolsQRPolicy = Object.freeze({ fields, check, maxLength });
})();
