(() => {
  "use strict";

  const VERSION = "2.2.0";
  const GAME_DATABASE_URL = "https://francais-escaperoom-default-rtdb.europe-west1.firebasedatabase.app";
  const ADMIN_EMAILS = new Set([
    "pepijn.coo@gmail.com",
    "pepijn.cooreman@gmail.com",
    "pepke.alt@gmail.com"
  ]);
  const ADMIN_AUTH_CONFIG = {
    apiKey: "AIzaSyDS5VqbQq5zB5zKtsFJqiaWTXuE9IQHh1I",
    authDomain: "admin-panel-c0fd6.firebaseapp.com",
    projectId: "admin-panel-c0fd6",
    appId: "1:524842629034:web:75ac462713d72ea1df5dd3"
  };
  const SETTINGS_KEY = "frenchescape.admin.settings.v1";
  const PRESETS_KEY = "frenchescape.admin.presets.v1";
  const PRESETS_MIGRATED_KEY = "frenchescape.admin.presets.cloud-migrated.v1";
  const PRESETS_DOCUMENT_PATH = ["adminSettings", "presets"];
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
  let localPresetsMerged = readJSON(PRESETS_MIGRATED_KEY, false) === true;
  let presets = Array.isArray(savedPresets)
    ? savedPresets.filter(item => item && typeof item.name === "string")
    : [];
  let awaitingHotkey = false;
  let panelOpen = false;
  let latestSnapshot = null;
  let messageTimer = null;
  let lastConnectionStatus = "";
  let adminAuth = null;
  let adminFirestore = null;
  let adminUser = null;
  let authStatus = "loading";
  let authMessage = "";
  let loginRequested = false;
  let presetsReady = false;
  let presetWriteInProgress = false;
  let presetSyncPromise = null;
  let presetsLoadedForUid = "";
  const remoteControls = new Map();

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
        <div class="fe-eyebrow">FRENCHESCAPE</div>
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
      <div class="fe-message" id="fe-message" role="status" aria-live="polite">Wachten op de game…</div>
      <section class="fe-tab-page active" data-page="dashboard">
        <div class="fe-card">
          <div class="fe-section-title">Huidige sessie <span id="fe-connection" class="fe-pill">Wachten</span></div>
          <dl class="fe-details">
            <div><dt>Speler</dt><dd id="fe-self-name">—</dd></div>
            <div><dt>Speler-ID</dt><dd id="fe-self-id">—</dd></div>
            <div><dt>Rol</dt><dd id="fe-self-role">—</dd></div>
            <div><dt>Lobbycode</dt><dd id="fe-current-room">—</dd></div>
            <div><dt>Lobbyspelers</dt><dd id="fe-player-count">—</dd></div>
          </dl>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Teams in huidige lobby</div>
          <div id="fe-dashboard-team-summary" class="fe-team-summary">Geen live teamgegevens.</div>
          <p class="fe-helper">Alleen rollen en spelers die de gamebridge deelt.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="lobbies">
        <div class="fe-card">
          <div class="fe-section-title">Huidige lobby</div>
          <div id="fe-lobby-info" class="fe-muted">Nog geen lobbygegevens beschikbaar.</div>
          <p class="fe-helper">Open lobby's worden niet door de game gedeeld.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="players">
        <div class="fe-card">
          <div class="fe-section-title">Spelers in huidige lobby <span id="fe-count" class="fe-pill">0</span></div>
          <div id="fe-team-summary" class="fe-team-summary">Warden: — · Vluchters: 0</div>
          <p class="fe-helper">Elke speler heeft eigen acties. Teleport verplaatst jou naar die speler; Bring verplaatst die speler naar jouw positie. Freeze en Possess zijn afzonderlijke aan/uit-toggles per speler.</p>
          <ul id="fe-players" class="fe-players"><li class="fe-empty">Geen live spelersgegevens.</li></ul>
          <p id="fe-remote-status" class="fe-helper" aria-live="polite">Geen actieve spelerbediening.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="profile">
        <div class="fe-card">
          <div class="fe-section-title">Mijn profiel <span id="fe-profile-source" class="fe-pill">Lokaal</span></div>
          <dl class="fe-details">
            <div><dt>Accountcode</dt><dd id="fe-profile-code">—</dd></div>
            <div><dt>Naam</dt><dd id="fe-profile-name">—</dd></div>
            <div><dt>Ducats</dt><dd id="fe-profile-ducats">—</dd></div>
            <div><dt>Cosmetica</dt><dd id="fe-profile-unlocks">—</dd></div>
          </dl>
          <p id="fe-profile-note" class="fe-helper">Lokale cache · niet bevestigd door de server.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Cloud</div>
          <p class="fe-helper">Cloudwijzigingen niet beschikbaar.</p>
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
          <p class="fe-helper">Alleen jouw client.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Franse vragen</div>
          <label class="fe-toggle-row"><span><strong>Automatische antwoorden in live wedstrijden</strong><small>Niet beschikbaar: de overlay krijgt geen ondersteund vraag-/antwoord-event.</small></span><input id="fe-french-auto-answer" type="checkbox" disabled></label>
          <p class="fe-helper">Ik voeg geen functie toe die een live wedstrijdvraag overslaat of een niet gegeven antwoord als juist naar de database schrijft. Voor ontwikkeltests kan de game-eigenaar een afzonderlijke privé-oefenmodus met testgegevens aanbieden.</p>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Serverbeheer</div>
          <p class="fe-helper">Deze acties schrijven via de bestaande Realtime Database REST-interface. Possess spiegelt positie en is geen volledige overdracht van toetsen, interacties of animaties.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="presets">
        <div class="fe-card">
          <div class="fe-section-title">Lokale presets</div>
          <input id="fe-preset-name" class="fe-text-input" maxlength="32" placeholder="Naam voor opslaan/hernoemen…" autocomplete="off">
          <button id="fe-preset-save" class="fe-action" type="button">Huidige instellingen opslaan</button>
          <select id="fe-preset-list" aria-label="Opgeslagen presets"><option value="">Geen opgeslagen presets</option></select>
          <button id="fe-preset-rename" class="fe-secondary" type="button" disabled>Geselecteerde preset hernoemen</button>
          <div class="fe-button-grid"><button id="fe-preset-apply" class="fe-secondary" type="button" disabled>Toepassen</button><button id="fe-preset-delete" class="fe-secondary fe-danger" type="button" disabled>Verwijderen</button></div>
          <p id="fe-preset-status" class="fe-helper" role="status" aria-live="polite">Wachten op adminlogin voor cloudsynchronisatie.</p>
        </div>
      </section>

      <section class="fe-tab-page" data-page="settings">
        <div class="fe-card">
          <div class="fe-section-title">Admin-sessie</div>
          <p id="fe-auth-identity" class="fe-helper">Authenticatie controleren…</p>
          <button id="fe-auth-logout" class="fe-secondary" type="button" disabled>Uitloggen</button>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Paneeltoets</div>
          <div class="fe-setting-row"><span><strong>Openen / sluiten</strong><small id="fe-hotkey-help">Druk op de ingestelde toets.</small></span><button id="fe-hotkey" class="fe-secondary" type="button">F9 wijzigen</button></div>
          <button id="fe-hotkey-reset" class="fe-link" type="button">Herstel F9</button>
        </div>
        <div class="fe-card">
          <div class="fe-section-title">Instellingen</div>
          <p class="fe-helper">Standaardtoets: F9.</p>
        </div>
      </section>
    </div>`;
  document.body.appendChild(panel);

  const loginModal = document.createElement("div");
  loginModal.id = "fe-admin-auth-modal";
  loginModal.hidden = true;
  loginModal.innerHTML = `
    <section class="fe-auth-card" role="dialog" aria-modal="true" aria-labelledby="fe-auth-title">
      <div class="fe-eyebrow">FRENCHESCAPE</div>
      <h2 id="fe-auth-title">Admin-panel inloggen</h2>
      <p class="fe-auth-description">Log in met het geautoriseerde adminaccount.</p>
      <p id="fe-auth-message" class="fe-auth-message" role="status" aria-live="polite"></p>
      <div class="fe-auth-actions">
        <button id="fe-auth-google" class="fe-action" type="button">Doorgaan met Google</button>
        <button id="fe-auth-close" class="fe-secondary" type="button">Sluiten</button>
      </div>
    </section>`;
  document.body.appendChild(loginModal);

  const $ = selector => panel.querySelector(selector);
  const $auth = selector => loginModal.querySelector(selector);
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
        if (box.dataset.kind === kind) box.textContent = "Gereed.";
      }, 5000);
    }
  }

  function updateAuthUi() {
    const status = $auth("#fe-auth-message");
    const googleButton = $auth("#fe-auth-google");
    if (status) {
      status.textContent = authMessage || (authStatus === "loading" || authStatus === "checking"
        ? "Authenticatie wordt gecontroleerd…"
        : "Alleen de toegestane Google-accounts krijgen toegang.");
      status.dataset.kind = authStatus === "error" || authStatus === "denied" ? "error" : "info";
    }
    if (googleButton) {
      googleButton.disabled = !adminAuth || !["signed-out", "denied", "error"].includes(authStatus);
    }
    $("#fe-auth-identity").textContent = adminUser?.email || "Niet ingelogd";
    $("#fe-auth-logout").disabled = authStatus !== "authorized";
  }

  function showLoginModal() {
    loginRequested = true;
    loginModal.hidden = false;
    updateAuthUi();
    if (["signed-out", "denied", "error"].includes(authStatus)) {
      $auth("#fe-auth-google").focus();
    }
  }

  function hideLoginModal() {
    loginRequested = false;
    loginModal.hidden = true;
  }

  function closePanelForUnauthenticatedUser() {
    stopRemoteControl("Remote bediening gestopt omdat de admin-sessie is gesloten.");
    panelOpen = false;
    awaitingHotkey = false;
    panel.hidden = true;
    state.noclip = false;
    state.speed = 1;
    presetsReady = false;
    presetsLoadedForUid = "";
    setPresetStatus("Wachten op adminlogin voor cloudsynchronisatie.");
    renderPresets();
    syncControls();
  }

  function getAuthErrorMessage(error) {
    if (error?.code === "auth/too-many-requests") {
      return "Te veel pogingen. Wacht even en probeer opnieuw.";
    }
    if (error?.code === "auth/network-request-failed") {
      return "Geen verbinding met Firebase Authentication.";
    }
    if (error?.code === "auth/unauthorized-domain") {
      return "Deze website staat niet in de Firebase Authorized domains.";
    }
    if (error?.code === "auth/popup-blocked") {
      return "De Google-inlogpopup is geblokkeerd door de browser.";
    }
    if (error?.code === "auth/popup-closed-by-user") {
      return "De Google-inlogin is gesloten voordat deze was voltooid.";
    }
    return "Google-inloggen is niet gelukt. Controleer Firebase Authentication-instellingen.";
  }

  async function verifyGoogleAdminUser(user) {
    authStatus = "checking";
    authMessage = "Google-account controleren…";
    updateAuthUi();
    let tokenResult;
    try {
      tokenResult = await user.getIdTokenResult();
    } catch {
      authStatus = "error";
      authMessage = "Google-account kon niet worden gecontroleerd. Controleer je verbinding.";
      adminUser = null;
      closePanelForUnauthenticatedUser();
      updateAuthUi();
      return;
    }
    if (adminAuth.currentUser?.uid !== user.uid) return;

    const email = typeof tokenResult.claims.email === "string"
      ? tokenResult.claims.email.trim().toLowerCase()
      : "";
    const signInProvider = tokenResult.claims.firebase?.sign_in_provider;
    if (tokenResult.claims.email_verified !== true || signInProvider !== "google.com" ||
      !ADMIN_EMAILS.has(email)) {
      authStatus = "denied";
      authMessage = "Toegang geweigerd: gebruik een van de toegestane Google-accounts.";
      adminUser = null;
      closePanelForUnauthenticatedUser();
      updateAuthUi();
      adminAuth.signOut().catch(() => {
        authStatus = "error";
        authMessage = "Toegang geweigerd, maar uitloggen bij Firebase is mislukt.";
        updateAuthUi();
      });
      return;
    }

    adminUser = user;
    authStatus = "authorized";
    authMessage = "";
    loginModal.hidden = true;
    void loadCloudPresets(user);
    if (loginRequested) {
      loginRequested = false;
      panelOpen = true;
      panel.hidden = false;
      try {
        renderSnapshot(getLiveSnapshot());
      } catch (error) {
        renderSnapshot(null);
        setMessage(`Gamebridge-fout: ${error.message || String(error)}`, "error");
      }
      refreshLocalProfile();
    }
    updateAuthUi();
  }

  function handleAuthState(user) {
    if (user) {
      void verifyGoogleAdminUser(user);
      return;
    }

    adminUser = null;
    closePanelForUnauthenticatedUser();
    if (authStatus !== "denied" && authStatus !== "error") {
      authMessage = "";
      authStatus = "signed-out";
    }
    loginModal.hidden = !loginRequested;
    updateAuthUi();
  }

  function initializeAdminAuth() {
    try {
      const sdk = globalThis.firebase;
      if (!sdk || typeof sdk.initializeApp !== "function" || typeof sdk.auth !== "function") {
        throw new Error("Firebase Authentication SDK is niet beschikbaar.");
      }
      const app = sdk.apps.find(item => item.name === "frenchescape-admin-auth") ||
        sdk.initializeApp(ADMIN_AUTH_CONFIG, "frenchescape-admin-auth");
      adminAuth = sdk.auth(app);
      adminFirestore = sdk.firestore(app);
      updateAuthUi();
      adminAuth.setPersistence(sdk.auth.Auth.Persistence.SESSION).then(() => {
        adminAuth.onAuthStateChanged(handleAuthState, () => {
          authStatus = "error";
          authMessage = "Firebase Authentication-status kon niet worden geladen.";
          closePanelForUnauthenticatedUser();
          updateAuthUi();
        });
      }).catch(() => {
        authStatus = "error";
        authMessage = "Firebase-sessie kon niet worden gestart. Controleer de Authorized domains.";
        updateAuthUi();
      });
    } catch {
      authStatus = "error";
      authMessage = "Firebase Authentication kon niet worden gestart.";
      updateAuthUi();
    }
  }

  function saveSettings(hotkey = settings.hotkey) {
    if (!writeJSON(SETTINGS_KEY, { hotkey })) {
      setMessage("Instellingen konden niet in deze browser worden opgeslagen.", "error");
      return false;
    }
    settings.hotkey = hotkey;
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

  function remoteModeFor(playerId) {
    return remoteControls.get(playerId)?.mode || "off";
  }

  function syncPlayerActionButtons() {
    playerList.querySelectorAll(".fe-player-card").forEach(card => {
      const playerId = card.dataset.playerId;
      const mode = remoteModeFor(playerId);
      const freeze = card.querySelector('[data-player-action="freeze"]');
      const possess = card.querySelector('[data-player-action="possess"]');
      if (freeze) {
        freeze.textContent = mode === "freeze" ? "Freeze · AAN" : "Freeze · UIT";
        freeze.setAttribute("aria-pressed", String(mode === "freeze"));
        freeze.dataset.active = String(mode === "freeze");
      }
      if (possess) {
        possess.textContent = mode === "possess" ? "Possess · AAN" : "Possess · UIT";
        possess.setAttribute("aria-pressed", String(mode === "possess"));
        possess.dataset.active = String(mode === "possess");
      }
    });
  }

  function makePlayerAction(label, action, player, disabled = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "fe-player-action";
    button.textContent = label;
    button.dataset.playerAction = action;
    button.dataset.playerId = player.id;
    button.disabled = disabled;
    return button;
  }

  function renderPlayers(snapshot) {
    const players = getPlayers(snapshot);
    const wardens = players.filter(player => player.role === "Warden");
    const runners = players.filter(player => player.role !== "Warden");
    const wardenNames = wardens.map(player => player.nickname).join(", ") || "—";
    const runnerNames = runners.map(player => player.nickname).join(", ") || "—";
    const teamSummary = `Warden (${wardens.length}): ${wardenNames} · Vluchters (${runners.length}): ${runnerNames}`;
    $("#fe-team-summary").textContent = teamSummary;
    $("#fe-dashboard-team-summary").textContent = teamSummary;
    playerCount.textContent = String(players.length);
    playerList.replaceChildren();

    if (!players.length) {
      const empty = document.createElement("li");
      empty.className = "fe-empty";
      empty.textContent = "Geen spelers beschikbaar via de gamebridge.";
      playerList.appendChild(empty);
      return;
    }

    for (const player of players) {
      const isSelf = player.id === snapshot?.playerId;
      const valid = !!snapshot?.active && !isSelf;
      const item = document.createElement("li");
      item.className = "fe-player-card";
      item.dataset.playerId = player.id;

      const header = document.createElement("div");
      header.className = "fe-player-meta";
      const identity = document.createElement("div");
      identity.className = "fe-player-identity";
      const name = document.createElement("strong");
      name.textContent = `${player.nickname}${isSelf ? " (jij)" : ""}`;
      const summary = document.createElement("small");
      summary.textContent = `${player.role} · ${formatPosition(player)} · ${player.id}`;
      identity.append(name, summary);
      const seen = document.createElement("small");
      seen.className = "fe-player-seen";
      seen.textContent = formatLastSeen(player.lastSeen);
      header.append(identity, seen);

      const actions = document.createElement("div");
      actions.className = "fe-player-actions";
      const teleport = makePlayerAction("Teleport", "teleport", player,
        !valid || typeof getBridge()?.teleport !== "function");
      teleport.title = "Verplaats jouw avatar naar deze speler";
      const bring = makePlayerAction("Bring", "bring", player, !valid);
      bring.title = "Verplaats deze speler naar jouw huidige positie";
      const freeze = makePlayerAction("Freeze · UIT", "freeze", player, !valid && remoteModeFor(player.id) !== "freeze");
      freeze.title = "Zet de huidige positie vast; klik opnieuw om uit te schakelen";
      freeze.setAttribute("aria-pressed", "false");
      const possess = makePlayerAction("Possess · UIT", "possess", player, !valid && remoteModeFor(player.id) !== "possess");
      possess.title = "Laat deze speler jouw positie volgen; klik opnieuw om uit te schakelen";
      possess.setAttribute("aria-pressed", "false");
      actions.append(teleport, bring, freeze, possess);

      actions.addEventListener("click", event => {
        const button = event.target.closest("button[data-player-action]");
        if (!button || button.disabled) return;
        const playerId = button.dataset.playerId;
        const action = button.dataset.playerAction;
        if (action === "teleport") void teleportToPlayer(playerId);
        else if (action === "bring") void bringPlayer(playerId);
        else if (action === "freeze") void toggleFreeze(playerId);
        else if (action === "possess") void togglePossess(playerId);
      });

      item.append(header, actions);
      playerList.appendChild(item);
    }
    syncPlayerActionButtons();
  }

  function renderSnapshot(snapshot) {
    latestSnapshot = snapshot && typeof snapshot === "object" ? snapshot : null;
    const connected = !!(latestSnapshot && typeof latestSnapshot.roomCode === "string" && latestSnapshot.roomCode);
    const players = connected ? getPlayers(latestSnapshot) : [];
    const roomCode = connected ? latestSnapshot.roomCode : "—";
    const role = latestSnapshot?.isMonster ? "Warden" : latestSnapshot ? "Vluchter" : "—";
    const self = connected ? players.find(player => player.id === latestSnapshot.playerId) : null;
    const connectionStatus = connected ? "Verbonden" : "Geen gamesessie";
    validateRemoteControls(connected ? latestSnapshot : null);
    if (connectionStatus !== lastConnectionStatus) {
      lastConnectionStatus = connectionStatus;
      setMessage(connectionStatus);
    }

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
      ? "Lokale cache · serverstatus onbekend."
      : "Geen lokale cache.";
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

  function normalizePreset(preset) {
    if (!preset || typeof preset !== "object" || Array.isArray(preset)) return null;
    const name = typeof preset.name === "string" ? preset.name.trim() : "";
    if (!name || name.length > 32 || typeof preset.noclip !== "boolean") return null;
    if (!Number.isInteger(preset.speed) || preset.speed < 1 || preset.speed > 10) return null;
    if (typeof preset.hotkey !== "string" || !preset.hotkey || preset.hotkey.length > 32) return null;
    return { name, noclip: preset.noclip, speed: preset.speed, hotkey: preset.hotkey };
  }

  function setPresetStatus(text, kind = "info") {
    const status = $("#fe-preset-status");
    status.textContent = text;
    status.dataset.kind = kind;
  }

  async function loadCloudPresets(user) {
    if (authStatus !== "authorized" || adminUser?.uid !== user.uid) return;
    if (presetSyncPromise) {
      await presetSyncPromise;
      if (!presetsReady || presetsLoadedForUid !== user.uid) return loadCloudPresets(user);
      return;
    }
    if (!adminFirestore) {
      setPresetStatus("Firestore is niet beschikbaar; presets zijn uitgeschakeld.", "error");
      return;
    }

    presetsReady = false;
    setPresetStatus("Cloudpresets laden en lokale presets samenvoegen…");
    renderPresets();
    const syncPromise = (async () => {
      try {
        const docRef = adminFirestore.collection(PRESETS_DOCUMENT_PATH[0]).doc(PRESETS_DOCUMENT_PATH[1]);
        const snapshot = await docRef.get();
        const remoteData = snapshot.exists ? snapshot.data() : null;
        const remoteValues = snapshot.exists ? remoteData?.presets : [];
        if (!Array.isArray(remoteValues)) {
          throw new Error("Cloudpresetdocument heeft geen geldige presets-lijst.");
        }

        const merged = new Map();
        let needsWrite = !snapshot.exists;
        for (const value of remoteValues) {
          const preset = normalizePreset(value);
          if (!preset) throw new Error("Cloud bevat een ongeldige preset; er is niets overschreven.");
          const key = preset.name.toLowerCase();
          if (merged.has(key)) {
            needsWrite = true;
            continue;
          }
          merged.set(key, preset);
        }

        let skippedLocal = 0;
        if (!localPresetsMerged || !snapshot.exists) {
          for (const value of presets) {
            const preset = normalizePreset(value);
            if (!preset) {
              skippedLocal += 1;
              continue;
            }
            const key = preset.name.toLowerCase();
            if (merged.has(key)) {
              skippedLocal += 1;
              continue;
            }
            merged.set(key, preset);
            needsWrite = true;
          }
        }

        const nextPresets = Array.from(merged.values());
        if (needsWrite) {
          await docRef.set({
            presets: nextPresets,
            updatedAt: globalThis.firebase.firestore.FieldValue.serverTimestamp()
          });
        }
        if (adminUser?.uid !== user.uid || authStatus !== "authorized") return;

        presets = nextPresets;
        presetsLoadedForUid = user.uid;
        presetsReady = true;
        const cached = writeJSON(PRESETS_KEY, presets);
        const migrationFlagSaved = writeJSON(PRESETS_MIGRATED_KEY, true);
        localPresetsMerged = migrationFlagSaved;
        renderPresets();
        if (!cached) {
          setPresetStatus("Cloudsync gereed; lokale cache kon niet worden bijgewerkt.", "error");
        } else if (!migrationFlagSaved) {
          setPresetStatus("Cloudsync gereed, maar de lokale migratiestatus kon niet worden opgeslagen.", "error");
        } else if (skippedLocal) {
          setPresetStatus(`Cloudsync gereed; ${skippedLocal} lokale duplicaat/ongeldige preset(s) niet overgenomen.`);
        } else {
          setPresetStatus("Presets gesynchroniseerd met de admin-cloud.");
        }
      } catch (error) {
        presetsReady = false;
        setPresetStatus(`Cloudpresets niet geladen/opgeslagen: ${error.message || String(error)}`, "error");
        setMessage("Cloudpresets zijn niet beschikbaar; presetacties zijn uitgeschakeld.", "error");
        renderPresets();
      }
    })();
    presetSyncPromise = syncPromise;
    await syncPromise;
    if (presetSyncPromise === syncPromise) presetSyncPromise = null;
  }

  async function savePresets(nextPresets) {
    if (!presetsReady || !adminFirestore || !adminUser || authStatus !== "authorized") {
      setMessage("Cloudpresets zijn nog niet gereed; er is niets opgeslagen.", "error");
      return false;
    }
    if (presetWriteInProgress) {
      setMessage("Er wordt al een presetwijziging opgeslagen.", "error");
      return false;
    }
    const normalized = nextPresets.map(normalizePreset);
    if (normalized.some(preset => !preset)) {
      setMessage("Presetgegevens zijn ongeldig; er is niets opgeslagen.", "error");
      return false;
    }
    const names = new Set();
    for (const preset of normalized) {
      const name = preset.name.toLowerCase();
      if (names.has(name)) {
        setMessage("Presetnamen moeten uniek zijn.", "error");
        return false;
      }
      names.add(name);
    }

    presetWriteInProgress = true;
    renderPresets();
    try {
      await adminFirestore.collection(PRESETS_DOCUMENT_PATH[0]).doc(PRESETS_DOCUMENT_PATH[1]).set({
        presets: normalized,
        updatedAt: globalThis.firebase.firestore.FieldValue.serverTimestamp()
      });
      presets = normalized;
      renderPresets();
      const cached = writeJSON(PRESETS_KEY, presets);
      const migrationFlagSaved = writeJSON(PRESETS_MIGRATED_KEY, true);
      localPresetsMerged = migrationFlagSaved;
      if (cached && migrationFlagSaved) {
        setPresetStatus("Presets opgeslagen in de admin-cloud.");
      } else {
        setPresetStatus("Cloudopslag gelukt; lokale cache of migratiestatus kon niet worden bijgewerkt.", "error");
      }
      return true;
    } catch (error) {
      const detail = error?.code === "permission-denied"
        ? "Firestore heeft de schrijfactie geweigerd. Controleer adminclaim en database rules."
        : `Cloudopslag mislukt: ${error.message || String(error)}`;
      setPresetStatus(detail, "error");
      setMessage("Presetwijziging niet opgeslagen in Firebase.", "error");
      return false;
    } finally {
      presetWriteInProgress = false;
      renderPresets();
    }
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
    const ready = presetsReady && !presetWriteInProgress;
    const valid = ready && presets.some(preset => preset.name === presetList.value);
    $("#fe-preset-name").disabled = !ready;
    $("#fe-preset-save").disabled = !ready;
    presetList.disabled = !ready;
    $("#fe-preset-apply").disabled = !valid;
    $("#fe-preset-delete").disabled = !valid;
    $("#fe-preset-rename").disabled = !valid;
  }

  function databaseUrl(parts) {
    const path = parts.map(part => encodeURIComponent(String(part))).join("/");
    return `${GAME_DATABASE_URL}/${path}.json`;
  }

  async function readGameNode(parts) {
    const response = await fetch(databaseUrl(parts), { method: "GET", cache: "no-store" });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Database lezen mislukt (${response.status})${detail ? `: ${detail.slice(0, 180)}` : ""}`);
    }
    return response.json();
  }

  async function patchGameNode(parts, values) {
    const response = await fetch(databaseUrl(parts), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(values)
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Database schrijven geweigerd (${response.status})${detail ? `: ${detail.slice(0, 180)}` : ""}`);
    }
    return true;
  }

  function playerDatabasePath(snapshot, player) {
    if (!snapshot?.roomCode || !player?.id) throw new Error("Lobby of speler ontbreekt.");
    if (player.id === snapshot.monsterPlayerId || player.role === "Warden") {
      return ["rooms", snapshot.roomCode, "monster"];
    }
    return ["rooms", snapshot.roomCode, "players", player.id];
  }

  function selfDatabasePath(snapshot) {
    if (!snapshot?.roomCode || !snapshot?.playerId) throw new Error("Eigen gamesessie ontbreekt.");
    return snapshot.isMonster
      ? ["rooms", snapshot.roomCode, "monster"]
      : ["rooms", snapshot.roomCode, "players", snapshot.playerId];
  }

  function remoteTarget(playerId) {
    const snapshot = latestSnapshot;
    if (!snapshot?.active) throw new Error("Er is geen actieve match.");
    const player = getPlayers(snapshot).find(item => item.id === playerId);
    if (!player) throw new Error("Deze speler zit niet meer in jouw huidige lobby.");
    if (player.id === snapshot.playerId) throw new Error("Je kunt deze actie niet op jezelf uitvoeren.");
    return player;
  }

  function setRemoteStatus(message, kind = "info") {
    const element = $("#fe-remote-status");
    element.textContent = message;
    element.dataset.kind = kind;
  }

  function stopPlayerRemoteControl(playerId, message = "Spelerbediening gestopt.") {
    const control = remoteControls.get(playerId);
    if (control?.timer !== null && control?.timer !== undefined) {
      globalThis.clearInterval(control.timer);
    }
    remoteControls.delete(playerId);
    syncPlayerActionButtons();
    if (message) setRemoteStatus(message);
  }

  function stopRemoteControl(message = "Alle spelerbediening gestopt.") {
    for (const control of remoteControls.values()) {
      if (control.timer !== null) globalThis.clearInterval(control.timer);
    }
    remoteControls.clear();
    syncPlayerActionButtons();
    setRemoteStatus(message);
  }

  function validateRemoteControls(snapshot) {
    for (const [playerId, control] of remoteControls.entries()) {
      const targetStillPresent = snapshot && getPlayers(snapshot).some(player => player.id === playerId);
      if (!snapshot?.active || snapshot.roomCode !== control.roomCode || !targetStillPresent) {
        stopPlayerRemoteControl(playerId, `${control.mode === "freeze" ? "Freeze" : "Possess"} gestopt: lobby of speler niet meer beschikbaar.`);
      }
    }
  }

  async function bringPlayer(playerId) {
    try {
      const target = remoteTarget(playerId);
      if (remoteControls.has(target.id)) {
        stopPlayerRemoteControl(target.id, `Actieve bediening op ${target.nickname} gestopt voor Bring.`);
      }
      const snapshot = latestSnapshot;
      const selfPath = selfDatabasePath(snapshot);
      const selfRecord = await readGameNode(selfPath);
      const x = Number(snapshot.position?.x ?? selfRecord?.x);
      const y = Number(snapshot.position?.y ?? selfRecord?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Jouw huidige positie is niet beschikbaar.");
      const targetPath = playerDatabasePath(snapshot, target);
      const update = { x: Math.round(x), y: Math.round(y) };
      if (Number.isFinite(Number(selfRecord?.angle))) update.angle = Number(selfRecord.angle);
      await patchGameNode(targetPath, update);
      setRemoteStatus(`${target.nickname} is naar jouw huidige positie verplaatst.`, "success");
      setMessage(`Bring uitgevoerd voor ${target.nickname}.`, "success");
    } catch (error) {
      setRemoteStatus(error.message || String(error), "error");
      setMessage(`Bring mislukt: ${error.message || String(error)}`, "error");
    }
  }

  async function toggleFreeze(playerId) {
    const existing = remoteControls.get(playerId);
    if (existing?.mode === "freeze") {
      stopPlayerRemoteControl(playerId, "Freeze uitgeschakeld.");
      return;
    }
    try {
      const target = remoteTarget(playerId);
      if (existing) stopPlayerRemoteControl(playerId, "Vorige bediening op deze speler gestopt.");
      const snapshot = latestSnapshot;
      const path = playerDatabasePath(snapshot, target);
      const record = await readGameNode(path);
      const x = Number(record?.x ?? target.x);
      const y = Number(record?.y ?? target.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("De huidige positie van de speler is niet beschikbaar.");
      const fixed = { x: Math.round(x), y: Math.round(y) };
      if (Number.isFinite(Number(record?.angle))) fixed.angle = Number(record.angle);
      const control = {
        mode: "freeze",
        playerId: target.id,
        roomCode: snapshot.roomCode,
        timer: null,
        busy: false,
        fixed
      };
      remoteControls.set(target.id, control);
      syncPlayerActionButtons();
      setRemoteStatus(`Freeze AAN voor ${target.nickname} op x ${fixed.x}, y ${fixed.y}. Klik opnieuw op Freeze om uit te schakelen.`, "success");
      control.timer = globalThis.setInterval(async () => {
        if (remoteControls.get(target.id) !== control || control.mode !== "freeze" || control.busy) return;
        if (latestSnapshot?.roomCode !== control.roomCode || !getPlayers(latestSnapshot).some(item => item.id === target.id)) {
          stopPlayerRemoteControl(target.id, `Freeze gestopt: ${target.nickname} heeft de lobby verlaten.`);
          return;
        }
        control.busy = true;
        try {
          await patchGameNode(path, control.fixed);
        } catch (error) {
          stopPlayerRemoteControl(target.id, `Freeze gestopt door databasefout: ${error.message || String(error)}`);
        } finally {
          control.busy = false;
        }
      }, 120);
    } catch (error) {
      setRemoteStatus(error.message || String(error), "error");
      setMessage(`Freeze niet gestart: ${error.message || String(error)}`, "error");
    }
  }

  async function togglePossess(playerId) {
    const existing = remoteControls.get(playerId);
    if (existing?.mode === "possess") {
      stopPlayerRemoteControl(playerId, "Possess uitgeschakeld.");
      return;
    }
    try {
      const target = remoteTarget(playerId);
      if (existing) stopPlayerRemoteControl(playerId, "Vorige bediening op deze speler gestopt.");
      const snapshot = latestSnapshot;
      const path = playerDatabasePath(snapshot, target);
      const control = {
        mode: "possess",
        playerId: target.id,
        roomCode: snapshot.roomCode,
        timer: null,
        busy: false,
        fixed: null
      };
      remoteControls.set(target.id, control);
      syncPlayerActionButtons();
      setRemoteStatus(`Possess AAN voor ${target.nickname}. Deze speler volgt jouw positie; klik opnieuw op Possess om uit te schakelen.`, "success");
      control.timer = globalThis.setInterval(async () => {
        if (remoteControls.get(target.id) !== control || control.mode !== "possess" || control.busy) return;
        const live = getLiveSnapshot();
        if (!live?.active || live.roomCode !== control.roomCode || !getPlayers(live).some(item => item.id === target.id)) {
          stopPlayerRemoteControl(target.id, `Possess gestopt: sessie, lobby of ${target.nickname} is niet meer beschikbaar.`);
          return;
        }
        const x = Number(live.position?.x);
        const y = Number(live.position?.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        control.busy = true;
        try {
          await patchGameNode(path, { x: Math.round(x), y: Math.round(y) });
        } catch (error) {
          stopPlayerRemoteControl(target.id, `Possess gestopt door databasefout: ${error.message || String(error)}`);
        } finally {
          control.busy = false;
        }
      }, 120);
    } catch (error) {
      setRemoteStatus(error.message || String(error), "error");
      setMessage(`Possess niet gestart: ${error.message || String(error)}`, "error");
    }
  }

  async function teleportToPlayer(playerId) {
    const player = getPlayers(latestSnapshot).find(item => item.id === playerId);
    if (!player) {
      setMessage("Deze speler zit niet meer in jouw huidige lobby.", "error");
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
    setMessage(`Jouw avatar verplaatsen naar ${player.nickname}…`);
    try {
      const result = await teleport(player.id);
      if (!result?.ok) throw new Error(result?.error || "De gamebridge heeft de teleport niet bevestigd.");
      setMessage(`Jouw avatar is lokaal naar ${player.nickname} verplaatst; synchronisatie is niet bevestigd.`, "success");
    } catch (error) {
      setMessage(`Teleport niet uitgevoerd: ${error.message || String(error)}`, "error");
    }
  }

  $("#fe-hide").addEventListener("click", () => {
    stopRemoteControl("Remote bediening gestopt omdat het paneel werd gesloten.");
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

  hotkeyButton.addEventListener("click", () => {
    awaitingHotkey = true;
    syncControls();
    setMessage("Druk nu op de gewenste toets. Escape annuleert.");
  });
  $("#fe-hotkey-reset").addEventListener("click", () => {
    awaitingHotkey = false;
    if (saveSettings("F9")) {
      syncControls();
      setMessage("Sneltoets hersteld naar F9.");
    } else {
      syncControls();
    }
  });

  $auth("#fe-auth-close").addEventListener("click", () => {
    hideLoginModal();
    authMessage = "";
    updateAuthUi();
  });
  $auth("#fe-auth-google").addEventListener("click", async () => {
    if (!adminAuth || !["signed-out", "denied", "error"].includes(authStatus)) return;
    authStatus = "checking";
    authMessage = "Google-inlogin openen…";
    updateAuthUi();
    try {
      const provider = new globalThis.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await adminAuth.signInWithPopup(provider);
    } catch (error) {
      authStatus = "signed-out";
      authMessage = getAuthErrorMessage(error);
      updateAuthUi();
    }
  });
  $("#fe-auth-logout").addEventListener("click", async () => {
    if (!adminAuth || authStatus !== "authorized") return;
    loginRequested = false;
    loginModal.hidden = true;
    try {
      await adminAuth.signOut();
    } catch {
      setMessage("Uitloggen bij Firebase is mislukt.", "error");
    }
  });

  $("#fe-preset-save").addEventListener("click", async () => {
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
    const nextPresets = existing
      ? presets.map(item => item === existing ? preset : item)
      : [...presets, preset];
    if (!await savePresets(nextPresets)) return;
    $("#fe-preset-name").value = "";
    renderPresets();
    presetList.value = name;
    renderPresets();
    setMessage(`Preset "${name}" opgeslagen.`);
  });
  presetList.addEventListener("change", renderPresets);
  $("#fe-preset-rename").addEventListener("click", async () => {
    const current = presets.find(preset => preset.name === presetList.value);
    const name = $("#fe-preset-name").value.trim().slice(0, 32);
    if (!current) {
      setMessage("Selecteer eerst een preset om te hernoemen.", "error");
      return;
    }
    if (!name) {
      setMessage("Geef eerst een nieuwe presetnaam op.", "error");
      return;
    }
    if (presets.some(preset => preset !== current && preset.name.toLowerCase() === name.toLowerCase())) {
      setMessage("Er bestaat al een preset met deze naam.", "error");
      return;
    }
    const nextPresets = presets.map(preset => preset === current ? { ...preset, name } : preset);
    if (!await savePresets(nextPresets)) return;
    renderPresets();
    presetList.value = name;
    renderPresets();
    setMessage(`Preset hernoemd naar "${name}".`);
  });
  $("#fe-preset-apply").addEventListener("click", () => {
    const preset = presets.find(item => item.name === presetList.value);
    if (!preset) return;
    const hotkey = typeof preset.hotkey === "string" && preset.hotkey ? preset.hotkey : "F9";
    if (saveSettings(hotkey)) {
      state.noclip = !!preset.noclip;
      state.speed = Math.max(1, Math.min(10, Number(preset.speed) || 1));
      syncControls();
      setMessage(`Preset "${preset.name}" toegepast.`);
    }
  });
  $("#fe-preset-delete").addEventListener("click", async () => {
    const name = presetList.value;
    if (!name || !globalThis.confirm(`Preset "${name}" verwijderen?`)) return;
    const nextPresets = presets.filter(preset => preset.name !== name);
    if (await savePresets(nextPresets)) {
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
      const hotkey = event.code || "F9";
      awaitingHotkey = false;
      if (saveSettings(hotkey)) {
        syncControls();
        setMessage(`Sneltoets ingesteld op ${keyLabel(settings.hotkey)}.`);
      } else {
        syncControls();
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
    if (authStatus !== "authorized") {
      if (loginModal.hidden) {
        showLoginModal();
      } else {
        hideLoginModal();
      }
      return;
    }
    if (panelOpen) {
      stopRemoteControl("Remote bediening gestopt omdat het paneel werd gesloten.");
      panelOpen = false;
      panel.hidden = true;
      return;
    }
    loginRequested = true;
    void verifyGoogleAdminUser(adminUser);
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
    stopRemoteControl("Pagina gesloten.");
    state.noclip = false;
    state.speed = 1;
  });

  syncControls();
  renderPresets();
  renderLocalProfile(null, getLocalProfileCode());
  refreshLocalProfile();
  refreshFromGame();
  initializeAdminAuth();
  if (storageReadError) setMessage(storageReadError, "error");
})();
