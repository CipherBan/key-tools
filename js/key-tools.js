(function() {

// Non-modal feedback: keep validation and operation errors inside the app.
window.showKeyToolsMessage = function(message, type = "error") {
    const region = document.getElementById("keyToolsMessage");
    if (!region) return;
    region.textContent = message;
    region.dataset.type = type;
    region.hidden = false;
};
window.clearKeyToolsMessage = function() {
    const region = document.getElementById("keyToolsMessage");
    if (region) {
        region.textContent = "";
        region.hidden = true;
    }
};
document.addEventListener("input", function(event) {
    if (event.target && event.target.id === "privateKeyReg") {
        window.clearKeyToolsMessage();
    }
});


window.recoverSecret = function () {

    const privateKeyHex = document.getElementById("inputPrivateKey").value.trim();
    const tokenRaw = document.querySelector(".recoveryOutput").value.trim();

    if (!privateKeyHex || !tokenRaw) {
        window.showKeyToolsMessage("Enter both the private key and recovery token.");
        return;
    }

    try {
        const [ephemeralPubHex, encrypted] = tokenRaw.split('.');
        if (!ephemeralPubHex || !encrypted) {
            throw new Error("Invalid recovery token format.");
        }

        const ec = new elliptic.ec('secp256k1');
        const privateKey = ec.keyFromPrivate(privateKeyHex, 'hex');
        const ephemeralPub = ec.keyFromPublic(ephemeralPubHex, 'hex');

        const sharedSecret = privateKey.derive(ephemeralPub.getPublic());
        const aesKey = CryptoJS.SHA256(sharedSecret.toString(16)).toString();

        const decrypted = CryptoJS.AES.decrypt(encrypted, CryptoJS.enc.Hex.parse(aesKey), {
            mode: CryptoJS.mode.ECB,
            padding: CryptoJS.pad.Pkcs7
        });

        const recovered = decrypted.toString(CryptoJS.enc.Utf8);

        if (!recovered) throw new Error("Invalid decryption key or corrupted token.");

        const [message, salt] = recovered.split('|');

        document.getElementById("recoveredSecret").textContent =
            "Passphrase: " + message + " | Salt: " + salt;

        window.showKeyToolsMessage("Secret recovered. View the result below.", "success");

    } catch (err) {
        window.showKeyToolsMessage("Recovery failed. Check the private key and recovery token.");
    }
};

// Function to sign a challenge
window.signChallengeKey = async function() {
    const privateKeyInput = document.getElementById("privateKeyInput").value.trim();
    const challenge = document.getElementById("challenge").value.trim();

    // Basic validation for private key and challenge
    if (!privateKeyInput || !challenge) {
        document.getElementById("error-message").style.display = 'flex';
        document.getElementById("signed-message").style.display = 'none';
        return;
    }

    try {
        const curve = new elliptic.ec('secp256k1'); // secp256k1 curve for elliptic curve cryptography
        const key = curve.keyFromPrivate(privateKeyInput, 'hex');
        const challengeHash = CryptoJS.SHA256(challenge).toString(CryptoJS.enc.Hex);
        const signature = key.sign(challengeHash); // Sign the hashed challenge
        const rHex = signature.r.toString('hex').padStart(64, '0'); // Ensure r is 64 characters
        const sHex = signature.s.toString('hex').padStart(64, '0'); // Ensure s is 64 characters
        const signatureHex = rHex + sHex;
        document.getElementById("signed-message").style.display = 'block';
        document.getElementById("signatureOutput").textContent = signatureHex;
        document.getElementById("error-message").style.display = 'none';
    } catch (error) {
        console.error("Error signing challenge:", error);
        document.getElementById("error-message").style.display = 'flex';
        document.getElementById("signed-message").style.display = 'none';
    }
}

// Best-effort cleanup when this document is leaving. No key material is persisted.
window.addEventListener('pagehide', () => {
    document.querySelectorAll('input, textarea').forEach(field => {
        if (field.type === 'checkbox' || field.type === 'radio') {
            field.checked = false;
        } else {
            field.value = '';
        }
    });

    document.querySelectorAll('.reg-span, #signatureOutput, #proveOutput, #recoveredSecret')
        .forEach(output => { output.textContent = ''; });
});



function updateNetworkStatus() {
    const indicator = document.getElementById('networkStatus');
    if (!indicator) return;
    const label = indicator.querySelector('.network-status-label');

    if (typeof navigator.onLine !== 'boolean') {
        indicator.dataset.status = 'unknown';
        label.textContent = 'Unknown';
        indicator.title = 'This browser does not expose a reliable network status.';
        return;
    }

    if (navigator.onLine) {
        indicator.dataset.status = 'online';
        label.textContent = 'Online';
        indicator.title = 'The browser reports a network connection. This does not guarantee Internet access. Key Tools remains usable; you may choose to disconnect before handling keys.';
    } else {
        indicator.dataset.status = 'offline';
        label.textContent = 'Offline';
        indicator.title = 'The browser reports no network connection. This is a browser-level hint, not a security guarantee.';
    }
}

updateNetworkStatus();
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

// ========================
// open a section
document.querySelectorAll(".menu-item").forEach(item => {
    item.addEventListener("click", () => {
        const target = item.dataset.target;
        const toolbar = document.getElementById("keyToolsToolbar");

        // Enter one operation and update the toolbar's explicit layout state.
        const menu = document.getElementById("menu");
        const sections = document.getElementById("sections");
        if (menu) menu.hidden = true;
        if (sections) sections.hidden = false;
        const backButton = document.getElementById("menuBackButton");
        if (backButton) { backButton.disabled = false; backButton.title = "Return to Home"; }
        if (toolbar) toolbar.dataset.view = "section";

        // show sections container

        // hide all sections
        document.querySelectorAll(".section").forEach(sec => {
            sec.style.display = "none";
        });

        // show selected section
        document.getElementById(target).style.display = "flex";
    });
});

const toggleBtn = document.getElementById('expandToggle');
const section = document.getElementById('extraSection');

toggleBtn.addEventListener('click', () => {
  const opening = section.hidden;
  section.hidden = !opening;
  toggleBtn.setAttribute('aria-expanded', String(opening));
  toggleBtn.textContent = opening ? 'Hide derived details' : 'Show derived details';
});

// go back to menu
window.goBack = function() {
    const sections = document.getElementById("sections");
    const menu = document.getElementById("menu");
    if (sections) sections.hidden = true;
    if (menu) menu.hidden = false;
    const backButton = document.getElementById("menuBackButton");
    if (backButton) { backButton.disabled = true; backButton.title = "You are on Home"; }
    const toolbar = document.getElementById("keyToolsToolbar");
    if (toolbar) toolbar.dataset.view = "menu";
};

function resetIframeState() {
  // Ensure we’re on the intended page type
  const body = document.querySelector('body[data-page-type="iframe"]');
  if (!body) return;

  // Target the container
  const container = body.querySelector('main.middle-container-alt.class-sig');
  if (!container) return;

  // Select all inputs and textareas inside it
  const fields = container.querySelectorAll('input, textarea');

  fields.forEach(field => {
    switch (field.type) {
      case 'checkbox':
      case 'radio':
        field.checked = false;
        break;
      default:
        field.value = '';
    }
  });
}

function showCopiedMessage(text) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = text;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 500);
    }, 1500);
}


// Function to copy content to clipboard when clicked
function copyToClipboard(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;

  // Prefer .value if it exists, otherwise use textContent
  const text = (typeof el.value === "string") 
    ? el.value 
    : el.textContent;

  if (!text) return;

  navigator.clipboard.writeText(text)
    .then(() => {
      showCopiedMessage('Copied to clipboard');
    })
    .catch(error => {
      window.showKeyToolsMessage('Could not copy this text. Select and copy it manually.');
    });
}

// Add click event listeners for private key, public key, and signature
document.getElementById("privateKeyRegC").addEventListener("click", function() {
    copyToClipboard("privateKeyReg");
});

document.getElementById("publicKeyRegC").addEventListener("click", function() {
    copyToClipboard("publicKeyReg");
});

document.getElementById("keyPackCopy").addEventListener("click", function() {
    copyToClipboard("packedOutput");
});

document.getElementById("recoveredSecretCopy").addEventListener("click", function() {
    copyToClipboard("recoveredSecret");
});

document.getElementById("signatureOutputC").addEventListener("click", function() {
    copyToClipboard("signatureOutput");
});

document.getElementById("proveOutputC").addEventListener("click", () => {
    copyToClipboard("proveOutput");
});

// Reset button functionality
document.getElementById('resetButtonReg').addEventListener('click', () => {
    resetIframeState();
    location.reload();
});

})();

// script 2
const ec=new elliptic.ec('secp256k1');const n=ec.curve.n;const BN=ec.curve.n.constructor;

function bytesToHex(buf){return Array.from(new Uint8Array(buf)).map(x=>x.toString(16).padStart(2,"0")).join("");}
function hmacSha512(keyHex,dataHex){const k=CryptoJS.enc.Hex.parse(keyHex);const d=CryptoJS.enc.Hex.parse(dataHex);return CryptoJS.HmacSHA512(d,k).toString(CryptoJS.enc.Hex);}
function hmacSha256Hex(keyHex,dataStr){const k=CryptoJS.enc.Hex.parse(keyHex);const d=CryptoJS.enc.Utf8.parse(dataStr);return CryptoJS.HmacSHA256(d,k).toString(CryptoJS.enc.Hex);}


// Function to generate public key using elliptic curve
function generatePublicKey(privateKeyHex) {
    const curve = new elliptic.ec('secp256k1'); // Define the curve (secp256k1)
    const key = curve.keyFromPrivate(privateKeyHex, 'hex'); // Create key from private key
    const publicKey = key.getPublic('hex'); // Get the public key in hex format
    console.log("Public key generated successfully:", publicKey);
    return publicKey;
}

// Function to generate a private key
window.generateKeysReg = function() {
    // Assign values without redeclaring
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    const privateKey = Array.from(randomBytes).map(byte => byte.toString(16).padStart(2, '0')).join('');
    const publicKey = generatePublicKey(privateKey);
    document.getElementById("privateKeyReg").value = privateKey;
    document.getElementById("publicKeyReg").textContent = publicKey;
}


async function runAll() {
  window.clearKeyToolsMessage();
  try {
    window.generateKeysReg();
    await deriveFromRootHD();
    await hashRootChain();
    await window.packKeys();
    if (document.getElementById("packedOutput").textContent.trim()) {
      window.openKeyBackupDialog();
    }
  } catch (_) {
    window.showKeyToolsMessage("Key generation failed. Please try again.");
  }
}

async function deriveAll() {
  window.clearKeyToolsMessage();
  const rootPriv = document.getElementById("privateKeyReg").value.trim();

  if (!rootPriv) {
    window.showKeyToolsMessage("Enter or generate a new key pair first.");
    document.getElementById("privateKeyReg").focus();
    return;
  }
  if (!/^[0-9a-fA-F]{64}$/.test(rootPriv)) {
    window.showKeyToolsMessage("The root private key must be exactly 64 hexadecimal characters.");
    document.getElementById("privateKeyReg").focus();
    return;
  }
  try {
    ec.keyFromPrivate(rootPriv, "hex");
    await deriveFromRootHD();
    deriveRoot();
    hashRootChain();
    await window.packKeys();
    window.clearKeyToolsMessage();
  } catch (error) {
    window.showKeyToolsMessage("Could not derive keys. Check that the root private key is valid.");
  }
}

/* ROOT */
function deriveRoot(){
const rootPriv=document.getElementById("privateKeyReg").value.trim();
if(!rootPriv){window.showKeyToolsMessage("Enter a root private key before deriving keys.");return;}
const key=ec.keyFromPrivate(rootPriv);
document.getElementById("publicKeyReg").textContent=key.getPublic().encode("hex",false);
}

/* DERIVE PROFILE + CHANNEL */
function deriveFromRootHD(){
  const rootPriv=document.getElementById("privateKeyReg").value.trim();
  if (!rootPriv) { window.showKeyToolsMessage("Enter a root private key before deriving keys."); return; }

  const rootKey=ec.keyFromPrivate(rootPriv);
  const rootPub=rootKey.getPublic().encode("hex",true);

  const rootChain = hmacSha256Hex(rootPriv,"chain");

  document.getElementById("rootChainAll").textContent = rootChain;

  function derive(label){
    const labelHex = bytesToHex(
      new TextEncoder().encode(label)
    );

    const data = rootPub + labelHex;

    let tweakHex = hmacSha256Hex(rootChain, data);

    let tweak = new BN(tweakHex,16).umod(n);
    if(tweak.isZero()) tweak = tweak.addn(1);

    let childBN = rootKey.getPrivate().add(tweak).umod(n);
    if(childBN.isZero()) childBN = childBN.addn(1);

    const priv = childBN.toString(16).padStart(64,"0");
    const key = ec.keyFromPrivate(priv);

    return {
      priv: priv,
      pub: key.getPublic().encode("hex",false)
    };
  }

  const profile = derive("profile");
  const channel = derive("channel");

  document.getElementById("profilePriv").textContent = profile.priv;
  document.getElementById("profilePub").textContent = profile.pub;

  document.getElementById("channelPriv").textContent = channel.priv;
  document.getElementById("channelPub").textContent = channel.pub;
}

/* ROOT CHAIN HASH */
function hashRootChain(){
  const rootPriv = document.getElementById("privateKeyReg").value.trim();
  if (!rootPriv) { window.showKeyToolsMessage("Enter a root private key before deriving keys."); return; }

  const rootChain = hmacSha256Hex(rootPriv,"chain");

  const hash16 = CryptoJS.SHA256(
    CryptoJS.enc.Hex.parse(rootChain)
  ).toString(CryptoJS.enc.Hex).slice(0,16);

  document.getElementById("rootChainHash").textContent = hash16;
}

// ================================================
const ecP = new elliptic.ec('secp256k1');

/* ---------- HEX ---------- */

function hexToBytes(hex){
  const bytes=new Uint8Array(hex.length/2);
  for(let i=0;i<bytes.length;i++){
    bytes[i]=parseInt(hex.substr(i*2,2),16);
  }
  return bytes;
}

function bytesToHex(bytes){
  return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
}

/* ---------- BASE58 ---------- */

const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesToBase58(bytes){
  let num = BigInt("0x" + bytesToHex(bytes));
  let out = "";

  while(num > 0n){
    const mod = num % 58n;
    num /= 58n;
    out = alphabet[Number(mod)] + out;
  }

  for(let i=0;i<bytes.length && bytes[i]===0;i++){
    out="1"+out;
  }

  return out || "1";
}

function base58ToBytes(str){
  str=str.replace(/-/g,"");

  let num=0n;

  for(const c of str){
    const val=alphabet.indexOf(c);
    if(val===-1) throw new Error("Invalid Base58");
    num=num*58n+BigInt(val);
  }

  let hex=num.toString(16);
  if(hex.length%2) hex="0"+hex;

  let bytes=hexToBytes(hex);

  let leading=0;
  for(const c of str){
    if(c==="1") leading++;
    else break;
  }

  if(leading>0){
    const out=new Uint8Array(leading+bytes.length);
    out.set(bytes,leading);
    return out;
  }

  return bytes;
}

/* ---------- FORMAT ---------- */

function addSeparators(str,size=10){
  return str.match(new RegExp(`.{1,${size}}`,'g')).join("-");
}

/* ---------- CHECKSUM ---------- */

async function checksum4(bytes){
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return new Uint8Array(hash).slice(0,4);
}

/* ---------- PUBKEY ---------- */

function compressPub(hex){
  return ecP.keyFromPublic(hex,'hex').getPublic(true,'hex');
}

function decompressPub(hex){
  try{
    return ecP.keyFromPublic(hex,'hex').getPublic(false,'hex');
  }catch(e){
    throw new Error("Invalid compressed public key");
  }
}

/* ---------- PACK ---------- */

window.packKeys = async function(){

  const rootChainHash = document.getElementById("rootChainHash").textContent.trim();
  const profilePub = document.getElementById("profilePub").textContent.trim();
  const channelPub = document.getElementById("channelPub").textContent.trim();

  if(!rootChainHash || rootChainHash.length !== 16){
    window.showKeyToolsMessage("The root chain hash is invalid.");
    return;
  }

  const version = new Uint8Array([1]);

  const parts = [
    version,
    hexToBytes(rootChainHash),
    hexToBytes(compressPub(profilePub)),
    hexToBytes(compressPub(channelPub))
  ];

  const total=parts.reduce((s,a)=>s+a.length,0);
  const buffer=new Uint8Array(total);

  let offset=0;
  for(const p of parts){
    buffer.set(p,offset);
    offset+=p.length;
  }

  const cs=await checksum4(buffer);

  const final=new Uint8Array(buffer.length+4);
  final.set(buffer,0);
  final.set(cs,buffer.length);

  document.getElementById("packedOutput").textContent =
    addSeparators(bytesToBase58(final),10);
};

window.signDeleteChallenge = function () {

    const privateKey = document.getElementById("privateRoot").value.trim();
    const challenge = document.getElementById("challengeChild").value.trim();

    if (!privateKey || !challenge) {
        document.getElementById("errorMsg").style.display = "block";
        document.getElementById("signedProve").style.display = "none";
        return;
    }

    try {

        const ec = new elliptic.ec("secp256k1");
        const key = ec.keyFromPrivate(privateKey, "hex");

        // Root chain is derived exactly the same way as registration
        const rootChain = hmacSha256Hex(privateKey, "chain");

        const message = JSON.stringify({
            action: "DELETE_ACCOUNT",
            challenge,
            rootChain
        });

        const hash = CryptoJS.SHA256(message);

        const signature = key.sign(hash.toString(CryptoJS.enc.Hex));

        const r = signature.r.toString("hex").padStart(64, "0");
        const s = signature.s.toString("hex").padStart(64, "0");

        const signatureHex = r + s;

        document.getElementById("proveOutput").textContent = signatureHex;
        document.getElementById("signedProve").style.display = "block";
        document.getElementById("errorMsg").style.display = "none";

    } catch (err) {

        console.error(err);

        document.getElementById("signedProve").style.display = "none";
        document.getElementById("errorMsg").style.display = "block";
    }
};


/* Explicit user-triggered key backup export. Local-only; no network transfer. */
function collectKeyBackup() {
    const read = (id) => {
        const node = document.getElementById(id);
        return node ? (("value" in node ? node.value : node.textContent) || "").trim() : "";
    };
    const rootPrivate = read("privateKeyReg");
    if (!rootPrivate) {
        window.showKeyToolsMessage("There is no root private key to export. Generate or enter a key first.");
        return null;
    }
    if (!/^[0-9a-fA-F]{64}$/.test(rootPrivate)) {
        window.showKeyToolsMessage("The root private key must be exactly 64 hexadecimal characters.");
        return null;
    }
    try { new elliptic.ec("secp256k1").keyFromPrivate(rootPrivate, "hex"); }
    catch (_) {
        window.showKeyToolsMessage("The root private key is outside the valid secp256k1 range.");
        return null;
    }
    const backup = {
        format: "key-tools-backup",
        version: 1,
        createdAt: new Date().toISOString(),
        warning: "Contains sensitive private keys. Store securely and never share.",
        keys: {
            rootPrivateKey: rootPrivate,
            rootPublicKey: read("publicKeyReg"),
            packedKeys: read("packedOutput"),
            profilePrivateKey: read("profilePriv"),
            profilePublicKey: read("profilePub"),
            channelPrivateKey: read("channelPriv"),
            channelPublicKey: read("channelPub"),
            rootChain: read("rootChainAll"),
            rootChainHash: read("rootChainHash")
        }
    };
    if (!backup.keys.rootPublicKey || !backup.keys.packedKeys) {
        window.showKeyToolsMessage("Generate and derive keys before exporting a complete backup.");
        return null;
    }
    return backup;
}

window.exportKeyBackup = function() {
    window.clearKeyToolsMessage();
    const backup = collectKeyBackup();
    if (!backup) return;
    const blob = new Blob([JSON.stringify(backup, null, 2)], {type:"application/json;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "key-tools-backup-" + new Date().toISOString().slice(0,10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    window.showKeyToolsMessage("Backup downloaded. It contains private keys; store it securely.", "success");
};

window.printKeyBackup = function() {
    window.clearKeyToolsMessage();
    const backup = collectKeyBackup();
    if (!backup) return;
    const panel = document.getElementById("keyBackupPrint");
    if (!panel) {
        window.showKeyToolsMessage("The print document area is missing. Reload the application.");
        return;
    }
    panel.replaceChildren();
    const heading = document.createElement("h1");
    heading.textContent = "Key Tools — Key Backup";
    panel.appendChild(heading);
    const warning = document.createElement("p");
    warning.className = "print-warning";
    warning.textContent = "CONFIDENTIAL — This document contains private keys. Keep it secure and never share it.";
    panel.appendChild(warning);
    const created = document.createElement("p");
    created.textContent = "Created: " + backup.createdAt;
    panel.appendChild(created);
    const labels = [
        ["Root Private Key", backup.keys.rootPrivateKey],
        ["Root Public Key", backup.keys.rootPublicKey],
        ["Packed Keys", backup.keys.packedKeys],
        ["Profile Private Key", backup.keys.profilePrivateKey],
        ["Profile Public Key", backup.keys.profilePublicKey],
        ["Channel Private Key", backup.keys.channelPrivateKey],
        ["Channel Public Key", backup.keys.channelPublicKey],
        ["Root Chain", backup.keys.rootChain],
        ["Root Chain Hash", backup.keys.rootChainHash]
    ];
    labels.forEach(([label, value]) => {
        if (!value) return;
        const section = document.createElement("section");
        const title = document.createElement("h2");
        title.textContent = label;
        const content = document.createElement("pre");
        content.textContent = value;
        section.append(title, content);
        panel.appendChild(section);
    });
    window.print();
};


/* In-app backup reminder. Only show after successfully generating keys or when requested. */
let backupDialogPreviousFocus = null;
window.closeKeyBackupDialog = function() {
    const layer = document.getElementById("keyBackupDialog");
    if (!layer || layer.hidden) return;
    layer.hidden = true;
    if (backupDialogPreviousFocus && backupDialogPreviousFocus.isConnected) {
        backupDialogPreviousFocus.focus();
    }
    backupDialogPreviousFocus = null;
};
window.openKeyBackupDialog = function() {
    // Validate before opening so no empty or incomplete backup is offered.
    const backup = collectKeyBackup();
    if (!backup) return;
    const layer = document.getElementById("keyBackupDialog");
    if (!layer) return;
    backupDialogPreviousFocus = document.activeElement;
    layer.hidden = false;
    document.getElementById("backupDownloadAction").focus();
};
document.getElementById("backupDownloadAction").addEventListener("click", () => {
    window.exportKeyBackup();
    window.closeKeyBackupDialog();
});
document.getElementById("backupPrintAction").addEventListener("click", () => {
    window.printKeyBackup();
    window.closeKeyBackupDialog();
});
document.getElementById("backupCloseAction").addEventListener("click", window.closeKeyBackupDialog);
document.getElementById("keyBackupDialog").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        event.preventDefault();
        window.closeKeyBackupDialog();
    }
    if (event.key !== "Tab") return;
    const buttons = [...document.querySelectorAll("#keyBackupDialog button:not(:disabled)")];
    if (!buttons.length) return;
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
});
