// class json-fields
// <div class="tab-row-btn">
// <label for="jsonFile" id="jsonUploadButton">Load File</label>
// <input type="file" id="jsonFile" accept=".json">
// </div>

let records = [];
let targetID = "";
let currentProperty = "";

const container = document.querySelector(".json-fields");

const overlay = document.createElement("div");
overlay.id = "searchOverlay";
overlay.innerHTML = `
    <div id="searchPanel">
        <div class="searchToolbar">
            <select id="jsonType">
                <option value="">Select property</option>
            </select>
            <input type="search" id="searchBox" placeholder="Search records..." autocomplete="off">
            <button type="button" id="closeSearch">Close</button>
        </div>
        <div id="searchResults"></div>
    </div>
`;
container.appendChild(overlay);

const jsonType = overlay.querySelector("#jsonType");
const searchBox = overlay.querySelector("#searchBox");
const searchResults = overlay.querySelector("#searchResults");
const closeButton = overlay.querySelector("#closeSearch");

const css = document.createElement("style");
css.textContent = `
#searchOverlay {
    display: none;
    position: fixed;
    inset: 0;
    z-index: 99999;
    padding: 20px;
    background: rgba(0,0,0,.45);
    box-sizing: border-box;
    justify-content: center;
    align-items: center;
}
#searchPanel {
    width: 100%;
    max-width: 1000px;
    height: 90%;
    padding: 20px;
    background: #fff;
    border: 1px solid #ccc;
    border-radius: 8px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
}
.searchToolbar {
    display: grid;
    grid-template-columns: 200px minmax(0,1fr) 80px;
    gap: 10px;
    margin-bottom: 16px;
}
.searchToolbar select,
.searchToolbar input,
.searchToolbar button {
    height: 42px;
    box-sizing: border-box;
    border: 1px solid #bbb;
    border-radius: 5px;
    font: inherit;
    font-size: 14px;
}
.searchToolbar select,
.searchToolbar input {
    width: 100%;
    min-width: 0;
    padding: 0 12px;
    background: #fff;
    color: #333;
}
.searchToolbar button {
    background: #eee;
    color: #333;
    cursor: pointer;
}
.searchToolbar button:hover {
    background: #ddd;
}
#searchResults {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    border-top: 1px solid #ccc;
    padding-top: 4px;
}
.json-result {
    padding: 12px;
    border-bottom: 1px solid #ddd;
    cursor: pointer;
}
.json-result:hover {
    background: #f5f5f5;
}
.json-result strong {
    display: block;
    color: #333;
    font-size: 14px;
}
.json-result small {
    display: block;
    color: #666;
    margin-top: 5px;
    overflow-wrap: anywhere;
}
#jsonLoadButton {
    display: none;
    padding: 6px 14px;
    border: 1px solid #aaa;
    border-radius: 5px;
    background: #eee;
    color: #333;
    cursor: pointer;
    margin-top: 4px;
}
#jsonLoadButton:hover {
    background: #ddd;
}
/* The file chooser and its toolbar button are styled only in assets/styles.css. */
#jsonFile {
    display: none;
}
@media(max-width:600px) {
    #searchOverlay {
        padding: 10px;
    }
    #searchPanel {
        height: 95%;
        padding: 12px;
    }
    .searchToolbar {
        grid-template-columns: minmax(0,1fr) 80px;
        gap: 8px;
    }
    .searchToolbar select,
    .searchToolbar input {
        grid-column: 1 / -1;
    }
}
`;
document.head.appendChild(css);

// FILE UPLOAD BUTTON

const fileInput = document.getElementById("jsonFile");
const uploadButton = document.getElementById("jsonUploadButton");

fileInput.addEventListener("change", function() {
    const file = this.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data === null || typeof data !== "object") {
                throw new Error("JSON root must be an object or array");
            }

            // Accept both arrays of records and a standalone exported backup.
            // Flatten each leaf into a searchable path (e.g. keys.rootPrivateKey).
            const source = Array.isArray(data) ? data : [data];
            records = source.map((record, index) => ({
                title: record && typeof record === "object" && !Array.isArray(record)
                    ? String(record.name || record.id || "Record " + (index + 1))
                    : "Record " + (index + 1),
                values: flattenJsonLeaves(record)
            }));
            buildProperties();
            uploadButton.textContent = "File Loaded";
        } catch(error) {
            records = [];
            buildProperties();
            uploadButton.textContent = "Load File";
            console.error("JSON loading failed:", error.message);
        }
    };

    reader.onerror = function() {
        records = [];
        uploadButton.textContent = "Load File";
        console.error("Could not read JSON file.");
    };

    reader.readAsText(file);
});

// INDEX PRIMITIVE VALUES AT ANY NESTING DEPTH.
// Dot-separated paths represent nested objects; [index] represents array positions.
// This preserves the exported backup format without converting it or changing keys.
function flattenJsonLeaves(root) {
    const result = Object.create(null);
    const visit = (value, path, depth) => {
        if (depth > 24) return; // Bound recursion for unusually deep untrusted files.
        if (value === null || typeof value !== "object") {
            if (path) result[path] = value === null ? "null" : String(value);
            return;
        }
        const entries = Object.entries(value);
        for (const [key, child] of entries) {
            const childPath = Array.isArray(value)
                ? path + "[" + key + "]"
                : path ? path + "." + key : key;
            visit(child, childPath, depth + 1);
        }
    };
    visit(root, "", 0);
    return result;
}

// DETECT JSON PROPERTIES
function buildProperties() {
    const properties = new Set();
    records.forEach(record => {
        Object.keys(record.values).forEach(path => properties.add(path));
    });
    jsonType.replaceChildren(new Option("Select property", ""));
    [...properties].sort().forEach(path => jsonType.add(new Option(path, path)));
}

// LOAD BUTTON

const loadButton = document.createElement("button");
loadButton.type = "button";
loadButton.id = "jsonLoadButton";
loadButton.textContent = "Load";

// SHOW LOAD BUTTON

document.addEventListener("focusin", function(e) {
    const field = e.target;

    if (!field.matches(".json-fields input:not(#searchBox), .json-fields textarea")) return;
    if (overlay.contains(field) || !records.length) return;

    if (!field.id) {
        field.id = "jsonField_" + Date.now() + "_" + Math.random().toString(36).slice(2,7);
    }

    targetID = field.id;
    loadButton.dataset.target = field.id;

    field.insertAdjacentElement("afterend", loadButton);
    loadButton.style.display = "inline-block";
});

// HIDE LOAD BUTTON

document.addEventListener("focusout", function() {
    setTimeout(() => {
        const active = document.activeElement;

        if (
            active !== loadButton &&
            !overlay.contains(active) &&
            !active.matches(".json-fields input:not(#searchBox), .json-fields textarea")
        ) {
            loadButton.style.display = "none";
        }
    }, 150);
});

// OPEN SEARCH

loadButton.addEventListener("click", function() {
    if (!records.length) return;

    targetID = this.dataset.target;

    const target = document.getElementById(targetID);
    if (!target) return;

    currentProperty = target.dataset.json || "";
    jsonType.value = currentProperty;
    searchBox.value = "";

    overlay.style.display = "flex";
    displayResults("");
    searchBox.focus();
});

// PROPERTY SELECTION

jsonType.addEventListener("change", function() {
    currentProperty = this.value;
    displayResults(searchBox.value);
});

// SEARCH INPUT

searchBox.addEventListener("input", function() {
    displayResults(this.value);
});

// DISPLAY RESULTS

function displayResults(query) {
    searchResults.replaceChildren();

    if (!currentProperty) {
        searchResults.textContent = "Select a JSON property.";
        return;
    }

    query = query.toLowerCase().trim();

    const matches = records.filter(record => {
        const value = record.values[currentProperty];
        return value !== undefined &&
            (value.toLowerCase().includes(query) ||
             record.title.toLowerCase().includes(query));
    });

    matches.slice(0, 200).forEach(record => {
        const item = document.createElement("div");
        item.className = "json-result";

        const title = document.createElement("strong");
        title.textContent = record.title;

        const detail = document.createElement("small");
        detail.textContent = record.values[currentProperty];

        item.append(title, detail);

        item.addEventListener("click", function() {
            insertValue(record.values[currentProperty]);
        });

        searchResults.appendChild(item);
    });

    if (!matches.length) {
        searchResults.textContent = "No matching records found.";
    }
}

// INSERT VALUE

function insertValue(value) {
    const target = document.getElementById(targetID);

    if (!target || value === undefined || value === null) return;

    target.value = String(value);

    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));

    closeSearch();
    target.focus();
}

// CLOSE SEARCH

function closeSearch() {
    overlay.style.display = "none";
}

closeButton.addEventListener("click", closeSearch);

overlay.addEventListener("click", function(e) {
    if (e.target === overlay) closeSearch();
});

document.addEventListener("keydown", function(e) {
    if (e.key === "Escape") closeSearch();
});
