(() => {
  "use strict";

  const VERSION = "1.4.0";
  const SETTINGS_KEY = "frenchescape.admin.settings.v1";
  const PRESETS_KEY = "frenchescape.admin.presets.v1";
  const PROFILE_KEY = "blackwood_cosmetic_profile_v1";
  const PROFILE_ID_KEY = "blackwood_cloud_profile_id_v1";
  const FALLBACK_PROFILE_ID_KEY = "bw_cloud_code_v1";
  let storageReadError = "";
  const state = globalThis.__FRENCHESCAPE_TEST_STATE__ ||
    (globalThis.__FRENCHESCAPE_TEST_STATE__ = { noclip: false, speed: 1 });

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      storageReadError = `Lokale instellingen konden niet worden gelezen: ${error.message || String(error)}`;
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  const loadedSettings = readJSON(SETTINGS_KEY, {});
  const settings = loadedSettings && typeof loadedSettings === "object" && !Array.isArray(loadedSettings)
    ? loadedSettings
    : {};
  if (typeof settings.hotkey !== "string" || !settings.hotkey) settings.hotkey = "F9";

  const savedPresets = readJSON(PRESETS_KEY, []);
  let presets = Array.isArray(savedPresets)
    ? savedPresets.filter(item => item && typeof item.name === "string")
    : [];
  let awaitingHotkey = false;
  let panelOpen = false;
  let latestSnapshot = null;
  let selectedPlayerId = "";
  let messageTimer = null;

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
      <div>
        <div class="fe-eyebrow">FRENCHESCAPE · LOKALE GAMEOVERLAY</div>
        <div class="fe-title">Admin Panel <span class="fe-shortcut" id="fe-shortcut-label">F9</span></div>
        <div class="fe-room" id="fe-room">Wachten op de gamebridge…</div>
      </div>
      <button class="fe-close" id="fe-hide" type="button" title="Sluiten" aria-label="Paneel sluiten">×</button>
    </header>
    <nav class="fe-tabs" aria-label="Admin categorieën">
      <button class="active" data-tab="dashboard">Dashboard</button>
      <button data-tab="lobbies">Lobbies</button>
      <button data-tab="players">Spelers</button>
      <button data-tab="profile">Profiel</button>
      <button data-tab="features">Gamefuncties</button>
      <button data-tab="presets">Presets</button>
      <button data-tab="settings">Instellingen</button>
    </nav>
    <div class="fe-panel-body">
      <div class="fe-message" id="fe-message" role="status" aria-live="polite">Overlay geladen. Live gegevens verschijnen zodra de gamebridge beschikbaar is.</div>
      <section class="fe-tab-page active" data-page="dashboard">
        <div class="fe-card">
          <div class="fe-section-title">Huidige gamesessie <span id="fe-connection" class="fe-pill">Wachten</span></div>
          <dl class="fe-details">
            <div><dt>Speler</dt><dd id="fe-self-name">—</dd></div>
            <div><dt>Speler-ID</dt><dd id="fe-self-id">—</dd></div>
            <div><dt>Rol</dt><dd id="fe-self-role">—</dd></div>
            <div><dt>Lobbycode</dt><dd id="fe-current-room">—</dd></div>
            <div><dt>Lobbyspelers</dt><dd id="fe-player-count">—</dd></div>
          </dl>
          <p class="fe-helper">Gegevens komen uitsluitend uit de gamebridge van de huidige pagina. De overlay start geen aparte Firebase-login.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Beschikbaarheid</div>
          <p class="fe-helper">Deze build kan de huidige gamesessie en de spelers die de game zelf deelt tonen. Er is geen publieke lobby-index of beheerders-API in de projectbestanden gevonden; andere lobby's of accountcodes worden daarom niet gezocht.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="lobbies">
        <div class="fe-card">
          <div class="fe-section-title">Huidige lobby</div>
          <div id="fe-lobby-info" class="fe-muted">Nog geen lobbygegevens beschikbaar.</div>
          <p class="fe-helper">Alleen de lobby uit jouw actieve gamebridge wordt getoond. De game biedt geen geautoriseerde lijst met open lobby's; codes worden niet geënumereerd.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="players">
        <div class="fe-card">
          <div class="fe-section-title">Spelers in huidige lobby <span id="fe-count" class="fe-pill">0</span></div>
          <ul id="fe-players" class="fe-players"><li class="fe-empty">Geen live spelersgegevens.</li></ul>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Lokale actie</div>
          <div id="fe-selected-info" class="fe-muted">Selecteer een speler om details te zien.</div>
          <button id="fe-teleport" class="fe-action" type="button" disabled>Verplaats mijn avatar naar speler</button>
          <p class="fe-helper">Verplaatst alleen jouw eigen avatar via de bestaande gamebridge. Bring, kill, freeze en echte spectate zijn niet beschikbaar en worden niet als acties aangeboden. Health/down-status wordt niet door de bridge gedeeld.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="profile">
        <div class="fe-card">
          <div class="fe-section-title">Eigen lokaal profiel <span id="fe-profile-source" class="fe-pill">Niet geladen</span></div>
          <dl class="fe-details">
            <div><dt>Accountcode</dt><dd id="fe-profile-code">—</dd></div>
            <div><dt>Naam</dt><dd id="fe-profile-name">—</dd></div>
            <div><dt>Ducats in lokale cache</dt><dd id="fe-profile-ducats">—</dd></div>
            <div><dt>Cosmetica-unlocks in lokale cache</dt><dd id="fe-profile-unlocks">—</dd></div>
          </dl>
          <p id="fe-profile-note" class="fe-helper">Profielgegevens worden alleen als lokale cache getoond; dit bevestigt geen opgeslagen backendwaarde.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Cloudprofiel en Ducats</div>
          <p class="fe-helper">De bundle gebruikt intern Firebase voor profielsync, maar stelt die geauthenticeerde client niet beschikbaar aan de overlay. De eerdere overlay-login kreeg CONFIGURATION_NOT_FOUND. Daarom kan dit paneel geen cloudprofiel ophalen of Ducatswijzigingen door de backend laten bevestigen.</p>
          <p class="fe-helper">Een veilige wijziging vereist een werkende, door de eigenaar geconfigureerde authenticatie en een server-side API die wijzigingen uitsluitend aan het geauthenticeerde eigen account toestaat. Deze overlay vraagt geen andere accountcodes op en schrijft niet rechtstreeks naar Firebase.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="features">
        <div class="fe-card">
          <div class="fe-section-title">Lokale beweging</div>
          <label class="fe-toggle-row"><span><strong>Noclip</strong><small>Schakelt collision uit voor jouw lokale avatar.</small></span><input id="fe-noclip" type="checkbox"></label>
          <div class="fe-control">
            <div class="fe-label-row"><label for="fe-speed">Bewegingssnelheid</label><strong id="fe-speed-value">1×</strong></div>
            <input id="fe-speed" type="range" min="1" max="10" step="1" value="1">
            <div class="fe-range-labels"><span>1×</span><span>10×</span></div>
          </div>
          <p class="fe-helper">Dit zijn client-side instellingen uit de bestaande gamebridge en ze gelden alleen op jouw client. Ze wijzigen geen andere spelers of backenddata.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Niet beschikbaar via de bestaande interface</div>
          <ul class="fe-capability-list">
            <li>Oneindige stamina of onsterfelijkheid: geen veilige, lokale toggle beschikbaar.</li>
            <li>Bring, kill, freeze, echte spectate, team/warden wijzigen en willekeurige teleportlocaties: vereisen expliciete game/serverondersteuning.</li>
            <li>Force-start/-end, matchresultaten wijzigen en andere accounts beheren: geen geautoriseerde admin-API gevonden.</li>
            <li>Cosmetica bekijken: alleen het aantal uit de lokale profielcache; een catalogus/unlockoverzicht is niet aan de bridge gekoppeld.</li>
          </ul>
        </div>
      </section>

      <section class="fe-tab-page" data-page="presets">
        <div class="fe-card">
          <div class="fe-section-title">Lokale presets</div>
          <input id="fe-preset-name" class="fe-text-input" maxlength="32" placeholder="Naam van preset…" autocomplete="off">
          <button id="fe-preset-save" class="fe-action" type="button">Huidige instellingen opslaan</button>
          <select id="fe-preset-list" aria-label="Opgeslagen presets"><option value="">Geen opgeslagen presets</option></select>
          <div class="fe-button-grid"><button id="fe-preset-apply" class="fe-secondary" type="button" disabled>Toepassen</button><button id="fe-preset-delete" class="fe-secondary fe-danger" type="button" disabled>Verwijderen</button></div>
          <p class="fe-helper">Presets staan alleen in de lokale browser en bevatten noclip, snelheid en sneltoets.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="settings">
        <div class="fe-card">
          <div class="fe-section-title">Paneeltoets</div>
          <div class="fe-setting-row"><span><strong>Openen / sluiten</strong><small id="fe-hotkey-help">Druk op de ingestelde toets.</small></span><button id="fe-hotkey" class="fe-secondary" type="button">F9 wijzigen</button></div>
          <button id="fe-hotkey-reset" class="fe-link" type="button">Herstel F9</button>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Verbinding en privacy</div>
          <p class="fe-helper">De overlay draait in dezelfde gamepagina en leest alleen gegevens die de gamebridge openbaar maakt plus de lokale profielcache. Geen tokens worden gelezen of bewaard en er wordt geen account-, lobby- of spelerenumeratie uitgevoerd.</p>
        </div>
      </section>
    </div>`;
  document.body.appendChild(panel);

  const $ = selector => panel.querySelector(selector);
  const playerList = $("#fe-players");
  const playerCount = $("#fe-count");
  const shortcutLabel = $("#fe-shortcut-label");
  const hotkeyButton = $("#fe-hotkey");
  const presetList = $("#fe-preset-list");

  function setMessage(text, kind = "info") {
    const box = $("#fe-message");
    if (!box) return;
    box.textContent = text;
    box.dataset.kind = kind;
    if (messageTimer) globalThis.clearTimeout(messageTimer);
    if (kind !== "error") {
      messageTimer = globalThis.setTimeout(() => {
        if (box.dataset.kind === kind) box.textContent = "Live gegevens worden automatisch bijgewerkt.";
      }, 5000);
    }
  }

  function saveSettings() {
    if (!writeJSON(SETTINGS_KEY, { hotkey: settings.hotkey })) {
      setMessage("Instellingen konden niet in deze browser worden opgeslagen.", "error");
      return false;
    }
    return true;
  }

  function keyLabel(code) {
    if (code === "Space") return "Spatie";
    if (code.startsWith("Key")) return code.slice(3);
    if (code.startsWith("Digit")) return code.slice(5);
    if (code.startsWith("Numpad")) return `Num ${code.slice(6)}`;
    return code;
  }

  function switchTab(name) {
    panel.querySelectorAll(".fe-tabs button").forEach(button => {
      button.classList.toggle("active", button.dataset.tab === name);
    });
    panel.querySelectorAll(".fe-tab-page").forEach(page => {
      page.classList.toggle("active", page.dataset.page === name);
    });
  }

  panel.querySelectorAll(".fe-tabs button").forEach(button => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  function getBridge() {
    return globalThis.__FRENCHESCAPE_TEST_API__ || null;
  }

  function getLiveSnapshot() {
    const bridge = getBridge();
    if (!bridge || typeof bridge.getSnapshot !== "function") return null;
    return bridge.getSnapshot();
  }

  function getPlayers(snapshot) {
    if (!Array.isArray(snapshot?.players)) return [];
    const unique = new Map();
    for (const player of snapshot.players) {
      if (!player || typeof player.id !== "string" || !player.id) continue;
      unique.set(player.id, {
        id: player.id,
        nickname: typeof player.nickname === "string" && player.nickname ? player.nickname : "Speler",
        role: player.role === "monster" ? "Warden" : "Vluchter",
        x: player.x !== null && player.x !== undefined && Number.isFinite(Number(player.x)) ? Number(player.x) : null,
        y: player.y !== null && player.y !== undefined && Number.isFinite(Number(player.y)) ? Number(player.y) : null,
        lastSeen: typeof player.lastSeen === "number" ? player.lastSeen : null
      });
    }
    return Array.from(unique.values());
  }

  function formatPosition(player) {
    if (player.x === null || player.y === null) return "positie niet beschikbaar";
    return `x ${player.x.toFixed(0)} · y ${player.y.toFixed(0)}`;
  }

  function formatLastSeen(value) {
    if (value === null) return "geen status beschikbaar";
    return `${Math.max(0, Math.round((Date.now() - value) / 1000))}s geleden`;
  }

  function addDetail(id, value) {
    const element = $(`#${id}`);
    if (element) element.textContent = value;
  }

  function renderPlayers(snapshot) {
    const players = getPlayers(snapshot);
    playerCount.textContent = String(players.length);
    playerList.replaceChildren();
    if (!players.length) {
      const empty = document.createElement("li");
      empty.className = "fe-empty";
      empty.textContent = "Geen spelers beschikbaar via de gamebridge.";
      playerList.appendChild(empty);
      selectedPlayerId = "";
      $("#fe-selected-info").textContent = "Selecteer een speler om details te zien.";
      $("#fe-teleport").disabled = true;
      return;
    }

    if (!players.some(player => player.id === selectedPlayerId)) {
      selectedPlayerId = "";
    }

    for (const player of players) {
      const item = document.createElement("li");
      item.className = `fe-player-card${player.id === selectedPlayerId ? " selected" : ""}`;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fe-player-select";
      button.dataset.playerId = player.id;
      button.setAttribute("aria-pressed", String(player.id === selectedPlayerId));

      const details = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = player.nickname;
      const summary = document.createElement("small");
      summary.textContent = `${player.role} · ${formatPosition(player)}`;
      details.append(name, summary);

      const seen = document.createElement("small");
      seen.textContent = formatLastSeen(player.lastSeen);
      button.append(details, seen);
      button.addEventListener("click", () => {
        selectedPlayerId = player.id;
        const isSelf = player.id === snapshot?.playerId;
        $("#fe-selected-info").textContent = `${player.nickname} · ${player.role} · ${player.id}${isSelf ? " · dit ben jij" : ""}`;
        renderPlayers(latestSnapshot);
      });
      item.appendChild(button);
      playerList.appendChild(item);
    }

    const selected = players.find(player => player.id === selectedPlayerId);
    $("#fe-teleport").disabled = !snapshot?.active || !selected || selected.id === snapshot.playerId ||
      typeof getBridge()?.teleport !== "function";
    if (!selected) $("#fe-selected-info").textContent = "Selecteer een speler om details te zien.";
  }

  function renderSnapshot(snapshot) {
    latestSnapshot = snapshot && typeof snapshot === "object" ? snapshot : null;
    const connected = !!(latestSnapshot && typeof latestSnapshot.roomCode === "string" && latestSnapshot.roomCode);
    const players = connected ? getPlayers(latestSnapshot) : [];
    const roomCode = connected ? latestSnapshot.roomCode : "—";
    const role = latestSnapshot?.isMonster ? "Warden" : latestSnapshot ? "Vluchter" : "—";
    const self = connected ? players.find(player => player.id === latestSnapshot.playerId) : null;

    if (!latestSnapshot?.active) {
      state.noclip = false;
      state.speed = 1;
    }
    $("#fe-connection").textContent = connected ? (latestSnapshot.active ? "Actief" : "Verbonden") : "Geen bridge";
    $("#fe-connection").dataset.state = connected ? "connected" : "disconnected";
    $("#fe-room").textContent = connected
      ? `Lobby ${roomCode} · ${latestSnapshot.active ? "match actief" : "lobby / niet actief"}`
      : "Geen actieve gamesessie beschikbaar";
    addDetail("fe-self-name", latestSnapshot?.nickname || self?.nickname || "—");
    addDetail("fe-self-id", latestSnapshot?.playerId || "—");
    addDetail("fe-self-role", connected ? role : "—");
    addDetail("fe-current-room", roomCode);
    addDetail("fe-player-count", connected ? String(players.length) : "—");

    $("#fe-lobby-info").textContent = connected
      ? `Lobbycode ${roomCode} · ${players.length} speler(s) gedeeld door de gamebridge · ${latestSnapshot.active ? "match actief" : "match niet actief"}`
      : "Geen lobby gedeeld door de gamebridge.";
    syncControls();
    renderPlayers(connected ? latestSnapshot : null);
  }

  function cleanCloudCode(value) {
    const code = String(value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (/^BW-[A-Z2-9]{6}$/.test(code)) return code;
    const compact = code.replace(/-/g, "");
    if (/^BW[A-Z2-9]{6}$/.test(compact)) return `BW-${compact.slice(2)}`;
    if (/^[A-Z2-9]{6}$/.test(compact)) return `BW-${compact}`;
    return "";
  }

  function getLocalProfileCode() {
    try {
      const stored = localStorage.getItem(PROFILE_ID_KEY) || localStorage.getItem(FALLBACK_PROFILE_ID_KEY);
      return cleanCloudCode(stored);
    } catch {
      return "";
    }
  }

  function renderLocalProfile(profile, code) {
    addDetail("fe-profile-code", code || profile?.cloudCode || "Niet lokaal gevonden");
    addDetail("fe-profile-name", typeof profile?.nickname === "string" && profile.nickname ? profile.nickname : "—");
    addDetail("fe-profile-ducats", Number.isFinite(Number(profile?.ducats)) ? String(Math.floor(Number(profile.ducats))) : "—");
    addDetail("fe-profile-unlocks", Array.isArray(profile?.unlockedIds) ? String(profile.unlockedIds.length) : "—");
    $("#fe-profile-source").textContent = profile ? "Lokale cache" : "Niet geladen";
    $("#fe-profile-note").textContent = profile
      ? "Dit is de profielcache op dit apparaat. De waarde kan lokaal zijn en is geen bevestiging van een backendopslag."
      : "Geen lokaal profiel gevonden. Er wordt geen cloudaccount gezocht of Firebase-login gestart.";
  }

  function readIndexedProfile() {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        resolve(null);
        return;
      }
      let request;
      try {
        request = globalThis.indexedDB.open("blackwood_archive_store", 1);
      } catch (error) {
        reject(error);
        return;
      }
      request.onerror = () => reject(request.error || new Error("Lokale profielopslag kon niet worden geopend."));
      request.onsuccess = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("profiles")) {
          database.close();
          resolve(null);
          return;
        }
        let transaction;
        try {
          transaction = database.transaction("profiles", "readonly");
          const query = transaction.objectStore("profiles").get("cosmetic_profile");
          query.onsuccess = () => {
            const result = query.result;
            database.close();
            resolve(result && typeof result === "object" ? result : null);
          };
          query.onerror = () => {
            const error = query.error || new Error("Lokaal profiel kon niet worden gelezen.");
            database.close();
            reject(error);
          };
        } catch (error) {
          database.close();
          reject(error);
        }
      };
    });
  }

  async function refreshLocalProfile() {
    const code = getLocalProfileCode();
    try {
      let profile = null;
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) profile = parsed;
      }
      if (!profile) profile = await readIndexedProfile();
      renderLocalProfile(profile, code);
    } catch (error) {
      renderLocalProfile(null, code);
      $("#fe-profile-note").textContent = `Lokale profielcache kon niet worden gelezen: ${error.message || String(error)}`;
      setMessage("Lokale profielcache kon niet worden gelezen.", "error");
    }
  }

  function syncControls() {
    $("#fe-noclip").checked = !!state.noclip;
    $("#fe-noclip").disabled = !latestSnapshot?.active;
    const speed = Math.max(1, Math.min(10, Number(state.speed) || 1));
    $("#fe-speed").value = String(speed);
    $("#fe-speed").disabled = !latestSnapshot?.active;
    $("#fe-speed-value").textContent = `${speed}×`;
    shortcutLabel.textContent = keyLabel(settings.hotkey);
    hotkeyButton.textContent = awaitingHotkey ? "Druk een toets…" : `${keyLabel(settings.hotkey)} wijzigen`;
    $("#fe-hotkey-help").textContent = `Actief: ${keyLabel(settings.hotkey)}.`;
  }

  function savePresets() {
    if (!writeJSON(PRESETS_KEY, presets)) {
      setMessage("Presets konden niet in deze browser worden opgeslagen.", "error");
      return false;
    }
    return true;
  }

  function renderPresets() {
    const selected = presetList.value;
    presetList.replaceChildren();
    if (!presets.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Geen opgeslagen presets";
      presetList.appendChild(option);
    } else {
      for (const preset of presets) {
        const option = document.createElement("option");
        option.value = preset.name;
        option.textContent = preset.name;
        presetList.appendChild(option);
      }
      if (presets.some(preset => preset.name === selected)) presetList.value = selected;
    }
    const valid = presets.some(preset => preset.name === presetList.value);
    $("#fe-preset-apply").disabled = !valid;
    $("#fe-preset-delete").disabled = !valid;
  }

  async function teleportToSelectedPlayer() {
    const player = getPlayers(latestSnapshot).find(item => item.id === selectedPlayerId);
    if (!player) {
      setMessage("Selecteer een speler die nog in jouw huidige lobby zit.", "error");
      return;
    }
    if (!latestSnapshot?.active || player.id === latestSnapshot.playerId) {
      setMessage("Teleport is alleen beschikbaar naar een andere speler tijdens een actieve match.", "error");
      return;
    }
    const teleport = getBridge()?.teleport;
    if (typeof teleport !== "function") {
      setMessage("De gamebridge biedt geen teleportfunctie aan.", "error");
      return;
    }
    const button = $("#fe-teleport");
    button.disabled = true;
    setMessage("Eigen avatar verplaatsen…");
    try {
      const result = await teleport(player.id);
      if (!result?.ok) throw new Error(result?.error || "De gamebridge heeft de teleport niet bevestigd.");
      setMessage("De gamebridge heeft de verplaatsing van jouw avatar bevestigd.", "success");
    } catch (error) {
      setMessage(`Teleport niet uitgevoerd: ${error.message || String(error)}`, "error");
    } finally {
      renderPlayers(latestSnapshot);
    }
  }

  $("#fe-hide").addEventListener("click", () => {
    panelOpen = false;
    panel.hidden = true;
  });

  $("#fe-noclip").addEventListener("change", event => {
    state.noclip = !!event.target.checked;
    setMessage(state.noclip ? "Noclip staat aan voor jouw lokale avatar." : "Noclip staat uit.");
  });
  $("#fe-speed").addEventListener("input", event => {
    state.speed = Math.max(1, Math.min(10, Number(event.target.value) || 1));
    $("#fe-speed-value").textContent = `${state.speed}×`;
  });
  $("#fe-teleport").addEventListener("click", teleportToSelectedPlayer);

  hotkeyButton.addEventListener("click", () => {
    awaitingHotkey = true;
    syncControls();
    setMessage("Druk nu op de gewenste toets. Escape annuleert.");
  });
  $("#fe-hotkey-reset").addEventListener("click", () => {
    awaitingHotkey = false;
    settings.hotkey = "F9";
    if (saveSettings()) {
      syncControls();
      setMessage("Sneltoets hersteld naar F9.");
    }
  });

  $("#fe-preset-save").addEventListener("click", () => {
    const name = $("#fe-preset-name").value.trim().slice(0, 32);
    if (!name) {
      setMessage("Geef eerst een naam aan de preset.", "error");
      return;
    }
    const existing = presets.find(preset => preset.name.toLowerCase() === name.toLowerCase());
    if (existing && !globalThis.confirm(`Preset "${existing.name}" overschrijven?`)) return;
    const preset = {
      name,
      noclip: !!state.noclip,
      speed: Math.max(1, Math.min(10, Number(state.speed) || 1)),
      hotkey: settings.hotkey
    };
    if (existing) Object.assign(existing, preset);
    else presets.push(preset);
    if (!savePresets()) return;
    $("#fe-preset-name").value = "";
    renderPresets();
    presetList.value = name;
    renderPresets();
    setMessage(`Preset "${name}" opgeslagen.`);
  });
  presetList.addEventListener("change", renderPresets);
  $("#fe-preset-apply").addEventListener("click", () => {
    const preset = presets.find(item => item.name === presetList.value);
    if (!preset) return;
    state.noclip = !!preset.noclip;
    state.speed = Math.max(1, Math.min(10, Number(preset.speed) || 1));
    settings.hotkey = typeof preset.hotkey === "string" && preset.hotkey ? preset.hotkey : "F9";
    if (saveSettings()) {
      syncControls();
      setMessage(`Preset "${preset.name}" toegepast.`);
    }
  });
  $("#fe-preset-delete").addEventListener("click", () => {
    const name = presetList.value;
    if (!name || !globalThis.confirm(`Preset "${name}" verwijderen?`)) return;
    presets = presets.filter(preset => preset.name !== name);
    if (savePresets()) {
      renderPresets();
      setMessage(`Preset "${name}" verwijderd.`);
    }
  });

  globalThis.addEventListener("keydown", event => {
    if (awaitingHotkey) {
      if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (event.code === "Escape") {
        awaitingHotkey = false;
        syncControls();
        setMessage("Sneltoets wijzigen geannuleerd.");
        return;
      }
      settings.hotkey = event.code || "F9";
      awaitingHotkey = false;
      if (saveSettings()) {
        syncControls();
        setMessage(`Sneltoets ingesteld op ${keyLabel(settings.hotkey)}.`);
      }
      return;
    }

    if (event.code !== settings.hotkey || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    const isEditable = target instanceof Element &&
      (target.matches("input, textarea, select") || target.isContentEditable);
    if (isEditable) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    panelOpen = !panelOpen;
    panel.hidden = !panelOpen;
    if (panelOpen) {
      try {
        renderSnapshot(getLiveSnapshot());
      } catch (error) {
        renderSnapshot(null);
        setMessage(`Gamebridge-fout: ${error.message || String(error)}`, "error");
      }
      refreshLocalProfile();
    }
  }, true);

  function refreshFromGame() {
    if (document.hidden) return;
    try {
      const snapshot = getLiveSnapshot();
      renderSnapshot(snapshot);
    } catch (error) {
      renderSnapshot(null);
      setMessage(`Gamebridge-fout: ${error.message || String(error)}`, "error");
    }
  }

  globalThis.setInterval(refreshFromGame, 1200);
  globalThis.addEventListener("beforeunload", () => {
    state.noclip = false;
    state.speed = 1;
  });

  syncControls();
  renderPresets();
  renderLocalProfile(null, getLocalProfileCode());
  refreshLocalProfile();
  refreshFromGame();
  if (storageReadError) setMessage(storageReadError, "error");
})();
