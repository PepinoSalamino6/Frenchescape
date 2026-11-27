(() => {
  "use strict";
  const params = new URLSearchParams(window.location.search);
  if (params.get("testmenu") !== "1") return;

  const state = window.__FRENCHESCAPE_TEST_STATE__ ||
    (window.__FRENCHESCAPE_TEST_STATE__ = { noclip: false, speed: 1 });

  const panel = document.createElement("aside");
  panel.id = "frenchescape-test-panel";
  panel.setAttribute("aria-label", "Frenchescape testpanel");
  panel.hidden = true;
  panel.innerHTML = `
    <div class="fe-panel-head">
      <div>
        <div class="fe-eyebrow">FRENCHESCAPE</div>
        <div class="fe-title">Lokaal testpanel</div>
        <div class="fe-room" id="fe-room">Wachten op multiplayerkamer…</div>
      </div>
      <button class="fe-close" id="fe-hide" type="button" aria-label="Verberg panel">×</button>
    </div>
    <div class="fe-panel-body">
      <label class="fe-toggle-row" for="fe-noclip">
        <span><strong>Noclip</strong><small>Lokale muurcollision uit</small></span>
        <input id="fe-noclip" type="checkbox">
      </label>
      <div class="fe-control">
        <div class="fe-label-row"><label for="fe-speed">Bewegingssnelheid</label><strong id="fe-speed-value">1×</strong></div>
        <input id="fe-speed" type="range" min="1" max="10" step="1" value="1">
        <div class="fe-range-labels"><span>1×</span><span>10×</span></div>
      </div>
      <div class="fe-control">
        <label for="fe-target">Teleport naar speler</label>
        <select id="fe-target"><option value="">Geen andere speler</option></select>
        <button id="fe-teleport" class="fe-action" type="button" disabled>Teleporteer mijn avatar</button>
        <div id="fe-message" class="fe-message" role="status" aria-live="polite"></div>
      </div>
      <div class="fe-player-section">
        <div class="fe-label-row"><strong>Spelers in kamer</strong><span id="fe-count">0</span></div>
        <ul id="fe-players" class="fe-players"></ul>
      </div>
      <p class="fe-footnote">Status is gebaseerd op lastSeen. Survivor-clients vernieuwen dit tijdens de game ongeveer elke seconde; de originele Warden-client schrijft zijn positie apart op room-niveau, zodat diens lastSeen achter kan lopen. “Geen recente update” bewijst dus niet dat iemand offline is.</p>
      <p class="fe-warning">Alle bediening geldt alleen voor jouw avatar. Dit is geen beveiligd adminrecht.</p>
    </div>`;
  document.body.appendChild(panel);
  const reopen = document.createElement("button");
  reopen.id = "fe-reopen-panel";
  reopen.type = "button";
  reopen.textContent = "Testpanel";
  reopen.hidden = true;
  document.body.appendChild(reopen);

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
  let dismissed = false;

  noclip.checked = !!state.noclip;
  speed.value = String(Math.max(1, Math.min(10, Number(state.speed) || 1)));
  speedValue.textContent = `${speed.value}×`;

  noclip.addEventListener("change", () => {
    state.noclip = noclip.checked;
    message.textContent = state.noclip ? "Noclip staat aan voor jouw avatar." : "Noclip staat uit.";
  });

  speed.addEventListener("input", () => {
    state.speed = Math.max(1, Math.min(10, Number(speed.value) || 1));
    speedValue.textContent = `${state.speed}×`;
  });

  $("#fe-hide").addEventListener("click", () => {
    dismissed = true;
    panel.hidden = true;
    reopen.hidden = false;
  });
  reopen.addEventListener("click", () => {
    dismissed = false;
    reopen.hidden = true;
    panel.hidden = false;
  });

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
    teleport.disabled = remotePlayers.length === 0 || !target.value;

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
    playerCount.textContent = String(players.length);
  }

  teleport.addEventListener("click", async () => {
    const api = window.__FRENCHESCAPE_TEST_API__;
    const chosen = target.value;
    if (!api || !chosen) return;
    const player = currentSnapshot?.players?.find((entry) => entry.id === chosen);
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
    if (!snapshot?.active || !snapshot.roomCode || !snapshot.playerId) {
      panel.hidden = true;
      reopen.hidden = true;
      currentSnapshot = null;
      rosterKey = "";
      return;
    }
    currentSnapshot = snapshot;
    panel.hidden = dismissed;
    reopen.hidden = !dismissed;
    roomLabel.textContent = `Kamer ${snapshot.roomCode} · ${snapshot.isMonster ? "Warden" : "Overlever"}`;
    renderRoster(Array.isArray(snapshot.players) ? snapshot.players : [], snapshot);
  }

  update();
  window.setInterval(update, 800);
  window.setInterval(() => {
    const api = window.__FRENCHESCAPE_TEST_API__;
    try {
      const snapshot = api?.getSnapshot?.();
      if (snapshot?.active) api.heartbeat?.();
    } catch { /* De game blijft onafhankelijk van het testpanel functioneren. */ }
  }, 6000);
})();
