(() => {
  "use strict";

  const ADMIN_VERSION = "1.1.0";
  const state = window.__FRENCHESCAPE_TEST_STATE__ ||
    (window.__FRENCHESCAPE_TEST_STATE__ = { noclip: false, speed: 1 });

  // Tiny, always-visible version label on the GitHub-hosted admin build.
  const versionBadge = document.createElement("div");
  versionBadge.id = "fe-version-badge";
  versionBadge.textContent = `Admin Version ${ADMIN_VERSION}`;
  versionBadge.setAttribute("aria-label", `Frenchescape Admin Version ${ADMIN_VERSION}`);
  document.body.appendChild(versionBadge);

  // The admin panel is part of this build and is no longer hidden behind a query string.
  const panel = document.createElement("aside");
  panel.id = "frenchescape-admin-panel";
  panel.setAttribute("aria-label", "Frenchescape Admin Panel");
  panel.hidden = true;
  panel.innerHTML = `
    <div class="fe-panel-head">
      <div>
        <div class="fe-eyebrow">FRENCHESCAPE · ADMIN</div>
        <div class="fe-title">Admin Panel <span class="fe-shortcut">F9</span></div>
        <div class="fe-room" id="fe-room">Startscherm · geen actieve kamer</div>
      </div>
      <button class="fe-close" id="fe-hide" type="button" aria-label="Minimaliseer adminpanel">×</button>
    </div>
    <div class="fe-panel-body">
      <div class="fe-lobby-note">
        <strong>Party browser niet beschikbaar</strong>
        <span>Deze game-build kan alleen een kamer opzoeken met de bestaande 4-lettercode. Er is geen publieke lijst/API om alle kamers zonder code te ontdekken of te joinen.</span>
      </div>
      <label class="fe-toggle-row" for="fe-noclip">
        <span><strong>Noclip</strong><small>Alleen voor jouw lokale avatar</small></span>
        <input id="fe-noclip" type="checkbox" disabled>
      </label>
      <div class="fe-control">
        <div class="fe-label-row"><label for="fe-speed">Bewegingssnelheid</label><strong id="fe-speed-value">1×</strong></div>
        <input id="fe-speed" type="range" min="1" max="10" step="1" value="1" disabled>
        <div class="fe-range-labels"><span>1×</span><span>10×</span></div>
      </div>
      <div class="fe-control">
        <label for="fe-target">Teleport naar speler</label>
        <select id="fe-target" disabled><option value="">Nog geen spelers beschikbaar</option></select>
        <button id="fe-teleport" class="fe-action" type="button" disabled>Teleporteer mijn avatar</button>
        <div id="fe-message" class="fe-message" role="status" aria-live="polite">Admin Panel staat klaar. Start of join een spel om de tools te activeren.</div>
      </div>
      <div class="fe-player-section">
        <div class="fe-label-row"><strong>Spelers in kamer</strong><span id="fe-count">0</span></div>
        <ul id="fe-players" class="fe-players"><li class="fe-empty">Nog niet verbonden met een kamer</li></ul>
      </div>
      <p class="fe-footnote">De status is gebaseerd op lastSeen. Bij sommige rollen, waaronder de oorspronkelijke Warden-client, kan die update achterlopen. “Geen recente update” betekent daarom niet zeker dat iemand offline is.</p>
      <p class="fe-warning">Alleen lokale bediening: noclip, snelheid en teleport veranderen jouw eigen avatar. Kicken en Ducats wijzigen zijn niet beschikbaar: er is geen geverifieerde admin-API of serverautorisatie voor deze acties.</p>
    </div>`;
  document.body.appendChild(panel);

  const $ = (selector) => panel.querySelector(selector);
  const noclip = $("#fe-noclip");
  const speed = $("#fe-speed");
  const speedValue = $("#fe-speed-value");
  const target = $("#fe-target");
  const teleport = $("#fe-teleport");
  const message = $("#fe-message");
  const roomLabel = $("#fe-room");
  const playerList = $("#fe-players");
  const playerCount = $("#fe-count");

  let rosterKey = "";
  let currentSnapshot = null;
  let panelOpen = false;
  let lastSessionKey = "";

  function syncControlValues() {
    noclip.checked = !!state.noclip;
    speed.value = String(Math.max(1, Math.min(10, Number(state.speed) || 1)));
    speedValue.textContent = `${speed.value}×`;
  }
  syncControlValues();

  noclip.addEventListener("change", () => {
    state.noclip = noclip.checked;
    message.textContent = state.noclip ? "Noclip staat aan voor jouw avatar." : "Noclip staat uit.";
  });

  speed.addEventListener("input", () => {
    state.speed = Math.max(1, Math.min(10, Number(speed.value) || 1));
    speedValue.textContent = `${state.speed}×`;
  });

  $("#fe-hide").addEventListener("click", () => {
    panelOpen = false;
    panel.hidden = true;
  });

  // F9 is not used by the inspected game bundle or listed among Chrome's
  // standard Windows shortcuts. The panel is available on the start screen too.
  window.addEventListener("keydown", (event) => {
    if (event.code !== "F9" || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const targetElement = event.target;
    const tagName = targetElement?.tagName;
    if (targetElement?.isContentEditable || tagName === "TEXTAREA" ||
        (tagName === "INPUT" && ["text", "search", "email", "password"].includes(targetElement.type))) return;
    event.preventDefault();
    event.stopPropagation();
    panelOpen = !panelOpen;
    panel.hidden = !panelOpen;
    if (panelOpen && !currentSnapshot) {
      message.textContent = "Startscherm: lokale tools worden actief zodra je een spel start of joint.";
    }
  }, true);

  function ageLabel(timestamp) {
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) return "geen tijdstip";
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (seconds < 2) return "zojuist";
    if (seconds < 60) return `${seconds}s geleden`;
    return `${Math.floor(seconds / 60)}m geleden`;
  }

  function activityLabel(player, snapshot) {
    if (player.id === snapshot.playerId) return "jij · actieve client";
    if (typeof player.lastSeen !== "number") return "geen statusgegevens";
    return Date.now() - player.lastSeen <= 30000 ? "recent bijgewerkt" : "geen recente update";
  }

  function renderEmptyRoster(text) {
    target.replaceChildren();
    const option = document.createElement("option");
    option.value = "";
    option.textContent = text;
    target.appendChild(option);
    target.disabled = true;
    teleport.disabled = true;
    playerList.replaceChildren();
    const item = document.createElement("li");
    item.className = "fe-empty";
    item.textContent = text;
    playerList.appendChild(item);
    playerCount.textContent = "0";
    rosterKey = "";
  }

  function renderRoster(players, snapshot) {
    const remotePlayers = players.filter((player) => player.id !== snapshot.playerId);
    const key = remotePlayers.map((player) => `${player.id}:${player.nickname}:${player.lastSeen}`).join("|");
    if (key !== rosterKey) {
      const previous = target.value;
      target.replaceChildren();
      if (remotePlayers.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Geen andere speler gevonden";
        target.appendChild(option);
      } else {
        for (const player of remotePlayers) {
          const option = document.createElement("option");
          option.value = player.id;
          option.textContent = `${player.nickname} · ${player.id.slice(0, 8)}`;
          target.appendChild(option);
        }
        target.value = remotePlayers.some((player) => player.id === previous)
          ? previous
          : remotePlayers[0].id;
      }
      rosterKey = key;
    }

    const canTeleport = !!snapshot.active && remotePlayers.length > 0 && !!target.value;
    target.disabled = !snapshot.active || remotePlayers.length === 0;
    teleport.disabled = !canTeleport;

    playerList.replaceChildren();
    for (const player of players) {
      const item = document.createElement("li");
      const main = document.createElement("span");
      const name = document.createElement("strong");
      const meta = document.createElement("small");
      const status = document.createElement("span");
      name.textContent = player.nickname || "Speler";
      meta.textContent = `${player.id} · ${player.role || "speler"} · ${ageLabel(player.lastSeen)}`;
      status.textContent = activityLabel(player, snapshot);
      status.className = player.id === snapshot.playerId || (typeof player.lastSeen === "number" && Date.now() - player.lastSeen <= 30000)
        ? "fe-status recent" : "fe-status stale";
      main.append(name, meta);
      item.append(main, status);
      playerList.appendChild(item);
    }
    if (players.length === 0) {
      const item = document.createElement("li");
      item.className = "fe-empty";
      item.textContent = "Er zijn nog geen spelers zichtbaar in deze kamer.";
      playerList.appendChild(item);
    }
    playerCount.textContent = String(players.length);
  }

  teleport.addEventListener("click", async () => {
    const api = window.__FRENCHESCAPE_TEST_API__;
    const chosen = target.value;
    if (!api || !chosen || !currentSnapshot?.active) return;
    const player = currentSnapshot.players?.find((entry) => entry.id === chosen);
    message.textContent = "Lokale positie wordt aangepast…";
    try {
      const result = await api.teleport(chosen);
      message.textContent = result?.ok
        ? `Je avatar is verplaatst naar ${player?.nickname || "de gekozen speler"}.`
        : (result?.error || "Teleport kon niet worden uitgevoerd.");
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : "Teleport kon niet worden uitgevoerd.";
    }
  });

  function update() {
    const api = window.__FRENCHESCAPE_TEST_API__;
    let snapshot = null;
    try { snapshot = api?.getSnapshot?.() || null; } catch { snapshot = null; }

    syncControlValues();

    if (!snapshot) {
      currentSnapshot = null;
      panel.hidden = !panelOpen;
      roomLabel.textContent = "Startscherm · geen actieve kamer";
      noclip.disabled = true;
      speed.disabled = true;
      renderEmptyRoster("Start of join een kamer om spelers te zien");
      if (lastSessionKey !== "none") {
        message.textContent = "Lobby: de officiële game vereist een kamer-code. Lokale tools worden actief zodra je een spel start of joint.";
      }
      lastSessionKey = "none";
      return;
    }

    currentSnapshot = snapshot;
    panel.hidden = !panelOpen;
    const modeNames = { versus: "Versus", coop: "Co-op" };
    const mode = modeNames[snapshot.gameMode] || snapshot.gameMode || "Game";
    const role = snapshot.isMonster ? "Warden" : "Overlever";
    const phase = snapshot.active
      ? (snapshot.gameState === "PAUSED" ? "gepauzeerd" : "actief")
      : "lobby";
    roomLabel.textContent = `Kamer ${snapshot.roomCode} · ${mode} · ${role} · ${phase}`;

    noclip.disabled = false;
    speed.disabled = false;
    renderRoster(Array.isArray(snapshot.players) ? snapshot.players : [], snapshot);

    const sessionKey = `${snapshot.roomCode}:${snapshot.gameMode}:${snapshot.gameState}:${snapshot.playerId}`;
    if (sessionKey !== lastSessionKey) {
      message.textContent = snapshot.active
        ? "Admin-tools actief voor jouw lokale avatar."
        : "Kamer gevonden. Noclip en snelheid kun je alvast instellen; teleport wordt actief zodra de ronde start.";
      lastSessionKey = sessionKey;
    }
  }

  update();
  window.setInterval(update, 800);
  window.setInterval(() => {
    const api = window.__FRENCHESCAPE_TEST_API__;
    try {
      const snapshot = api?.getSnapshot?.();
      if (snapshot?.active) api.heartbeat?.();
    } catch { /* De game blijft onafhankelijk van het adminpanel functioneren. */ }
  }, 6000);
})();
