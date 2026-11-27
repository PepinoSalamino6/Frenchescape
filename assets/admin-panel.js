(() => {
  "use strict";

  const VERSION = "1.3.0";
  const SETTINGS_KEY = "frenchescape.admin.settings.v1";
  const PRESETS_KEY = "frenchescape.admin.presets.v1";
  const FIREBASE_API_KEY = "AIzaSyDMglWL53kxMw22Nx7x1TRQCFXGL5GkUV4";
  const DB_ROOT = "https://francais-escaperoom-default-rtdb.europe-west1.firebasedatabase.app";
  const state = window.__FRENCHESCAPE_TEST_STATE__ ||
    (window.__FRENCHESCAPE_TEST_STATE__ = { noclip: false, speed: 1 });

  const COSMETICS = [
    "suit_archive_default", "headgear_none", "flash_halogen_default", "trail_none",
    "headgear_croissant", "suit_boulanger", "flash_butter_glow", "trail_crumbs",
    "headgear_beret", "suit_professeur", "flash_chalk_uv", "trail_chalk_dust",
    "headgear_headlamp", "suit_medic", "flash_ruby_ir", "trail_crimson_mist",
    "headgear_gasmask", "suit_hazmat", "flash_cyan_arc", "trail_emf_sparks",
    "headgear_crown", "suit_warden_hunter", "flash_solar_flare", "trail_gilded_embers"
  ];

  const readJSON = (key, fallback) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  };
  const writeJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  let settings = readJSON(SETTINGS_KEY, { hotkey: "F9", noDeath: false, infiniteStamina: false });
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) settings = {};
  if (!settings.hotkey || typeof settings.hotkey !== "string") settings.hotkey = "F9";
  settings.noDeath = !!settings.noDeath;
  settings.infiniteStamina = !!settings.infiniteStamina;
  let presets = readJSON(PRESETS_KEY, []);
  if (!Array.isArray(presets)) presets = [];
  let awaitingHotkey = false;
  let currentSnapshot = null;
  let currentRoom = null;
  let selectedPlayerId = "";
  let manualSelfId = "";
  let selectedProfile = null;
  let panelOpen = false;
  let auth = null;
  let busy = false;
  let protectionTimer = null;
  let protectionInFlight = false;
  let lastRoomPoll = 0;
  let lastMessage = "";

  function keyLabel(code) {
    if (code === "Space") return "Spatie";
    if (code.startsWith("Key")) return code.slice(3);
    if (code.startsWith("Digit")) return code.slice(5);
    if (code.startsWith("Numpad")) return `Num ${code.slice(6)}`;
    return code;
  }
  function saveSettings() { return writeJSON(SETTINGS_KEY, settings); }
  function savePresets() { return writeJSON(PRESETS_KEY, presets); }
  function cleanRoomCode(value) { return String(value || "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4); }
  function cleanCloudCode(value) {
    const s = String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (/^BW-[A-Z2-9]{6}$/.test(s)) return s;
    const compact = s.replace(/-/g, "");
    if (/^BW[A-Z2-9]{6}$/.test(compact)) return `BW-${compact.slice(2)}`;
    if (/^[A-Z2-9]{6}$/.test(compact)) return `BW-${compact}`;
    return null;
  }
  function safeText(value) { return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }
  function setMessage(text, kind = "info") {
    lastMessage = text;
    const box = $("#fe-message");
    if (box) { box.textContent = text; box.dataset.kind = kind; }
  }
  function setBusy(value) {
    busy = !!value;
    panel.querySelectorAll("button[data-db-action]").forEach(button => {
      button.disabled = busy || button.dataset.locked === "true";
    });
  }
  function api() { return window.__FRENCHESCAPE_TEST_API__ || null; }
  function getLiveSnapshot() {
    try { return api()?.getSnapshot?.() || null; } catch { return null; }
  }

  async function signIn() {
    if (auth?.idToken && auth.expiresAt > Date.now() + 60000) return auth.idToken;
    if (auth?.refreshToken) {
      const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: auth.refreshToken });
      const refreshed = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body
      });
      const data = await refreshed.json().catch(() => ({}));
      if (refreshed.ok && data.id_token) {
        auth = { idToken: data.id_token, refreshToken: data.refresh_token || auth.refreshToken,
          expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
        return auth.idToken;
      }
      auth = null;
    }
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.idToken) {
      const reason = data.error?.message || `HTTP ${response.status}`;
      throw new Error(`Firebase anonieme login mislukt: ${reason}.`);
    }
    auth = { idToken: data.idToken, refreshToken: data.refreshToken,
      expiresAt: Date.now() + (Number(data.expiresIn) || 3600) * 1000 };
    return auth.idToken;
  }

  async function dbRequest(path, method = "GET", body = undefined) {
    const token = await signIn();
    const url = `${DB_ROOT}/${String(path).split("/").map(encodeURIComponent).join("/")}.json?auth=${encodeURIComponent(token)}`;
    const response = await fetch(url, {
      method,
      cache: "no-store",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const reason = typeof data?.error === "string" ? data.error : `HTTP ${response.status}`;
      if (/permission_denied|permission denied/i.test(reason)) {
        throw new Error("Firebase weigert deze actie (PERMISSION_DENIED). De databasebeveiligingsregels laten deze anonieme adminclient niet schrijven.");
      }
      throw new Error(`Firebase-fout: ${reason}`);
    }
    return data;
  }
  async function dbPatch(path, value) { return dbRequest(path, "PATCH", value); }
  async function dbGet(path) { return dbRequest(path, "GET"); }

  const badge = document.createElement("div");
  badge.id = "fe-version-badge";
  badge.textContent = `Admin ${VERSION}`;
  badge.setAttribute("aria-label", `Frenchescape Admin ${VERSION}`);
  document.body.appendChild(badge);

  const panel = document.createElement("aside");
  panel.id = "frenchescape-admin-panel";
  panel.setAttribute("aria-label", "Frenchescape Admin Panel");
  panel.hidden = true;
  panel.innerHTML = `
    <header class="fe-panel-head">
      <div><div class="fe-eyebrow">FRENCHESCAPE · OWNER TOOLS</div>
        <div class="fe-title">Admin Panel <span class="fe-shortcut" id="fe-shortcut-label">F9</span></div>
        <div class="fe-room" id="fe-room">Geen actieve kamer verbonden</div></div>
      <button class="fe-close" id="fe-hide" type="button" title="Sluiten">×</button>
    </header>
    <nav class="fe-tabs" aria-label="Admin categorieën">
      <button class="active" data-tab="overview">Overzicht</button><button data-tab="players">Spelers</button>
      <button data-tab="match">Match</button><button data-tab="profile">Profiel</button><button data-tab="presets">Presets</button>
    </nav>
    <div class="fe-panel-body">
      <div class="fe-message" id="fe-message" role="status" aria-live="polite">Admin Panel ${VERSION} geladen. Maak/join een kamer en verbind met Firebase.</div>
      <div class="fe-tab-page active" data-page="overview">
        <div class="fe-card">
          <div class="fe-section-title">Kamerverbinding</div>
          <div class="fe-inline"><input id="fe-room-code" class="fe-text-input" maxlength="4" placeholder="KAMERCODE" autocomplete="off"><button id="fe-connect" class="fe-secondary" data-db-action>Verbinden</button></div>
          <div id="fe-room-meta" class="fe-muted">Geen kamer geladen.</div>
          <label for="fe-self-id">Jouw speler in deze lobby</label><select id="fe-self-id"><option value="">Automatisch via game-bridge</option></select>
          <div class="fe-host-note" id="fe-host-note">Maak of join een kamer. Adminacties zijn alleen beschikbaar wanneer jouw speler de host van deze kamer is.</div>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Lokale movement cheats</div>
          <label class="fe-toggle-row"><span><strong>Noclip</strong><small>Door muren bewegen · alleen jouw client</small></span><input id="fe-noclip" type="checkbox"></label>
          <div class="fe-control"><div class="fe-label-row"><label for="fe-speed">Bewegingssnelheid</label><strong id="fe-speed-value">1×</strong></div><input id="fe-speed" type="range" min="1" max="10" step="1" value="1"><div class="fe-range-labels"><span>1×</span><span>10×</span></div></div>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Overleving (eigen speler)</div>
          <label class="fe-toggle-row"><span><strong>No Death / revive shield</strong><small>Ververst het bestaande revive-event; survivor-only</small></span><input id="fe-nodeath" type="checkbox"></label>
          <label class="fe-toggle-row"><span><strong>Infinite Stamina</strong><small>Gebruikt de bestaande “Tweede Adem”-eventactie</small></span><input id="fe-infinite-stamina" type="checkbox"></label>
          <p class="fe-helper">Deze toggles sturen periodiek een bestaand revive-event naar jouw eigen speler. Je krijgt herhaaldelijk een revive-melding/geluid. Werkt alleen wanneer Firebase schrijven toestaat en je survivor bent.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Teleport</div>
          <label for="fe-target">Teleport jouw avatar naar een speler</label>
          <select id="fe-target"><option value="">Geen spelers geladen</option></select>
          <button id="fe-teleport" class="fe-action" type="button">Teleporteer naar geselecteerde speler</button>
          <p class="fe-helper">Gebruikt de bestaande game-bridge. De andere speler wordt niet verplaatst.</p>
        </div>
      </div>

      <div class="fe-tab-page" data-page="players">
        <div class="fe-card">
          <div class="fe-section-title">Spelers & teams <span id="fe-count" class="fe-pill">0</span></div>
          <div class="fe-team-summary" id="fe-team-summary">Warden: — · Vluchters: —</div>
          <ul id="fe-players" class="fe-players"><li class="fe-empty">Nog geen spelers geladen.</li></ul>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Geselecteerde speler</div>
          <div id="fe-selected-info" class="fe-muted">Selecteer een speler in de lijst.</div>
          <div class="fe-button-grid"><button id="fe-teleport-selected" class="fe-secondary" data-db-action>Teleport naar speler</button><button id="fe-down" class="fe-secondary fe-danger" data-db-action>Down / “freeze”</button><button id="fe-reset-player" class="fe-secondary" data-db-action>Revive / reset</button><button id="fe-make-monster" class="fe-secondary" data-db-action>Maak Warden</button><button id="fe-make-survivor" class="fe-secondary" data-db-action>Maak vluchter</button></div>
          <p class="fe-helper fe-danger-text">Down is geen echte bewegingsfreeze: de game zet de survivor in de neergehaalde toestand met een bleed-out timer. Gebruik Revive/Reset meteen om terug te zetten.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Live volgen (admin tracker)</div>
          <select id="fe-track-target"><option value="">Selecteer speler om te volgen</option></select>
          <div id="fe-track-position" class="fe-track-position">Geen speler geselecteerd.</div>
          <p class="fe-helper">Toont live coördinaten in dit paneel. Dit verplaatst de gamecamera niet en is dus geen echte Spectate-camera.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Jouw teamrol</div>
          <div class="fe-button-grid"><button id="fe-become-monster" class="fe-secondary" data-db-action>Ik word Warden</button><button id="fe-become-survivor" class="fe-secondary" data-db-action>Ik word vluchter</button></div>
          <p class="fe-helper">In Versus kan dit de huidige Warden vervangen; die speler wordt dan vluchter. De game heeft twee rollen, geen vrije teamlijst.</p>
        </div>
      </div>

      <div class="fe-tab-page" data-page="match">
        <div class="fe-card">
          <div class="fe-section-title">Franse oefening</div>
          <button id="fe-skip-french" class="fe-action" data-db-action>Franse grammatica-puzzel overslaan</button>
          <p class="fe-helper">Markeert de bestaande seal “grammar” als opgelost. Dit werkt alleen in een kamer met subject “french”; het is geen algemene oefening-/puntenhistoriek.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Matchbesturing</div>
          <button id="fe-force-start" class="fe-action" data-db-action>Force Start</button>
          <div class="fe-divider"></div>
          <label for="fe-end-outcome">Force End resultaat</label>
          <select id="fe-end-outcome"><option value="victory">Vluchters / team winnen</option><option value="gameover">Warden wint / game over</option></select>
          <button id="fe-force-end" class="fe-secondary fe-wide" data-db-action>Force End met gekozen resultaat</button>
          <button id="fe-force-win" class="fe-danger-button" data-db-action>Force Win (jouw huidige rol wint)</button>
          <p class="fe-helper">In Versus wint de Warden via “gameover” en winnen de vluchters via “victory”. In Co-op wordt “victory” gezet.</p>
        </div>
      </div>

      <div class="fe-tab-page" data-page="profile">
        <div class="fe-card">
          <div class="fe-section-title">Cloud profiel</div>
          <label for="fe-cloud-code">Cloud Code (jouw code of een andere speler)</label>
          <div class="fe-inline"><input id="fe-cloud-code" class="fe-text-input" maxlength="9" placeholder="BW-XXXXXX" autocomplete="off"><button id="fe-profile-load" class="fe-secondary" data-db-action>Laden</button></div>
          <div id="fe-profile-info" class="fe-profile-info">Geen profiel geladen.</div>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Currency / Ducats aanpassen</div>
          <label for="fe-ducats">Nieuw saldo</label><input id="fe-ducats" class="fe-text-input" type="number" min="0" max="99999999" step="1" value="25">
          <div class="fe-button-grid"><button id="fe-currency-set" class="fe-secondary" data-db-action>Saldo instellen</button><button id="fe-currency-add" class="fe-secondary" data-db-action>Bedrag toevoegen</button></div>
          <p class="fe-helper">“Bedrag toevoegen” gebruikt het ingevulde bedrag als verhoging. De huidige profile-gegevens worden verder behouden.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Cosmetics</div>
          <button id="fe-unlock-all" class="fe-action" data-db-action>Unlock All Cosmetics</button>
          <p class="fe-helper">Voegt alle 24 cosmetic-ID's uit de huidige gamecatalogus toe aan unlockedIds. Bestaande unlocks blijven behouden.</p>
        </div>
      </div>

      <div class="fe-tab-page" data-page="presets">
        <div class="fe-card">
          <div class="fe-section-title">Sneltoets</div>
          <div class="fe-setting-row"><span><strong>Open/sluit panel</strong><small>Standaard F9</small></span><button id="fe-hotkey" class="fe-secondary">F9 wijzigen</button></div>
          <button id="fe-hotkey-reset" class="fe-link" type="button">Herstel F9</button>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Presets</div>
          <input id="fe-preset-name" class="fe-text-input" maxlength="32" placeholder="Naam van preset…" autocomplete="off">
          <button id="fe-preset-save" class="fe-action">Bewaar huidige instellingen</button>
          <select id="fe-preset-list" aria-label="Opgeslagen presets"><option value="">Geen opgeslagen presets</option></select>
          <div class="fe-button-grid"><button id="fe-preset-apply" class="fe-secondary" disabled>Toepassen</button><button id="fe-preset-delete" class="fe-secondary fe-danger" disabled>Verwijderen</button></div>
          <p class="fe-helper">Presets worden lokaal in deze browser opgeslagen: noclip, snelheid, no death, infinite stamina en sneltoets. Ze wijzigen de game/database niet.</p>
        </div>
        <div class="fe-card"><div class="fe-section-title">Over deze versie</div><p class="fe-helper">Deze overlay gebruikt de bestaande Frenchescape test-bridge en Firebase Realtime Database. De GitHub-pagina is een aparte build; de originele gamebundel wordt niet aangepast.</p></div>
      </div>

      <div class="fe-security-note"><strong>Let op met publicatie:</strong> deze GitHub Pages-pagina is openbaar. De hostcontrole in dit paneel is alleen een client-side check, geen echte beveiligingslaag. Als de Firebase-regels anonieme writes toelaten, kunnen andere bezoekers de adminacties mogelijk ook uitvoeren. Zet dit niet publiek online zonder server-side ownerautorisatie.</div>
    </div>`;
  document.body.appendChild(panel);

  const $ = selector => panel.querySelector(selector);
  const roomCodeInput = $("#fe-room-code");
  const targetSelect = $("#fe-target");
  const trackSelect = $("#fe-track-target");
  const playerList = $("#fe-players");
  const playerCount = $("#fe-count");
  const shortcutLabel = $("#fe-shortcut-label");
  const hotkeyButton = $("#fe-hotkey");
  const presetList = $("#fe-preset-list");

  function switchTab(name) {
    panel.querySelectorAll(".fe-tabs button").forEach(button => button.classList.toggle("active", button.dataset.tab === name));
    panel.querySelectorAll(".fe-tab-page").forEach(page => page.classList.toggle("active", page.dataset.page === name));
  }
  panel.querySelectorAll(".fe-tabs button").forEach(button => button.addEventListener("click", () => switchTab(button.dataset.tab)));

  function currentPlayer() {
    const id = selfPlayerId();
    return currentRoom?.players?.[id] || null;
  }
  function selfPlayerId() {
    if (currentSnapshot?.roomCode === currentRoom?.code && currentSnapshot?.playerId) return currentSnapshot.playerId;
    return manualSelfId || "";
  }
  function isHost() {
    const id = selfPlayerId();
    return !!(id && currentRoom?.hostId === id);
  }
  function requireHost() {
    if (!currentRoom) throw new Error("Verbind eerst met een kamer.");
    if (!selfPlayerId()) throw new Error("Selecteer eerst jouw eigen speler in de kamer.");
    if (!isHost()) throw new Error("Deze kameractie is alleen beschikbaar voor de host van de kamer.");
  }
  function requireVersus() {
    requireHost();
    if (currentRoom.gameMode !== "versus") throw new Error("Deze actie werkt alleen in de Versus-gamemode.");
  }
  function targetPlayer() {
    const id = selectedPlayerId || targetSelect.value;
    if (!id) throw new Error("Selecteer eerst een speler.");
    const player = currentRoom?.players?.[id];
    if (!player) throw new Error("Deze speler zit niet meer in de kamer.");
    return { id, player };
  }
  function updateHostUI() {
    const hostNote = $("#fe-host-note");
    if (!currentRoom) hostNote.textContent = "Verbind met een kamer. Selecteer daarna jouw eigen speler om de host te herkennen.";
    else if (currentSnapshot?.roomCode === currentRoom.code && currentSnapshot?.playerId) hostNote.textContent = isHost() ? "Host bevestigd via de actieve game-bridge. Room-acties zijn beschikbaar als Firebase writes toestaat." : "Je actieve speler is geen host van deze kamer.";
    else if (!selfPlayerId()) hostNote.textContent = "In de lobby is de game-bridge nog niet actief. Selecteer jouw eigen speler in de lijst hieronder.";
    else if (isHost()) hostNote.textContent = "De geselecteerde speler is de room-host. Dit is alleen een UI-controle, geen echte ownerbeveiliging.";
    else hostNote.textContent = "De geselecteerde speler is geen host. Room-acties blijven uitgeschakeld.";
    panel.querySelectorAll("button[data-db-action]").forEach(button => {
      const key = button.id;
      const alwaysAllowed = ["fe-connect", "fe-profile-load"].includes(key);
      let allowed = !!currentRoom && isHost();
      if (key === "fe-profile-load") allowed = true;
      if (key === "fe-connect") allowed = true;
      if (["fe-become-monster", "fe-become-survivor", "fe-make-monster", "fe-make-survivor"].includes(key)) allowed = allowed && currentRoom?.gameMode === "versus";
      if (key === "fe-skip-french") allowed = allowed && currentRoom?.subject === "french";
      if (key === "fe-force-start") allowed = allowed && currentRoom?.status === "lobby";
      if (["fe-down", "fe-reset-player", "fe-make-monster", "fe-make-survivor", "fe-teleport-selected"].includes(key)) allowed = allowed && !!selectedPlayerId;
      if (["fe-currency-set", "fe-currency-add", "fe-unlock-all"].includes(key)) allowed = allowed && !!selectedProfile;
      if (["fe-force-end", "fe-force-win"].includes(key)) allowed = allowed && ["playing", "paused"].includes(currentRoom?.status);
      button.dataset.locked = String(!allowed);
      if (!busy) button.disabled = !allowed;
    });
    $("#fe-teleport").disabled = !isHost() || !api() || !currentSnapshot?.active || currentSnapshot.roomCode !== currentRoom?.code || !targetSelect.value;
    const localAllowed = !!currentRoom && isHost();
    $("#fe-noclip").disabled = !localAllowed;
    $("#fe-speed").disabled = !localAllowed;
    $("#fe-nodeath").disabled = !localAllowed;
    $("#fe-infinite-stamina").disabled = !localAllowed;
  }

  function renderPlayerSelect(select, selectedValue) {
    const players = Object.entries(currentRoom?.players || {}).map(([id, p]) => ({ id, ...p }));
    select.replaceChildren();
    const first = document.createElement("option");
    first.value = ""; first.textContent = players.length ? "Selecteer speler" : "Geen spelers"; select.appendChild(first);
    for (const p of players) {
      const option = document.createElement("option");
      option.value = p.id;
      option.textContent = `${p.nickname || "Speler"} · ${p.role === "monster" || p.id === currentRoom?.monsterPlayerId ? "Warden" : "Vluchter"}`;
      select.appendChild(option);
    }
    if (players.some(p => p.id === selectedValue)) select.value = selectedValue;
  }
  function renderRoster(snapshot) {
    const players = Object.entries(currentRoom?.players || {}).map(([id, p]) => ({ id, ...p }));
    playerCount.textContent = String(players.length);
    const wardens = players.filter(p => p.role === "monster" || p.id === currentRoom?.monsterPlayerId);
    const survivors = players.filter(p => !wardens.some(w => w.id === p.id));
    $("#fe-team-summary").textContent = `Warden: ${wardens.map(p => p.nickname || "Speler").join(", ") || "—"} · Vluchters: ${survivors.length}`;
    const prevSelection = selectedPlayerId;
    playerList.replaceChildren();
    if (!players.length) {
      const li = document.createElement("li"); li.className = "fe-empty"; li.textContent = "Geen spelers in deze kamer."; playerList.appendChild(li);
    } else {
      for (const p of players) {
        const li = document.createElement("li");
        li.className = `fe-player-card ${p.id === selectedPlayerId ? "selected" : ""}`;
        const role = p.role === "monster" || p.id === currentRoom?.monsterPlayerId ? "WARDEN" : "VLUCHTER";
        const status = p.isDead ? "Dood" : p.isDowned ? "Neergehaald" : p.health === 0 ? "Geen health" : "Actief";
        const coord = Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? `x ${Number(p.x).toFixed(0)} · y ${Number(p.y).toFixed(0)}` : "positie onbekend";
        const seen = typeof p.lastSeen === "number" ? `${Math.max(0, Math.round((Date.now() - p.lastSeen) / 1000))}s geleden` : "geen lastSeen";
        li.innerHTML = `<button type="button" class="fe-player-select" data-player-id="${safeText(p.id)}"><span><strong>${safeText(p.nickname || "Speler")}</strong><small>${role} · ${status} · ${safeText(coord)}</small></span><small>${safeText(seen)}</small></button>`;
        playerList.appendChild(li);
      }
      playerList.querySelectorAll("[data-player-id]").forEach(button => button.addEventListener("click", () => {
        selectedPlayerId = button.dataset.playerId;
        renderRoster(snapshot);
        $("#fe-selected-info").textContent = selectedPlayerId === snapshot?.playerId ? "Dit ben jij." : `${currentRoom?.players?.[selectedPlayerId]?.nickname || "Speler"} · ${selectedPlayerId}`;
        renderPlayerSelect(targetSelect, selectedPlayerId);
        renderPlayerSelect(trackSelect, selectedPlayerId);
        updateHostUI();
      }));
    }
    renderPlayerSelect(targetSelect, targetSelect.value || selectedPlayerId);
    renderPlayerSelect(trackSelect, trackSelect.value || selectedPlayerId);
    const selfSelect = $("#fe-self-id");
    const prevSelf = selfPlayerId();
    selfSelect.replaceChildren();
    const autoOption = document.createElement("option"); autoOption.value = "";
    autoOption.textContent = currentSnapshot?.roomCode === currentRoom?.code ? "Automatisch: actieve speler" : "Selecteer jouw eigen speler";
    selfSelect.appendChild(autoOption);
    for (const p of players) {
      const option = document.createElement("option"); option.value = p.id;
      option.textContent = `${p.nickname || "Speler"} · ${p.id === currentRoom?.hostId ? "HOST" : (p.role === "monster" ? "Warden" : "Vluchter")}`;
      selfSelect.appendChild(option);
    }
    if (currentSnapshot?.roomCode === currentRoom?.code) {
      manualSelfId = currentSnapshot.playerId;
      selfSelect.value = currentSnapshot.playerId;
      selfSelect.disabled = true;
    } else {
      selfSelect.disabled = false;
      if (players.some(p => p.id === prevSelf)) selfSelect.value = prevSelf;
      else selfSelect.value = manualSelfId;
    }
    if (!players.some(p => p.id === selectedPlayerId)) selectedPlayerId = "";
    updateHostUI();
  }

  async function loadRoom(code, quiet = false) {
    const normalized = cleanRoomCode(code);
    if (normalized.length !== 4) throw new Error("Geef een geldige kamer-code van vier letters in.");
    const room = await dbGet(`rooms/${normalized}`);
    if (!room || typeof room !== "object") throw new Error(`Kamer ${normalized} bestaat niet of is niet leesbaar.`);
    const previousCode = currentRoom?.code || "";
    currentRoom = room;
    currentRoom.code = normalized;
    currentSnapshot = getLiveSnapshot();
    if (currentSnapshot?.roomCode !== normalized) {
      currentSnapshot = null;
      if (previousCode !== normalized) manualSelfId = "";
    } else manualSelfId = currentSnapshot.playerId;
    if (currentSnapshot?.roomCode === normalized) roomCodeInput.value = normalized;
    $("#fe-room").textContent = `Kamer ${normalized} · ${room.gameMode || "onbekende mode"} · ${room.status || "onbekende status"}`;
    $("#fe-room-meta").textContent = `Subject: ${room.subject || "—"} · Status: ${room.status || "—"} · Host: ${room.hostId || "—"}`;
    renderRoster(currentSnapshot);
    if (!quiet) setMessage(`Kamer ${normalized} succesvol gelezen uit Firebase.`, "success");
    updateHostUI();
    return room;
  }

  async function refreshFromGame() {
    const snapshot = getLiveSnapshot();
    if (snapshot) {
      currentSnapshot = snapshot;
      manualSelfId = snapshot.playerId;
      if (snapshot.roomCode && roomCodeInput.value !== snapshot.roomCode) roomCodeInput.value = snapshot.roomCode;
      if (snapshot.roomCode && Date.now() - lastRoomPoll > 1800) {
        lastRoomPoll = Date.now();
        try { await loadRoom(snapshot.roomCode, true); }
        catch (error) { setMessage(error.message, "error"); }
      }
      if (snapshot.active) {
        $("#fe-room").textContent = `Kamer ${snapshot.roomCode} · ${snapshot.isMonster ? "Warden" : "Vluchter"} · actief`;
      }
    }
    updateHostUI();
  }

  async function withAction(label, action) {
    if (busy) return;
    setBusy(true); setMessage(`${label} uitvoeren…`);
    try {
      const result = await action();
      setMessage(result || `${label} uitgevoerd. Firebase heeft de write bevestigd.`, "success");
      if (currentRoom?.code) await loadRoom(currentRoom.code, true);
      return true;
    } catch (error) {
      setMessage(error?.message || String(error), "error");
      return false;
    } finally { setBusy(false); updateHostUI(); }
  }

  async function doTeleport() {
    const id = targetSelect.value || selectedPlayerId;
    if (!id) throw new Error("Selecteer een speler.");
    const bridge = api();
    if (!bridge?.teleport) throw new Error("De game-bridge is nog niet beschikbaar. Open eerst een actieve match in deze tab.");
    const result = await bridge.teleport(id);
    if (!result?.ok) throw new Error(result?.error || "Teleport is niet gelukt.");
    return "Jouw avatar is naar de geselecteerde speler verplaatst.";
  }

  async function patchSelectedRole(role) {
    requireVersus();
    const { id } = targetPlayer();
    const changes = {};
    const oldWarden = currentRoom.monsterPlayerId;
    if (role === "monster") {
      changes.monsterPlayerId = id;
      changes[`players/${id}/role`] = "monster";
      if (oldWarden && oldWarden !== id) changes[`players/${oldWarden}/role`] = "survivor";
    } else {
      changes[`players/${id}/role`] = "survivor";
      if (oldWarden === id) changes.monsterPlayerId = null;
    }
    await dbPatch(`rooms/${currentRoom.code}`, changes);
    return role === "monster" ? `${currentRoom.players[id]?.nickname || "Speler"} is nu Warden; de vorige Warden is vluchter geworden.` : "Speler is ingesteld als vluchter.";
  }

  async function patchMyRole(role) {
    requireVersus();
    const id = selfPlayerId();
    if (!id || !currentRoom.players?.[id]) throw new Error("Selecteer jouw eigen speler in deze kamer.");
    const changes = {};
    const oldWarden = currentRoom.monsterPlayerId;
    if (role === "monster") {
      changes.monsterPlayerId = id;
      changes[`players/${id}/role`] = "monster";
      if (oldWarden && oldWarden !== id) changes[`players/${oldWarden}/role`] = "survivor";
    } else {
      changes[`players/${id}/role`] = "survivor";
      if (oldWarden === id) changes.monsterPlayerId = null;
    }
    await dbPatch(`rooms/${currentRoom.code}`, changes);
    return role === "monster" ? "Je bent Warden. De vorige Warden is vluchter geworden." : "Je bent nu vluchter.";
  }

  async function downTarget() {
    requireHost();
    const { id, player } = targetPlayer();
    if (id === selfPlayerId()) throw new Error("Gebruik deze actie niet op jezelf.");
    if (id === currentRoom.monsterPlayerId || player.role === "monster") throw new Error("Down werkt alleen op een survivor/vluchter.");
    if (!window.confirm(`Zet ${player.nickname || "de speler"} neer? Dit triggert de echte downed-state met bleed-out timer. Gebruik daarna Revive/Reset.`)) return "Geannuleerd.";
    const ts = Date.now();
    await dbPatch(`rooms/${currentRoom.code}`, {
      lastMonsterHitEvent: { targetId: id, targetName: player.nickname || "Speler", kind: "down",
        x: Number(player.x) || 0, y: Number(player.y) || 0, ts }
    });
    return `${player.nickname || "Speler"} kreeg het bestaande down-event. Dit is geen bewegingsfreeze.`;
  }

  async function resetTarget() {
    requireHost();
    const { id, player } = targetPlayer();
    if (id === currentRoom.monsterPlayerId || player.role === "monster") throw new Error("De revive/reset-eventhandler is alleen beschikbaar voor survivors.");
    const ts = Date.now();
    const changes = {
      [`players/${id}/health`]: 1,
      [`players/${id}/maxHealth`]: 1,
      [`players/${id}/isDowned`]: false,
      [`players/${id}/isDead`]: false,
      [`players/${id}/beingRevivedUntil`]: 0,
      [`players/${id}/downCount`]: 0,
      [`players/${id}/carriedBy`]: null,
      [`players/${id}/carryingCorpseId`]: null,
      lastReviveEvent: { by: "Admin Panel", targetId: id, targetName: player.nickname || "Speler", ts }
    };
    await dbPatch(`rooms/${currentRoom.code}`, changes);
    return `${player.nickname || "Speler"} kreeg het bestaande revive/reset-event.`;
  }

  async function startMatch() {
    requireHost();
    if (currentRoom.status !== "lobby") throw new Error("Force Start is alleen beschikbaar in een lobby.");
    const patch = { status: "playing", startedAt: Date.now(), elapsedSeconds: 0,
      activeDuel: null, rebootMachines: {}, lastRebootEvent: null };
    for (const [id] of Object.entries(currentRoom.players || {})) {
      patch[`players/${id}/health`] = 1;
      patch[`players/${id}/maxHealth`] = 1;
      patch[`players/${id}/isDowned`] = false;
      patch[`players/${id}/downCount`] = 0;
      patch[`players/${id}/isDead`] = false;
      patch[`players/${id}/carriedBy`] = null;
      patch[`players/${id}/carryingCorpseId`] = null;
    }
    await dbPatch(`rooms/${currentRoom.code}`, patch);
    return "Match is naar status playing gezet en spelerstaten zijn gereset.";
  }

  async function endMatch(status) {
    requireHost();
    if (!["victory", "gameover"].includes(status)) throw new Error("Ongeldig eindresultaat.");
    const label = status === "victory" ? "Vluchters/team winnen" : "Warden wint / game over";
    if (!window.confirm(`Force End: ${label}?`)) return "Geannuleerd.";
    await dbPatch(`rooms/${currentRoom.code}`, { status, elapsedSeconds: Number(currentRoom.elapsedSeconds) || 0,
      causeOfDeath: status === "gameover" ? "Admin Panel: Force End" : null });
    return `Match beëindigd: ${label}.`;
  }

  async function forceWin() {
    requireHost();
    const ownId = selfPlayerId();
    if (!ownId) throw new Error("Selecteer eerst jouw eigen speler.");
    const iAmWarden = currentRoom.gameMode === "versus" && currentRoom.monsterPlayerId === ownId;
    const status = iAmWarden ? "gameover" : "victory";
    const patch = { status, elapsedSeconds: Number(currentRoom.elapsedSeconds) || 0,
      causeOfDeath: iAmWarden ? "Alle vluchters zijn uitgeschakeld door de Warden." : null };
    if (iAmWarden) {
      for (const [id, player] of Object.entries(currentRoom.players || {})) {
        if (id !== ownId && id !== currentRoom.monsterPlayerId && player.role !== "monster") {
          patch[`players/${id}/health`] = 0;
          patch[`players/${id}/isDowned`] = false;
          patch[`players/${id}/isDead`] = true;
          patch[`players/${id}/carriedBy`] = null;
          patch[`players/${id}/corpseX`] = Number(player.x) || 0;
          patch[`players/${id}/corpseY`] = Number(player.y) || 0;
        }
      }
    }
    const message = iAmWarden ? "Force Win: alle vluchters zijn op dood gezet; Warden wint." : "Force Win: de match is beëindigd met victory voor de vluchters/het team.";
    if (!window.confirm(`${message} Doorgaan?`)) return "Geannuleerd.";
    await dbPatch(`rooms/${currentRoom.code}`, patch);
    return message;
  }

  async function skipFrenchGrammar() {
    requireHost();
    if (currentRoom.subject !== "french") throw new Error("Deze kamer heeft subject 'french' niet ingesteld.");
    const seals = { circuit: false, keypad: false, valves: false, grammar: false, ...(currentRoom.seals || {}) };
    const allOther = !!(seals.circuit && seals.keypad && seals.valves);
    const patch = { "seals/grammar": true };
    if (allOther) patch["unlockedDoors/exitGate"] = true;
    await dbPatch(`rooms/${currentRoom.code}`, patch);
    return allOther ? "Franse grammatica-seal opgelost; alle seals zijn compleet en de exitGate is geopend." : "Franse grammatica-seal op opgelost gezet. De andere seals blijven vereist.";
  }

  function startProtectionLoop() {
    stopProtectionLoop();
    if (!settings.noDeath && !settings.infiniteStamina) return;
    protectionTimer = window.setInterval(async () => {
      if (protectionInFlight || (!settings.noDeath && !settings.infiniteStamina)) return;
      const snap = getLiveSnapshot();
      if (!snap?.active || snap.isMonster || !snap.playerId || !snap.roomCode || !currentRoom || !isHost()) return;
      protectionInFlight = true;
      try {
        const ts = Date.now();
        const by = settings.infiniteStamina ? "Anti-Camp Tweede Adem" : "Admin Panel";
        await dbPatch(`rooms/${snap.roomCode}`, {
          [`players/${snap.playerId}/health`]: 1,
          [`players/${snap.playerId}/isDowned`]: false,
          [`players/${snap.playerId}/isDead`]: false,
          lastReviveEvent: { by, targetId: snap.playerId, targetName: snap.nickname || "Speler", ts }
        });
      } catch (error) {
        setMessage(`Overlevingstoggle gestopt: ${error.message}`, "error");
        stopProtectionLoop();
        settings.noDeath = false; settings.infiniteStamina = false; saveSettings();
        $("#fe-nodeath").checked = false; $("#fe-infinite-stamina").checked = false;
      } finally { protectionInFlight = false; }
    }, 2100);
  }
  function stopProtectionLoop() { if (protectionTimer) window.clearInterval(protectionTimer); protectionTimer = null; }

  async function loadProfile(code) {
    const normalized = cleanCloudCode(code);
    if (!normalized) throw new Error("Cloud Code moet BW-XXXXXX zijn (zes tekens na BW-).");
    const result = await dbGet(`rooms/PROF_${normalized}`);
    if (!result?.profile) throw new Error(`Geen profiel gevonden voor ${normalized}.`);
    selectedProfile = { code: normalized, record: result };
    const profile = result.profile;
    $("#fe-profile-info").textContent = `${profile.nickname || "Naamloos profiel"} · ${normalized} · ${Number(profile.ducats) || 0} Ducats · ${(profile.unlockedIds || []).length} unlocks`;
    $("#fe-ducats").value = String(Math.max(0, Math.floor(Number(profile.ducats) || 0)));
    $("#fe-cloud-code").value = normalized;
    updateHostUI();
    return `Profiel ${normalized} geladen. Controleer of dit de juiste speler is voordat je opslaat.`;
  }

  async function saveProfilePatch(changes) {
    if (!selectedProfile) throw new Error("Laad eerst een Cloud-profiel.");
    requireHost();
    const code = selectedProfile.code;
    const record = await dbGet(`rooms/PROF_${code}`);
    if (!record?.profile) throw new Error("Profiel is ondertussen verdwenen.");
    const now = Date.now();
    const patch = { ...changes, "profile/updatedAt": now, updatedAt: now };
    await dbPatch(`rooms/PROF_${code}`, patch);
    return loadProfile(code);
  }

  async function setCurrency(additive) {
    if (!selectedProfile) throw new Error("Laad eerst een Cloud-profiel.");
    requireHost();
    const amount = Math.floor(Number($("#fe-ducats").value));
    if (!Number.isFinite(amount) || amount < 0 || amount > 99999999) throw new Error("Geef een geldig bedrag tussen 0 en 99.999.999 in.");
    const fresh = await dbGet(`rooms/PROF_${selectedProfile.code}`);
    const current = Math.max(0, Math.floor(Number(fresh?.profile?.ducats) || 0));
    const next = additive ? current + amount : amount;
    if (next > 99999999) throw new Error("Het nieuwe saldo is te hoog.");
    await saveProfilePatch({ "profile/ducats": next });
    return `Ducats bijgewerkt: ${current} → ${next}.`;
  }

  async function unlockAll() {
    if (!selectedProfile) throw new Error("Laad eerst een Cloud-profiel.");
    requireHost();
    const fresh = await dbGet(`rooms/PROF_${selectedProfile.code}`);
    const profile = fresh?.profile;
    if (!profile) throw new Error("Profiel niet leesbaar.");
    const unlocked = new Set([...(Array.isArray(profile.unlockedIds) ? profile.unlockedIds : []), ...COSMETICS]);
    await saveProfilePatch({ "profile/unlockedIds": Array.from(unlocked) });
    return `Alle ${COSMETICS.length} cosmetic-ID's zijn aan ${selectedProfile.code} toegevoegd.`;
  }

  function syncControls() {
    $("#fe-noclip").checked = !!state.noclip;
    $("#fe-speed").value = String(Math.max(1, Math.min(10, Number(state.speed) || 1)));
    $("#fe-speed-value").textContent = `${$("#fe-speed").value}×`;
    $("#fe-nodeath").checked = !!settings.noDeath;
    $("#fe-infinite-stamina").checked = !!settings.infiniteStamina;
    shortcutLabel.textContent = keyLabel(settings.hotkey || "F9");
    hotkeyButton.textContent = awaitingHotkey ? "Druk een toets…" : `${keyLabel(settings.hotkey || "F9")} wijzigen`;
  }
  function renderPresets() {
    const selected = presetList.value;
    presetList.replaceChildren();
    if (!presets.length) {
      const option = document.createElement("option"); option.value = ""; option.textContent = "Geen opgeslagen presets"; presetList.appendChild(option);
    } else {
      for (const item of presets) {
        const option = document.createElement("option"); option.value = item.name; option.textContent = item.name; presetList.appendChild(option);
      }
      if (presets.some(item => item.name === selected)) presetList.value = selected;
    }
    const valid = presets.some(item => item.name === presetList.value);
    $("#fe-preset-apply").disabled = !valid;
    $("#fe-preset-delete").disabled = !valid;
  }

  $("#fe-hide").addEventListener("click", () => { panelOpen = false; panel.hidden = true; });
  $("#fe-connect").addEventListener("click", () => withAction("Kamer verbinden", async () => {
    const code = cleanRoomCode(roomCodeInput.value);
    await loadRoom(code);
    return `Verbonden met kamer ${code}.`;
  }));
  roomCodeInput.addEventListener("input", () => { roomCodeInput.value = cleanRoomCode(roomCodeInput.value); });
  $("#fe-noclip").addEventListener("change", event => {
    state.noclip = !!event.target.checked;
    setMessage(state.noclip ? "Noclip staat aan voor jouw lokale avatar." : "Noclip staat uit.");
  });
  $("#fe-speed").addEventListener("input", event => {
    state.speed = Math.max(1, Math.min(10, Number(event.target.value) || 1));
    $("#fe-speed-value").textContent = `${state.speed}×`;
  });
  $("#fe-nodeath").addEventListener("change", event => {
    settings.noDeath = !!event.target.checked; saveSettings(); startProtectionLoop();
    setMessage(settings.noDeath ? "No Death shield ingeschakeld (survivor-only)." : "No Death shield uitgeschakeld.");
  });
  $("#fe-infinite-stamina").addEventListener("change", event => {
    settings.infiniteStamina = !!event.target.checked; saveSettings(); startProtectionLoop();
    setMessage(settings.infiniteStamina ? "Infinite Stamina ingeschakeld via de bestaande Tweede Adem-event." : "Infinite Stamina uitgeschakeld.");
  });
  targetSelect.addEventListener("change", () => { selectedPlayerId = targetSelect.value; updateHostUI(); });
  trackSelect.addEventListener("change", () => { selectedPlayerId = trackSelect.value; });
  $("#fe-self-id").addEventListener("change", event => {
    manualSelfId = event.target.value;
    updateHostUI();
    setMessage(isHost() ? "Hostspeler geselecteerd." : "Speler geselecteerd. Room-acties zijn alleen actief als deze speler de host is.");
  });
  $("#fe-teleport").addEventListener("click", () => withAction("Teleport", doTeleport));
  $("#fe-teleport-selected").addEventListener("click", () => withAction("Teleport", doTeleport));
  $("#fe-down").addEventListener("click", () => withAction("Down speler", downTarget));
  $("#fe-reset-player").addEventListener("click", () => withAction("Revive/reset speler", resetTarget));
  $("#fe-make-monster").addEventListener("click", () => withAction("Rol wijzigen", () => patchSelectedRole("monster")));
  $("#fe-make-survivor").addEventListener("click", () => withAction("Rol wijzigen", () => patchSelectedRole("survivor")));
  $("#fe-become-monster").addEventListener("click", () => withAction("Warden-rol overnemen", () => patchMyRole("monster")));
  $("#fe-become-survivor").addEventListener("click", () => withAction("Vluchter-rol instellen", () => patchMyRole("survivor")));
  $("#fe-force-start").addEventListener("click", () => withAction("Force Start", startMatch));
  $("#fe-force-end").addEventListener("click", () => withAction("Force End", () => endMatch($("#fe-end-outcome").value)));
  $("#fe-force-win").addEventListener("click", () => withAction("Force Win", forceWin));
  $("#fe-skip-french").addEventListener("click", () => withAction("Franse grammatica-seal", skipFrenchGrammar));
  $("#fe-profile-load").addEventListener("click", () => withAction("Profiel laden", () => loadProfile($("#fe-cloud-code").value)));
  $("#fe-cloud-code").addEventListener("input", event => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9); });
  $("#fe-currency-set").addEventListener("click", () => withAction("Ducats instellen", () => setCurrency(false)));
  $("#fe-currency-add").addEventListener("click", () => withAction("Ducats toevoegen", () => setCurrency(true)));
  $("#fe-unlock-all").addEventListener("click", () => withAction("Cosmetics vrijspelen", async () => {
    if (!window.confirm(`Alle ${COSMETICS.length} cosmetics ontgrendelen voor ${selectedProfile?.code || "dit profiel"}?`)) return "Geannuleerd.";
    return unlockAll();
  }));

  hotkeyButton.addEventListener("click", () => { awaitingHotkey = true; syncControls(); setMessage("Druk nu op de gewenste toets. Escape annuleert."); });
  $("#fe-hotkey-reset").addEventListener("click", () => {
    awaitingHotkey = false; settings.hotkey = "F9"; saveSettings(); syncControls(); setMessage("Sneltoets hersteld naar F9.");
  });
  $("#fe-preset-save").addEventListener("click", () => {
    const name = $("#fe-preset-name").value.trim().slice(0, 32);
    if (!name) { setMessage("Geef eerst een naam aan de preset.", "error"); return; }
    const old = presets.find(item => item.name.toLowerCase() === name.toLowerCase());
    if (old && !window.confirm(`Preset “${old.name}” overschrijven?`)) return;
    const item = { name, noclip: !!state.noclip, speed: Math.max(1, Math.min(10, Number(state.speed) || 1)),
      noDeath: !!settings.noDeath, infiniteStamina: !!settings.infiniteStamina, hotkey: settings.hotkey || "F9" };
    if (old) Object.assign(old, item); else presets.push(item);
    if (!savePresets()) { setMessage("Lokale opslag niet beschikbaar.", "error"); return; }
    $("#fe-preset-name").value = ""; renderPresets(); presetList.value = name; renderPresets(); setMessage(`Preset “${name}” opgeslagen.`);
  });
  presetList.addEventListener("change", renderPresets);
  $("#fe-preset-apply").addEventListener("click", () => {
    const item = presets.find(p => p.name === presetList.value); if (!item) return;
    state.noclip = !!item.noclip; state.speed = Math.max(1, Math.min(10, Number(item.speed) || 1));
    settings.noDeath = !!item.noDeath; settings.infiniteStamina = !!item.infiniteStamina;
    settings.hotkey = item.hotkey || "F9"; saveSettings(); syncControls(); startProtectionLoop();
    setMessage(`Preset “${item.name}” toegepast.`);
  });
  $("#fe-preset-delete").addEventListener("click", () => {
    const name = presetList.value; if (!name) return;
    if (!window.confirm(`Preset “${name}” verwijderen?`)) return;
    presets = presets.filter(p => p.name !== name); savePresets(); renderPresets(); setMessage(`Preset “${name}” verwijderd.`);
  });

  window.addEventListener("keydown", event => {
    if (awaitingHotkey) {
      if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      if (event.code === "Escape") { awaitingHotkey = false; syncControls(); setMessage("Sneltoets wijzigen geannuleerd."); return; }
      settings.hotkey = event.code || "F9"; awaitingHotkey = false; saveSettings(); syncControls();
      setMessage(`Sneltoets ingesteld op ${keyLabel(settings.hotkey)}.`); return;
    }
    if (event.code === settings.hotkey && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      panelOpen = !panelOpen; panel.hidden = !panelOpen;
      if (panelOpen) { refreshFromGame(); }
    }
  }, true);

  // Track selected player position in the panel. This deliberately does not hook into the game camera.
  window.setInterval(() => {
    const id = trackSelect.value;
    const player = id ? currentRoom?.players?.[id] : null;
    if (!player) { $("#fe-track-position").textContent = "Geen speler geselecteerd."; return; }
    const x = Number(player.x), y = Number(player.y);
    const health = player.isDead ? "Dood" : player.isDowned ? "Neergehaald" : `Health ${player.health ?? "?"}`;
    $("#fe-track-position").textContent = `${player.nickname || "Speler"} · ${Number.isFinite(x) ? x.toFixed(1) : "?"}, ${Number.isFinite(y) ? y.toFixed(1) : "?"} · ${health}`;
  }, 750);

  window.setInterval(() => { if (!document.hidden) refreshFromGame(); }, 1800);
  window.addEventListener("beforeunload", () => {
    stopProtectionLoop(); state.noclip = false; state.speed = 1;
  });

  syncControls(); renderPresets();
  const ownCloudCode = (() => {
    try { return localStorage.getItem("blackwood_cloud_profile_id_v1") || localStorage.getItem("bw_cloud_code_v1") || ""; }
    catch { return ""; }
  })();
  const normalOwnCloudCode = cleanCloudCode(ownCloudCode);
  if (normalOwnCloudCode) $("#fe-cloud-code").value = normalOwnCloudCode;
})();
