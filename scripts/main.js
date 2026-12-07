/**
 * Token Light Controls — Classic Light 0.3.1
 * Foundry VTT V14
 *
 * A small, dependency-free Light panel for selected tokens.
 * The scene-control entry is registered using the V14 object-based API.
 */

const TLC = {
  id: "token-light-controls",
  toolName: "tokenLightControls",
  flagBackup: "torchBackup",
  flagActive: "torchActive",
  flagSettings: "torchSettings"
};

let panel = null;
let lastPanelPosition = { top: 112, left: 70 };

const PRESETS = {
  torch: {
    label: "Fackel",
    bright: 20,
    dim: 40,
    color: "#ffb45f",
    angle: 360,
    animation: { type: "torch", speed: 5, intensity: 5, reverse: false }
  },
  lantern: {
    label: "Laterne",
    bright: 15,
    dim: 30,
    color: "#ffd99a",
    angle: 360,
    animation: { type: "", speed: 0, intensity: 0, reverse: false }
  },
  candle: {
    label: "Kerze",
    bright: 5,
    dim: 10,
    color: "#ffcf83",
    angle: 360,
    animation: { type: "torch", speed: 3, intensity: 2, reverse: false }
  },
  spell: {
    label: "Lichtzauber",
    bright: 20,
    dim: 40,
    color: "#fff2c7",
    angle: 360,
    animation: { type: "", speed: 0, intensity: 0, reverse: false }
  }
};

Hooks.once("init", () => {
  console.info(`${TLC.id} | initialized (0.3.1)`);
});

Hooks.on("getSceneControlButtons", (controls) => {
  // Foundry V14 exposes controls and tools as records, not arrays.
  const tokenControls = controls?.tokens;
  if (!tokenControls) {
    console.warn(`${TLC.id} | token scene controls were not available`);
    return;
  }

  if (!tokenControls.tools || typeof tokenControls.tools !== "object") {
    tokenControls.tools = {};
  }

  tokenControls.tools[TLC.toolName] = {
    name: TLC.toolName,
    title: "Token Light Controls",
    icon: "fa-solid fa-fire",
    order: Object.keys(tokenControls.tools).length,
    button: true,
    visible: true,
    // V14 SceneControlTool uses onChange for button tools.
    onChange: () => togglePanel()
  };
});

// Add the familiar Torch-style flame button to the Token HUD (opened by
// right-clicking a token). The button is implemented here, so the separate
// Torch module is no longer required.
Hooks.on("renderTokenHUD", (hud, html) => addTokenHudTorchButton(hud, html));

Hooks.on("controlToken", () => refreshPanel(true));
Hooks.on("deleteToken", () => refreshPanel());
Hooks.on("canvasReady", () => refreshPanel());
Hooks.on("canvasTearDown", () => closePanel());

function getSelectedTokenDocuments() {
  return (canvas?.tokens?.controlled ?? [])
    .map((token) => token?.document)
    .filter(Boolean);
}

function getHudRoot(hud, html) {
  if (html instanceof HTMLElement) return html;
  if (html?.[0] instanceof HTMLElement) return html[0];
  if (hud?.element instanceof HTMLElement) return hud.element;
  if (hud?._element instanceof HTMLElement) return hud._element;
  return null;
}

function getHudTokenDocument(hud) {
  const candidates = [
    hud?.object?.document,
    hud?.document,
    hud?.object
  ];
  return candidates.find((candidate) => candidate
    && typeof candidate.update === "function"
    && typeof candidate.getFlag === "function") ?? null;
}

function addTokenHudTorchButton(hud, html) {
  const root = getHudRoot(hud, html);
  const doc = getHudTokenDocument(hud);
  if (!root || !doc) {
    console.warn(`${TLC.id} | could not add Token HUD torch button: HUD root or TokenDocument unavailable`);
    return;
  }

  // Prevent duplicates if another render hook runs on the same DOM.
  if (root.querySelector(".tlc-token-hud-torch")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "control-icon tlc-token-hud-torch";
  button.dataset.tokenId = doc.id;
  button.dataset.tooltip = "Fackel an/aus";
  button.setAttribute("aria-label", "Fackel an/aus");
  button.setAttribute("aria-pressed", "false");
  button.innerHTML = '<i class="fa-solid fa-fire" aria-hidden="true"></i>';
  updateTokenHudTorchButton(button, doc);

  button.addEventListener("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (button.disabled) return;

    button.disabled = true;
    try {
      const active = doc.getFlag(TLC.id, TLC.flagActive) === true;
      if (active) {
        await turnTorchOff(doc);
        ui.notifications?.info(`Fackel ausgeschaltet: ${doc.name ?? "Token"}.`);
      } else {
        await enableTorch(doc, getConfiguredTorchSettings(doc));
        ui.notifications?.info(`Fackel eingeschaltet: ${doc.name ?? "Token"}.`);
      }
    } catch (error) {
      console.error(`${TLC.id} | Token HUD torch toggle failed`, error);
      ui.notifications?.error(`Fackel konnte für ${doc.name ?? "Token"} nicht umgeschaltet werden. Details stehen in der Konsole.`);
    } finally {
      updateTokenHudTorchButton(button, doc);
      button.disabled = false;
      refreshPanel(true);
    }
  });

  // Foundry's Token HUD uses .col.left for its left-hand controls. Prepending
  // places the flame at the top, like the original Torch HUD button.
  const leftColumn = root.querySelector(".col.left, .left.col");
  const fallbackColumn = root.querySelector(".col");
  const target = leftColumn ?? fallbackColumn;
  if (target) {
    target.prepend(button);
  } else {
    console.warn(`${TLC.id} | Token HUD layout did not expose a .col.left element`);
    root.prepend(button);
  }
}

function updateTokenHudTorchButton(button, doc) {
  if (!button || !doc) return;
  const active = doc.getFlag(TLC.id, TLC.flagActive) === true;
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", String(active));
  button.dataset.tooltip = active ? "Fackel ausschalten" : "Fackel einschalten";
  button.title = active ? "Fackel ausschalten" : "Fackel einschalten";
}

function togglePanel() {
  if (panel?.isConnected) {
    closePanel();
    return;
  }
  renderPanel();
}

function closePanel() {
  if (!panel) return;
  const rect = panel.getBoundingClientRect?.();
  if (rect) {
    lastPanelPosition = {
      top: Math.max(8, Math.round(rect.top)),
      left: Math.max(8, Math.round(rect.left))
    };
  }
  panel.remove();
  panel = null;
}

function renderPanel() {
  if (!document?.body) return;

  panel = document.createElement("section");
  panel.className = "tlc-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Token Light Controls");
  panel.style.top = `${lastPanelPosition.top}px`;
  panel.style.left = `${lastPanelPosition.left}px`;

  panel.innerHTML = `
    <header class="tlc-header">
      <div class="tlc-heading">
        <span class="tlc-mark"><i class="fa-solid fa-fire" aria-hidden="true"></i></span>
        <div>
          <strong>Token Light Controls</strong>
          <small>CLASSIC LIGHT</small>
        </div>
      </div>
      <button type="button" class="tlc-close" aria-label="Fenster schließen" title="Schließen">×</button>
    </header>

    <div class="tlc-body">
      <div class="tlc-selection-row">
        <span class="tlc-selection-label">Auswahl</span>
        <strong class="tlc-selected-count">Keine Tokens ausgewählt</strong>
      </div>

      <section class="tlc-section">
        <div class="tlc-section-title">SCHNELLAKTION</div>
        <div class="tlc-quick-actions">
          <button type="button" class="tlc-torch-button"><i class="fa-solid fa-fire" aria-hidden="true"></i> Fackel an</button>
          <button type="button" class="tlc-off-button"><i class="fa-solid fa-power-off" aria-hidden="true"></i> Licht aus</button>
        </div>
        <p class="tlc-help">„Fackel an“ verwendet die eingestellten Lichtwerte. „Fackel aus“ und „Licht aus“ schalten die Beleuchtung vollständig aus.</p>
      </section>

      <section class="tlc-section">
        <div class="tlc-section-title">LIGHT</div>
        <label class="tlc-field">
          <span>Profil</span>
          <select class="tlc-profile">
            <option value="custom">Benutzerdefiniert</option>
            <option value="torch">Fackel</option>
            <option value="lantern">Laterne</option>
            <option value="candle">Kerze</option>
            <option value="spell">Lichtzauber</option>
          </select>
        </label>

        <label class="tlc-switch-row">
          <span><strong>Licht aktiv</strong><small>Beleuchtung für ausgewählte Tokens</small></span>
          <input class="tlc-enabled" type="checkbox" checked>
        </label>

        <label class="tlc-field tlc-range-field">
          <span>Helles Licht <output class="tlc-bright-value">20</output></span>
          <input class="tlc-bright" type="range" min="0" max="60" step="1" value="20">
        </label>
        <label class="tlc-field tlc-range-field">
          <span>Gedimmtes Licht <output class="tlc-dim-value">40</output></span>
          <input class="tlc-dim" type="range" min="0" max="120" step="1" value="40">
        </label>
        <label class="tlc-field">
          <span>Lichtfarbe</span>
          <div class="tlc-color-row">
            <input class="tlc-color" type="color" value="#ffb45f">
            <input class="tlc-color-hex" type="text" value="#ffb45f" maxlength="7" spellcheck="false" aria-label="Hex-Farbwert">
          </div>
        </label>
        <label class="tlc-field tlc-range-field">
          <span>Lichtkegel <output class="tlc-angle-value">360°</output></span>
          <input class="tlc-angle" type="range" min="1" max="360" step="1" value="360">
        </label>
        <label class="tlc-field">
          <span>Lichtanimation</span>
          <select class="tlc-animation">
            <option value="none">Keine</option>
            <option value="torch">Flackern (Fackel)</option>
            <option value="vortex">Wirbel (Vortex)</option>
          </select>
        </label>
        <div class="tlc-animation-grid">
          <label class="tlc-field tlc-range-field">
            <span>Tempo <output class="tlc-speed-value">5</output></span>
            <input class="tlc-speed" type="range" min="0" max="10" step="1" value="5">
          </label>
          <label class="tlc-field tlc-range-field">
            <span>Stärke <output class="tlc-intensity-value">5</output></span>
            <input class="tlc-intensity" type="range" min="1" max="10" step="1" value="5">
          </label>
        </div>
      </section>

      <div class="tlc-footer">
        <span class="tlc-status" aria-live="polite">Bereit</span>
        <button type="button" class="tlc-apply">Auf Auswahl anwenden</button>
      </div>
      <p class="tlc-note">Änderungen verwenden Foundrys native Token-Lichtdaten.</p>
    </div>`;

  document.body.appendChild(panel);
  wirePanelEvents();
  refreshPanel(true);
  makeDraggable(panel, panel.querySelector(".tlc-header"));
}

function wirePanelEvents() {
  if (!panel) return;

  panel.querySelector(".tlc-close").addEventListener("click", closePanel);
  panel.querySelector(".tlc-torch-button").addEventListener("click", toggleTorchForSelection);
  panel.querySelector(".tlc-off-button").addEventListener("click", turnLightOffForSelection);
  panel.querySelector(".tlc-apply").addEventListener("click", applyPanelSettings);

  const profile = panel.querySelector(".tlc-profile");
  profile.addEventListener("change", () => {
    const preset = PRESETS[profile.value];
    if (preset) setPanelValues(preset);
  });

  const bright = panel.querySelector(".tlc-bright");
  const dim = panel.querySelector(".tlc-dim");
  const angle = panel.querySelector(".tlc-angle");
  const speed = panel.querySelector(".tlc-speed");
  const intensity = panel.querySelector(".tlc-intensity");

  bright.addEventListener("input", () => updateOutput(".tlc-bright-value", bright.value));
  dim.addEventListener("input", () => updateOutput(".tlc-dim-value", dim.value));
  angle.addEventListener("input", () => updateOutput(".tlc-angle-value", `${angle.value}°`));
  speed.addEventListener("input", () => updateOutput(".tlc-speed-value", speed.value));
  intensity.addEventListener("input", () => updateOutput(".tlc-intensity-value", intensity.value));

  const color = panel.querySelector(".tlc-color");
  const colorHex = panel.querySelector(".tlc-color-hex");
  color.addEventListener("input", () => {
    colorHex.value = color.value;
    profile.value = "custom";
  });
  colorHex.addEventListener("change", () => {
    const candidate = normalizeHex(colorHex.value);
    if (!candidate) {
      colorHex.value = color.value;
      return;
    }
    color.value = candidate;
    colorHex.value = candidate;
    profile.value = "custom";
  });

  panel.querySelectorAll(".tlc-bright, .tlc-dim, .tlc-angle, .tlc-animation, .tlc-speed, .tlc-intensity")
    .forEach((input) => input.addEventListener("input", () => {
      if (input !== profile) profile.value = "custom";
    }));
}

function setPanelValues(values) {
  if (!panel) return;
  panel.querySelector(".tlc-bright").value = values.bright;
  panel.querySelector(".tlc-dim").value = values.dim;
  panel.querySelector(".tlc-color").value = values.color;
  panel.querySelector(".tlc-color-hex").value = values.color;
  panel.querySelector(".tlc-angle").value = values.angle;
  panel.querySelector(".tlc-animation").value = values.animation?.type || "none";
  panel.querySelector(".tlc-speed").value = values.animation?.speed ?? 0;
  panel.querySelector(".tlc-intensity").value = values.animation?.intensity ?? 1;
  updateOutput(".tlc-bright-value", values.bright);
  updateOutput(".tlc-dim-value", values.dim);
  updateOutput(".tlc-angle-value", `${values.angle}°`);
  updateOutput(".tlc-speed-value", values.animation?.speed ?? 0);
  updateOutput(".tlc-intensity-value", values.animation?.intensity ?? 1);
}

function updateOutput(selector, value) {
  const output = panel?.querySelector(selector);
  if (output) output.value = value;
}

function normalizeHex(value) {
  const text = String(value ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(text)) return `#${text.toLowerCase()}`;
  return null;
}

function readPanelSettings() {
  if (!panel) return null;
  const animationType = panel.querySelector(".tlc-animation").value;
  return {
    enabled: panel.querySelector(".tlc-enabled").checked,
    bright: Number(panel.querySelector(".tlc-bright").value),
    dim: Number(panel.querySelector(".tlc-dim").value),
    color: normalizeHex(panel.querySelector(".tlc-color").value) ?? "#ffb45f",
    angle: Number(panel.querySelector(".tlc-angle").value),
    animation: {
      type: animationType === "none" ? "" : animationType,
      speed: Number(panel.querySelector(".tlc-speed").value),
      intensity: Number(panel.querySelector(".tlc-intensity").value),
      reverse: false
    }
  };
}

function buildLightUpdate(settings) {
  const enabled = settings.enabled;
  return {
    light: {
      bright: enabled ? settings.bright : 0,
      dim: enabled ? Math.max(settings.dim, settings.bright) : 0,
      color: settings.color,
      angle: settings.angle,
      alpha: 0.5,
      attenuation: 0.5,
      luminosity: 0.5,
      contrast: 0,
      coloration: 1,
      saturation: 0,
      shadows: 0.2,
      animation: settings.animation
    }
  };
}

async function applyPanelSettings() {
  const tokens = getSelectedTokenDocuments();
  if (!tokens.length) return warnNoTokens();
  const settings = readPanelSettings();
  if (!settings) return;
  setBusy(true, "Wende Lichtdaten an …");

  const results = await Promise.allSettled(tokens.map(async (doc) => {
    // Only clear the torch backup after the light update succeeded.
    await doc.update(buildLightUpdate(settings));
    await doc.setFlag(TLC.id, TLC.flagSettings, {
      bright: settings.bright,
      dim: settings.dim,
      color: settings.color,
      angle: settings.angle,
      animation: deepClone(settings.animation)
    });
    await doc.unsetFlag(TLC.id, TLC.flagBackup);
    await doc.unsetFlag(TLC.id, TLC.flagActive);
  }));

  finishBatch(results, tokens.length, "Lichtdaten angewendet");
}

async function toggleTorchForSelection() {
  const tokens = getSelectedTokenDocuments();
  if (!tokens.length) return warnNoTokens();
  setBusy(true, "Schalte Fackel …");

  const allTorchActive = tokens.every((doc) => doc.getFlag(TLC.id, TLC.flagActive) === true);
  const torchSettings = getConfiguredTorchSettings(tokens[0]);
  const results = await Promise.allSettled(tokens.map((doc) => allTorchActive
    ? turnTorchOff(doc)
    : enableTorch(doc, torchSettings)));
  finishBatch(results, tokens.length, allTorchActive ? "Fackel ausgeschaltet" : "Fackel eingeschaltet");
  refreshPanel(true);
}

function getConfiguredTorchSettings(doc) {
  // When the selected token is represented in the open panel, use the values
  // currently shown there instead of silently forcing the hard-coded 20/40 preset.
  const selected = getSelectedTokenDocuments();
  const panelSettings = panel?.isConnected
    && doc
    && selected.some((candidate) => candidate.id === doc.id)
    ? readPanelSettings()
    : null;

  if (panelSettings && (panelSettings.bright > 0 || panelSettings.dim > 0)) {
    return {
      ...panelSettings,
      enabled: true,
      dim: Math.max(panelSettings.dim, panelSettings.bright)
    };
  }

  // Keep the user's custom torch values on the token even while its light is
  // off, because the visible bright/dim radii become 0/0 after switching off.
  const savedSettings = doc?.getFlag(TLC.id, TLC.flagSettings);
  if (savedSettings && typeof savedSettings === "object"
      && (Number(savedSettings.bright) > 0 || Number(savedSettings.dim) > 0)) {
    return deepClone(savedSettings);
  }

  return deepClone(PRESETS.torch);
}

async function enableTorch(doc, settings = PRESETS.torch) {
  const alreadyActive = doc.getFlag(TLC.id, TLC.flagActive) === true;
  const existingBackup = doc.getFlag(TLC.id, TLC.flagBackup);
  const createdBackup = !alreadyActive || !existingBackup;

  // Preserve the token's prior light data so its non-radius properties remain
  // available when the light is switched off.
  if (createdBackup) {
    const current = doc.light?.toObject?.() ?? doc.light ?? {};
    await doc.setFlag(TLC.id, TLC.flagBackup, deepClone(current));
  }

  const bright = Number(settings?.bright ?? PRESETS.torch.bright);
  const dim = Math.max(Number(settings?.dim ?? PRESETS.torch.dim), bright);
  const color = normalizeHex(settings?.color) ?? PRESETS.torch.color;
  const angle = Number(settings?.angle ?? PRESETS.torch.angle);
  const animation = settings?.animation ?? PRESETS.torch.animation;

  try {
    await doc.setFlag(TLC.id, TLC.flagSettings, {
      bright,
      dim,
      color,
      angle,
      animation: deepClone(animation)
    });
    await doc.update({ light: {
      bright,
      dim,
      color,
      angle,
      alpha: 0.5,
      attenuation: 0.5,
      luminosity: 0.5,
      contrast: 0,
      coloration: 1,
      saturation: 0,
      shadows: 0.2,
      animation: deepClone(animation)
    }});
    await doc.setFlag(TLC.id, TLC.flagActive, true);
  } catch (error) {
    // Do not leave a phantom backup behind if the light write failed.
    if (createdBackup) {
      try { await doc.unsetFlag(TLC.id, TLC.flagBackup); } catch (_) { /* preserve original error */ }
    }
    throw error;
  }
}

async function turnTorchOff(doc) {
  // The torch-off action must actually switch the token dark. Restoring a
  // previous non-zero radius here made users press the separate Light Off
  // button a second time. Preserve the other light properties, but zero both
  // radii and clear the torch bookkeeping flags.
  const backup = doc.getFlag(TLC.id, TLC.flagBackup);
  const light = backup && typeof backup === "object"
    ? deepClone(backup)
    : deepClone(doc.light?.toObject?.() ?? doc.light ?? {});

  light.bright = 0;
  light.dim = 0;
  await doc.update({ light });
  await doc.unsetFlag(TLC.id, TLC.flagBackup);
  await doc.unsetFlag(TLC.id, TLC.flagActive);
}

async function turnLightOffForSelection() {
  const tokens = getSelectedTokenDocuments();
  if (!tokens.length) return warnNoTokens();
  setBusy(true, "Schalte Licht aus …");

  const results = await Promise.allSettled(tokens.map((doc) => turnTorchOff(doc)));
  finishBatch(results, tokens.length, "Licht ausgeschaltet");
  refreshPanel(true);
}

function finishBatch(results, requestedCount, successMessage) {
  const succeeded = results.filter((result) => result.status === "fulfilled").length;
  const failed = requestedCount - succeeded;
  if (failed === 0) {
    setBusy(false, `${successMessage} (${succeeded})`);
    ui.notifications?.info(`${successMessage} für ${succeeded} Token(s).`);
  } else {
    setBusy(false, `${succeeded} erfolgreich · ${failed} fehlgeschlagen`);
    console.error(`${TLC.id} | one or more token light updates failed`, results.filter((r) => r.status === "rejected"));
    ui.notifications?.warn(`Lichtsteuerung: ${succeeded} von ${requestedCount} Token(s) aktualisiert. Bei ${failed} Token(s) ist die Änderung fehlgeschlagen; Berechtigungen und Konsole prüfen.`);
  }
}

function setBusy(isBusy, message) {
  if (!panel) return;
  const status = panel.querySelector(".tlc-status");
  const apply = panel.querySelector(".tlc-apply");
  const torch = panel.querySelector(".tlc-torch-button");
  const off = panel.querySelector(".tlc-off-button");
  if (status) status.textContent = message;
  [apply, torch, off].forEach((button) => {
    if (button) button.disabled = isBusy;
  });
}

function warnNoTokens() {
  ui.notifications?.warn("Bitte zuerst einen oder mehrere Tokens auswählen.");
}

function refreshPanel(loadFirstToken = false) {
  if (!panel?.isConnected) return;
  const tokens = getSelectedTokenDocuments();
  const count = panel.querySelector(".tlc-selected-count");
  if (count) {
    count.textContent = tokens.length === 0
      ? "Keine Tokens ausgewählt"
      : `${tokens.length} Token${tokens.length === 1 ? "" : "s"} ausgewählt`;
  }

  const torchButton = panel.querySelector(".tlc-torch-button");
  if (torchButton) {
    const allTorchActive = tokens.length > 0 && tokens.every((doc) => doc.getFlag(TLC.id, TLC.flagActive) === true);
    torchButton.innerHTML = allTorchActive
      ? '<i class="fa-solid fa-fire" aria-hidden="true"></i> Fackel aus'
      : '<i class="fa-solid fa-fire" aria-hidden="true"></i> Fackel an';
  }

  if (loadFirstToken && tokens.length) {
    const light = tokens[0].light?.toObject?.() ?? tokens[0].light ?? {};
    const bright = Number(light.bright ?? 0);
    const dim = Number(light.dim ?? 0);
    const color = normalizeHex(light.color) ?? "#ffb45f";
    const animation = light.animation ?? {};
    const profile = panel.querySelector(".tlc-profile");
    profile.value = "custom";
    panel.querySelector(".tlc-enabled").checked = bright > 0 || dim > 0;
    setPanelValues({
      bright: clamp(bright, 0, 60),
      dim: clamp(dim, 0, 120),
      color,
      angle: clamp(Number(light.angle ?? 360), 1, 360),
      animation: {
        type: ["torch", "vortex"].includes(animation.type) ? animation.type : "",
        speed: clamp(Number(animation.speed ?? 0), 0, 10),
        intensity: clamp(Number(animation.intensity ?? 1), 1, 10)
      }
    });
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function deepClone(value) {
  if (globalThis.foundry?.utils?.deepClone) return foundry.utils.deepClone(value);
  return JSON.parse(JSON.stringify(value));
}

function makeDraggable(element, handle) {
  if (!element || !handle) return;
  let pointerStart = null;

  handle.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    if (event.button !== 0) return;
    const rect = element.getBoundingClientRect();
    pointerStart = {
      x: event.clientX,
      y: event.clientY,
      left: rect.left,
      top: rect.top
    };
    handle.setPointerCapture?.(event.pointerId);
  });

  handle.addEventListener("pointermove", (event) => {
    if (!pointerStart) return;
    const left = Math.max(0, pointerStart.left + event.clientX - pointerStart.x);
    const top = Math.max(0, pointerStart.top + event.clientY - pointerStart.y);
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
  });

  const stopDrag = () => { pointerStart = null; };
  handle.addEventListener("pointerup", stopDrag);
  handle.addEventListener("pointercancel", stopDrag);
}
