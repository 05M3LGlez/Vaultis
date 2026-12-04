import { Capacitor } from "@capacitor/core";
import { createVault, unlockVault, encryptSnapshot, changeMasterPassword } from "./crypto.js";
import { getEnvelope, setEnvelope, removeVault, requestPersistentStorage } from "./store.js";
import { generatePassword } from "./password-generator.js";
import { getBiometricStatus, enableBiometricUnlock, readBiometricMasterPassword, disableBiometricUnlock } from "./biometric.js";
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from "./preferences.js";
import { analyzePasswordSecurity } from "./security-audit.js";
import { shouldAutoUnlockBiometric } from "./biometric-flow.js";

const $ = id => document.getElementById(id);
const initialPreferences = loadPreferences();
const state = {
  dataKey: null, envelope: null, entries: [], selectedId: null, view: "home", category: "",
  ...initialPreferences, lastActivity: Date.now(), hiddenAt: 0, clipboardValue: "", clipboardTimer: 0,
  pendingRestore: null, restoreTarget: "gate", biometricAvailable: false, biometricEnabled: false,
  biometricEnabledLevel: null, biometricAutoAttempted: false, biometricAttemptInProgress: false
};

function currentPreferences() {
  return {
    idleMinutes: state.idleMinutes,
    theme: state.theme,
    accent: state.accent,
    carbonFiber: state.carbonFiber,
    compactMode: state.compactMode,
    reduceMotion: state.reduceMotion,
    lockOnBackground: state.lockOnBackground,
    clipboardClearSeconds: state.clipboardClearSeconds,
    biometricLevel: state.biometricLevel,
    confirmDelete: state.confirmDelete
  };
}
function persistPreferences() {
  return savePreferences(currentPreferences());
}
function syncSettingsControls() {
  const values = {
    "theme-select": state.theme,
    "accent-select": state.accent,
    "auto-lock": String(state.idleMinutes),
    "clipboard-timeout": String(state.clipboardClearSeconds),
    "biometric-level": state.biometricLevel
  };
  for (const [id, value] of Object.entries(values)) if ($(id)) $(id).value = value;
  const toggles = {
    "carbon-fiber-toggle": state.carbonFiber,
    "compact-mode-toggle": state.compactMode,
    "reduce-motion-toggle": state.reduceMotion,
    "lock-background-toggle": state.lockOnBackground,
    "confirm-delete-toggle": state.confirmDelete
  };
  for (const [id, checked] of Object.entries(toggles)) if ($(id)) $(id).checked = checked;
}
function applyTheme(theme = state.theme) {
  const themes = ["system","carbon","obsidian","midnight","evergreen","porcelain"];
  state.theme = themes.includes(theme) ? theme : DEFAULT_PREFERENCES.theme;
  const renderedTheme = state.theme === "system"
    ? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "carbon" : "porcelain")
    : state.theme;
  document.documentElement.dataset.theme = renderedTheme;
  document.documentElement.dataset.accent = state.accent;
  document.documentElement.dataset.carbonFiber = String(state.carbonFiber);
  document.documentElement.dataset.compact = String(state.compactMode);
  document.documentElement.dataset.reduceMotion = String(state.reduceMotion);
  syncSettingsControls();
}
let toastTimer = 0;

const labels = {
  home:"Inicio", all:"Todas las cuentas", login:"Accesos", card:"Tarjetas",
  "secure-note":"Notas seguras", identity:"Identidades", generator:"Generador",
  security:"Centro de seguridad", settings:"Ajustes"
};

function toast(message) {
  const node = $("toast");
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("show"), 2500);
}
function clearError(id) { $(id).textContent = ""; }
function categoryIcon(category) {
  return ({login:"⌘",card:"▤","secure-note":"▧",identity:"◉"})[category] || "◇";
}
function clearPasswordFields() {
  ["master-password","confirm-password","restore-password","old-master","new-master","new-master-confirm","biometric-master"].forEach(id => {
    if ($(id)) $(id).value = "";
  });
}
function setGateMode(hasVault) {
  state.biometricAutoAttempted = false;
  $("gate-eyebrow").textContent = hasVault ? "BÓVEDA EN ESTE DISPOSITIVO" : "BÓVEDA LOCAL CIFRADA";
  $("gate-title").innerHTML = hasVault ? "Bienvenido,<br><span>de nuevo.</span>" : "Tu privacidad,<br><span>bajo tu control.</span>";
  $("gate-copy").textContent = hasVault
    ? "Si activaste la biometría, Android solicitará el rostro o la huella que admita el dispositivo. También puedes introducir tu contraseña maestra."
    : "Crea tu bóveda privada. El contenido permanece cifrado en este dispositivo.";
  $("confirm-field").classList.toggle("hidden", hasVault);
  $("master-password").minLength = 1;
  $("master-password").autocomplete = hasVault ? "current-password" : "new-password";
  $("gate-submit").textContent = hasVault ? "Desbloquear bóveda ↗" : "Crear bóveda ↗";
  $("gate-hint").textContent = hasVault
    ? "La contraseña maestra no se guarda. Sin ella o una sesión abierta, la bóveda no se puede recuperar."
    : "Usa una frase larga y exclusiva. No reutilices contraseñas de otros servicios.";
  clearError("gate-error");
  clearPasswordFields();
  void refreshBiometricControls(hasVault);
}
function resetSession() {
  state.dataKey = null;
  state.envelope = null;
  state.entries = [];
  state.selectedId = null;
  state.pendingRestore = null;
  clearTimeout(state.clipboardTimer);
  state.clipboardValue = "";
  ["entry-modal","detail-modal","restore-modal","password-modal","biometric-modal"].forEach(id => {
    const dialog = $(id);
    if (dialog?.open) dialog.close();
  });
  if ($("detail-fields")) $("detail-fields").replaceChildren();
  if ($("detail-title")) $("detail-title").textContent = "";
  if ($("entries")) $("entries").replaceChildren();
  if ($("entry-secret")) $("entry-secret").value = "";
  if ($("entry-notes")) $("entry-notes").value = "";
}
function showGate(hasVault = true) {
  resetSession();
  $("workspace").classList.add("hidden");
  $("gate").classList.remove("hidden");
  setGateMode(hasVault);
}
async function refreshBiometricControls(hasVault = true) {
  const status = await getBiometricStatus();
  state.biometricAvailable = status.available;
  state.biometricEnabled = status.enabled;
  state.biometricEnabledLevel = status.enabledLevel;
  const gateButton = $("biometric-unlock");
  if (gateButton) gateButton.classList.toggle("hidden", !(hasVault && status.available && status.enabled && !state.dataKey));
  const statusNode = $("biometric-status");
  const toggle = $("biometric-toggle");
  const levelSelect = $("biometric-level");
  const warning = $("biometric-warning");
  const selectedExtended = state.biometricLevel === "extended";
  const currentExtended = status.enabledLevel === "extended";
  if (statusNode && toggle) {
    if (status.enabled && !status.available) {
      statusNode.textContent = "Hay una credencial guardada, pero la biometría ya no está disponible. Desactívala o usa tu contraseña maestra.";
    } else if (status.enabled) {
      statusNode.textContent = currentExtended
        ? "Activado · Nivel ampliado. El sistema valida el rostro o la biometría disponible antes de abrir la bóveda."
        : "Activado · Clase 3. La clave está protegida por Android Keystore y exige una nueva autenticación.";
    } else if (selectedExtended && !status.extendedAvailable) {
      statusNode.textContent = "No se detectó una modalidad Clase 2 compatible. Selecciona Clase 3 o registra el rostro en los ajustes del dispositivo.";
    } else if (status.strongAvailable) {
      statusNode.textContent = status.faceAvailable
        ? "Autenticación Clase 3 disponible. El sistema puede ofrecer el rostro u otras modalidades inscritas."
        : "Biometría fuerte de Clase 3 disponible en este dispositivo.";
    } else if (status.extendedAvailable) {
      statusNode.textContent = "Disponible la autenticación ampliada de Clase 2. Algunos dispositivos clasifican el rostro como biometría débil.";
    } else {
      statusNode.textContent = status.native
        ? "Android no informa una biometría compatible o no hay un bloqueo seguro configurado."
        : "La biometría está disponible en Android. Windows Hello aún necesita su integración nativa.";
    }
    toggle.textContent = status.enabled ? "Desactivar biometría" : "Activar desbloqueo";
    const canEnable = selectedExtended ? status.extendedAvailable : status.strongAvailable;
    toggle.disabled = !status.enabled && !canEnable;
  }
  if (levelSelect) levelSelect.disabled = status.enabled;
  if (warning) warning.classList.toggle("hidden", !(selectedExtended || currentExtended));

  if (shouldAutoUnlockBiometric({
    hasVault,
    enabled: status.enabled,
    available: status.available,
    unlocked: Boolean(state.dataKey),
    attempted: state.biometricAutoAttempted,
    inProgress: state.biometricAttemptInProgress
  })) {
    state.biometricAutoAttempted = true;
    window.setTimeout(() => {
      if (state.dataKey || $("gate").classList.contains("hidden")) return;
      void unlockWithBiometric({ automatic: true });
    }, 300);
  }
}

async function unlockWithBiometric({ automatic = false } = {}) {
  const button = $("biometric-unlock");
  if (state.biometricAttemptInProgress || state.dataKey) return;
  state.biometricAttemptInProgress = true;
  if (button) button.disabled = true;
  let masterPassword = "";
  try {
    masterPassword = await readBiometricMasterPassword(state.biometricEnabledLevel || state.biometricLevel);
    const envelope = await getEnvelope();
    if (!envelope) throw new Error("No existe una bóveda local.");
    const result = await unlockVault(masterPassword, envelope);
    state.dataKey = result.dataKey;
    state.envelope = envelope;
    state.entries = result.payload.entries;
    await showWorkspace();
    toast("Bóveda desbloqueada con biometría.");
  } catch {
    $("gate-error").textContent = automatic
      ? "No se confirmó la biometría. Puedes introducir tu contraseña maestra."
      : "No se pudo desbloquear con biometría. Introduce tu contraseña maestra.";
  } finally {
    masterPassword = "";
    clearPasswordFields();
    state.biometricAttemptInProgress = false;
    if (button) button.disabled = false;
    await refreshBiometricControls(true);
  }
}
$("biometric-unlock").addEventListener("click", unlockWithBiometric);

async function showWorkspace() {
  $("gate").classList.add("hidden");
  $("workspace").classList.remove("hidden");
  await requestPersistentStorage();
  showView("home");
  resetActivity();
  await refreshBiometricControls();
}
async function persist() {
  if (!state.dataKey || !state.envelope) throw new Error("La bóveda está bloqueada.");
  const next = await encryptSnapshot(state.dataKey, state.envelope, {
    schema:1, entries:state.entries, updatedAt:new Date().toISOString()
  });
  await setEnvelope(next);
  state.envelope = next;
}

$("gate-form").addEventListener("submit", async event => {
  event.preventDefault();
  clearError("gate-error");
  const password = $("master-password").value;
  const create = !$("confirm-field").classList.contains("hidden");
  $("gate-submit").disabled = true;
  $("gate-submit").textContent = create ? "Creando bóveda…" : "Descifrando bóveda…";
  try {
    if (create) {
      if (!password.length) throw new Error("La contraseña maestra no puede estar vacía.");
      if (password !== $("confirm-password").value) throw new Error("Las contraseñas no coinciden.");
      const result = await createVault(password, {schema:1,entries:[],updatedAt:new Date().toISOString()});
      state.dataKey = result.dataKey;
      state.envelope = result.envelope;
      state.entries = [];
      await setEnvelope(state.envelope);
      toast("Bóveda creada y cifrada.");
    } else {
      const envelope = await getEnvelope();
      if (!envelope) throw new Error("No existe una bóveda local.");
      const result = await unlockVault(password, envelope);
      state.dataKey = result.dataKey;
      state.envelope = envelope;
      state.entries = result.payload.entries;
      toast("Bóveda desbloqueada.");
    }
    await showWorkspace();
  } catch (error) {
    resetSession();
    $("gate-error").textContent = create ? error.message : "No se pudo desbloquear. Comprueba la contraseña o restaura una copia válida.";
  } finally {
    $("gate-submit").disabled = false;
    $("gate-submit").textContent = create ? "Crear bóveda ↗" : "Desbloquear bóveda ↗";
    clearPasswordFields();
  }
});

function addDetailField(container, label, value, options = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "detail-field";
  const title = document.createElement("label");
  title.textContent = label;
  const valueNode = document.createElement("div");
  valueNode.className = "detail-value";
  if (options.secret) {
    valueNode.textContent = "••••••••••••••••";
    valueNode.dataset.secret = value || "";
    let revealed = false;
    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "copy-button";
    reveal.textContent = "Mostrar";
    reveal.addEventListener("click", () => {
      revealed = !revealed;
      valueNode.textContent = revealed ? valueNode.dataset.secret : "••••••••••••••••";
      reveal.textContent = revealed ? "Ocultar" : "Mostrar";
    });
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.textContent = "Copiar secreto";
    copy.addEventListener("click", () => copyValue(value || "", true));
    const actions = document.createElement("div");
    actions.className = "detail-actions";
    actions.append(reveal, copy);
    wrapper.append(title, valueNode, actions);
  } else {
    valueNode.textContent = value || "—";
    wrapper.append(title, valueNode);
    if (value && options.copy !== false) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "copy-button";
      copy.textContent = "Copiar";
      copy.addEventListener("click", () => copyValue(value, false));
      const actions = document.createElement("div");
      actions.className = "detail-actions";
      actions.append(copy);
      wrapper.append(actions);
    }
  }
  container.append(wrapper);
}

function openDetail(entry) {
  state.selectedId = entry.id;
  $("detail-title").textContent = entry.title;
  const fields = $("detail-fields");
  fields.replaceChildren();
  addDetailField(fields, "Tipo", labels[entry.category] || "Entrada", {copy:false});
  addDetailField(fields, "Usuario / identificador", entry.username);
  addDetailField(fields, "Sitio web", entry.url);
  addDetailField(fields, "Contraseña / secreto", entry.secret, {secret:true});
  addDetailField(fields, "Notas privadas", entry.notes, {copy:false});
  $("detail-modal").showModal();
}

function makeEntryCard(entry) {
  const card = document.createElement("article");
  card.className = "entry-card";
  const icon = document.createElement("span");
  icon.className = "entry-icon " + entry.category;
  icon.textContent = categoryIcon(entry.category);
  const favorite = document.createElement("button");
  favorite.type = "button";
  favorite.className = "favorite-toggle" + (entry.favorite ? " is-favorite" : "");
  favorite.setAttribute("aria-label", entry.favorite ? "Quitar de favoritos" : "Marcar como favorito");
  favorite.setAttribute("aria-pressed", String(Boolean(entry.favorite)));
  favorite.title = favorite.getAttribute("aria-label");
  favorite.textContent = entry.favorite ? "★" : "☆";
  favorite.addEventListener("click", event => { event.stopPropagation(); void toggleFavorite(entry.id); });
  const top = document.createElement("div");
  top.className = "entry-card-top";
  top.append(icon, favorite);
  const open = document.createElement("button");
  open.type = "button";
  open.className = "entry-open";
  open.addEventListener("click", () => openDetail(entry));
  const title = document.createElement("strong");
  title.textContent = entry.title;
  const subtitle = document.createElement("small");
  subtitle.textContent = entry.username || entry.url || "Sin identificador";
  open.append(title, subtitle);
  const meta = document.createElement("div");
  meta.className = "entry-card-meta";
  const kind = document.createElement("span");
  kind.textContent = (labels[entry.category] || "Entrada").toUpperCase();
  const modified = document.createElement("span");
  modified.textContent = new Date(entry.updatedAt).toLocaleDateString();
  meta.append(kind, modified);
  card.append(top, open, meta);
  return card;
}
async function toggleFavorite(id) {
  const previousEntries = state.entries;
  state.entries = state.entries.map(entry => entry.id === id ? { ...entry, favorite: !entry.favorite, updatedAt: new Date().toISOString() } : entry);
  try {
    await persist();
    renderEntries();
    renderHome();
    toast(state.entries.find(entry => entry.id === id)?.favorite ? "Guardado en favoritos." : "Quitado de favoritos.");
  } catch {
    state.entries = previousEntries;
    renderEntries();
    renderHome();
    toast("No se pudo actualizar el favorito.");
  }
}
function renderHome() {
  if (!$("home-total")) return;
  $("home-total").textContent = String(state.entries.length);
  const target = $("home-recent");
  target.replaceChildren();
  const recent = [...state.entries].sort((a,b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0,4);
  if (!recent.length) {
    const empty = document.createElement("div");
    empty.className = "home-empty";
    const title = document.createElement("strong");
    title.textContent = "Tu bóveda está preparada";
    const hint = document.createElement("span");
    hint.textContent = "Agrega tu primera cuenta para verla aquí.";
    empty.append(title, hint);
    target.append(empty);
    return;
  }
  for (const entry of recent) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "home-recent-row";
    row.addEventListener("click", () => openDetail(entry));
    const rowIcon = document.createElement("span");
    rowIcon.className = "entry-icon " + entry.category;
    rowIcon.textContent = categoryIcon(entry.category);
    const copy = document.createElement("span");
    copy.className = "home-recent-copy";
    const name = document.createElement("strong");
    name.textContent = entry.title;
    const account = document.createElement("small");
    account.textContent = entry.username || entry.url || "Sin identificador";
    copy.append(name, account);
    const star = document.createElement("span");
    star.className = "home-recent-star";
    star.textContent = entry.favorite ? "★" : "";
    const arrow = document.createElement("span");
    arrow.className = "home-recent-arrow";
    arrow.textContent = "›";
    row.append(rowIcon, copy, star, arrow);
    target.append(row);
  }
}
function renderEntries() {
  const query = $("search").value.trim().toLocaleLowerCase();
  let list = state.entries.filter(entry => {
    const categoryMatch = !state.category || entry.category === state.category;
    const queryMatch = [entry.title,entry.username,entry.url,entry.notes].join(" ").toLocaleLowerCase().includes(query);
    return categoryMatch && queryMatch;
  });
  const sort = $("sort").value;
  list.sort((a,b) => sort === "name" ? a.title.localeCompare(b.title, "es", { sensitivity:"base" })
    : sort === "created" ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt));
  const grid = $("entries");
  grid.replaceChildren(...list.map(makeEntryCard));
  const noResults = list.length === 0;
  $("empty").classList.toggle("hidden", !noResults);
  grid.classList.toggle("hidden", noResults);
  $("empty-title").textContent = state.entries.length ? "No hay resultados" : "Tu bóveda está lista";
  $("empty-copy").textContent = state.entries.length ? "Prueba otro término o cambia los filtros." : "Añade tu primera credencial para empezar.";
  $("empty-add").classList.toggle("hidden", state.entries.length > 0);
  $("entry-count").textContent = state.entries.length;
  $("nav-total").textContent = state.entries.length;
}
function showView(view, category = "") {
  state.view = view;
  state.category = category;
  const target = ({home:"home-view",all:"entries-view",login:"entries-view",card:"entries-view","secure-note":"entries-view",identity:"entries-view",generator:"generator-view",security:"security-view",settings:"settings-view"})[view] || "entries-view";
  ["home-view","entries-view","generator-view","security-view","settings-view"].forEach(id => $(id).classList.toggle("hidden", id !== target));
  $("crumb-title").textContent = labels[view] || labels.all;
  if (target === "home-view") renderHome();
  if (target === "entries-view") {
    $("page-title").textContent = view === "all" ? "Todas las cuentas" : (labels[view] || labels.all);
    $("page-description").textContent = "Tus credenciales en una lista ordenada y fácil de recorrer.";
    renderEntries();
  }
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === view || (category && button.dataset.category === category)));
  document.querySelectorAll("[data-mobile-view]").forEach(button => button.classList.toggle("active", button.dataset.mobileView === view));
  $("category-filter").value = category;
  if (view === "generator") makeGeneratedPassword();
  if (view === "security") renderSecurity();
}
function openEntry(entry = null) {
  $("entry-form").reset();
  $("entry-id").value = entry?.id || "";
  $("entry-modal-title").textContent = entry ? "Editar entrada" : "Nueva entrada";
  $("entry-title").value = entry?.title || "";
  $("entry-category").value = entry?.category || "login";
  $("entry-username").value = entry?.username || "";
  $("entry-url").value = entry?.url || "";
  $("entry-secret").value = entry?.secret || "";
  $("entry-notes").value = entry?.notes || "";
  $("entry-modal").showModal();
}

$("entry-form").addEventListener("submit", async event => {
  event.preventDefault();
  const title = $("entry-title").value.trim();
  const urlText = $("entry-url").value.trim();
  if (!title) return;
  if (urlText) {
    try {
      const url = new URL(urlText);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("URL inválida");
    } catch { toast("Introduce una dirección válida que comience por https:// o http://."); return; }
  }
  const id = $("entry-id").value || crypto.randomUUID();
  const previous = state.entries.find(item => item.id === id);
  const entry = {
    id, title, category:$("entry-category").value, username:$("entry-username").value.trim(),
    url:urlText, secret:$("entry-secret").value, notes:$("entry-notes").value,
    favorite:Boolean(previous?.favorite), createdAt:previous?.createdAt || new Date().toISOString(),
    updatedAt:new Date().toISOString()
  };
  const previousEntries = state.entries;
  const nextEntries = [...state.entries];
  const index = nextEntries.findIndex(item => item.id === id);
  if (index < 0) nextEntries.unshift(entry); else nextEntries[index] = entry;
  state.entries = nextEntries;
  try {
    await persist();
    $("entry-modal").close();
    $("search").value = "";
    showView("all");
    toast("Entrada guardada y cifrada.");
  } catch {
    state.entries = previousEntries;
    toast("No se pudo guardar la entrada. No se han aplicado los cambios.");
  }
});

$("edit-entry").addEventListener("click", () => {
  const entry = state.entries.find(item => item.id === state.selectedId);
  $("detail-modal").close();
  if (entry) openEntry(entry);
});
$("delete-entry").addEventListener("click", async () => {
  if (state.confirmDelete && !confirm("¿Eliminar esta entrada permanentemente?")) return;
  const previousEntries = state.entries;
  state.entries = state.entries.filter(item => item.id !== state.selectedId);
  try { await persist(); $("detail-modal").close(); renderEntries(); toast("Entrada eliminada."); }
  catch {
    state.entries = previousEntries;
    renderEntries();
    toast("No se pudo eliminar la entrada. La entrada se ha conservado.");
  }
});

async function copyValue(value, sensitive) {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    clearTimeout(state.clipboardTimer);
    state.clipboardValue = sensitive ? value : "";
    if (sensitive && state.clipboardClearSeconds > 0) {
      const delay = state.clipboardClearSeconds * 1000;
      state.clipboardTimer = setTimeout(async () => {
        try {
          const current = await navigator.clipboard.readText();
          if (current === state.clipboardValue) await navigator.clipboard.writeText("");
        } catch { /* Los permisos del portapapeles varían según el navegador y Android WebView. */ }
        state.clipboardValue = "";
      }, delay);
      toast("Copiado. Limpieza automática en " + state.clipboardClearSeconds + " s.");
    } else if (sensitive) {
      toast("Copiado. Se limpiará al bloquear la bóveda.");
    } else toast("Copiado al portapapeles.");
  } catch { toast("El dispositivo no permitió copiar el contenido."); }
}

function generatorOptions() {
  return {
    upper:$("opt-upper").checked, lower:$("opt-lower").checked,
    numbers:$("opt-numbers").checked, symbols:$("opt-symbols").checked,
    excludeAmbiguous:!$("opt-ambiguous").checked
  };
}
function makeGeneratedPassword() {
  try { $("generated").value = generatePassword(Number($("length").value), generatorOptions()); }
  catch (error) { toast(error.message); }
}
$("generate-again").addEventListener("click", makeGeneratedPassword);
$("length").addEventListener("input", () => { $("length-display").textContent = $("length").value; makeGeneratedPassword(); });
["opt-upper","opt-lower","opt-numbers","opt-symbols","opt-ambiguous"].forEach(id => $(id).addEventListener("change", makeGeneratedPassword));
$("copy-generated").addEventListener("click", () => copyValue($("generated").value, false));
$("save-generated").addEventListener("click", () => { openEntry(); $("entry-secret").value = $("generated").value; });
$("generate-in-entry").addEventListener("click", () => {
  $("entry-secret").value = generatePassword(24, {upper:true,lower:true,numbers:true,symbols:true,excludeAmbiguous:true});
});

function statCard(title, value, description, variant = "") {
  const card = document.createElement("div");
  card.className = "stat-card " + variant;
  const label = document.createElement("span"); label.textContent = title;
  const number = document.createElement("strong"); number.textContent = value;
  const note = document.createElement("small"); note.textContent = description;
  card.append(label, number, note);
  return card;
}
function renderSecurity() {
  const audit = analyzePasswordSecurity(state.entries);
  const affectedIds = new Set([...audit.shortIds, ...audit.duplicateIds]);
  $("security-summary").replaceChildren(
    statCard("Contraseñas", String(audit.analyzedCount), "accesos analizados"),
    statCard("Cortas", String(audit.shortIds.size), "criterio orientativo", audit.shortIds.size ? "warning" : "good"),
    statCard("Reutilizadas", String(audit.duplicateIds.size), "entradas afectadas", audit.duplicateIds.size ? "warning" : "good")
  );
  const list = $("security-list");
  list.replaceChildren();
  for (const entry of state.entries) {
    if (!affectedIds.has(entry.id)) continue;
    const problems = [];
    if (audit.shortIds.has(entry.id)) problems.push("Contraseña corta");
    if (audit.duplicateIds.has(entry.id)) problems.push("Contraseña reutilizada");
    const row = document.createElement("div"); row.className = "security-row";
    const name = document.createElement("strong"); name.textContent = entry.title;
    const issue = document.createElement("span"); issue.textContent = problems.join(" · ");
    const button = document.createElement("button"); button.className = "btn btn-secondary btn-small"; button.textContent = "Revisar";
    button.addEventListener("click", () => openEntry(entry));
    row.append(name, issue, button); list.append(row);
  }
  if (!affectedIds.size) {
    const message = document.createElement("p"); message.className = "muted";
    message.textContent = "No se encontraron contraseñas cortas o reutilizadas en los accesos analizados.";
    list.append(message);
  }
}

async function exportBackup() {
  if (!state.envelope) return;
  const blob = new Blob([JSON.stringify(state.envelope)], {type:"application/vnd.tansoro.backup+json"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "OrionGuard-" + new Date().toISOString().slice(0,10) + ".tansoro";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Copia cifrada exportada.");
}
$("export-backup").addEventListener("click", exportBackup);

function chooseRestore(target) {
  state.restoreTarget = target;
  $(target === "gate" ? "restore-file-gate" : "restore-file-settings").click();
}
$("restore-at-gate").addEventListener("click", () => chooseRestore("gate"));
$("import-backup").addEventListener("click", () => chooseRestore("settings"));
["restore-file-gate","restore-file-settings"].forEach(id => {
  $(id).addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) { toast("La copia supera el tamaño máximo admitido."); return; }
    try {
      state.pendingRestore = JSON.parse(await file.text());
      $("restore-password").value = "";
      $("restore-modal").showModal();
    } catch { toast("El archivo no es una copia OrionGuard válida (también se admiten copias .neriva y .vaultis anteriores)."); }
  });
});
$("restore-form").addEventListener("submit", async event => {
  event.preventDefault();
  const password = $("restore-password").value;
  try {
    const result = await unlockVault(password, state.pendingRestore);
    if (state.restoreTarget === "settings" && !confirm("La copia es válida. Reemplazará la bóveda actual. ¿Continuar?")) return;
    if (state.restoreTarget === "gate" && await getEnvelope() &&
        !confirm("Esto reemplazará la bóveda local existente. ¿Continuar?")) return;
    await disableBiometricUnlock().catch(() => {});
    await setEnvelope(state.pendingRestore);
    state.envelope = state.pendingRestore;
    state.dataKey = result.dataKey;
    state.entries = result.payload.entries;
    state.pendingRestore = null;
    $("restore-modal").close();
    clearPasswordFields();
    if (state.restoreTarget === "gate") await showWorkspace();
    else {
      showView("all");
      await refreshBiometricControls();
      toast("Copia restaurada correctamente. Vuelve a activar la biometría si la necesitas.");
    }
  } catch {
    $("restore-error").textContent = "No se pudo descifrar la copia. Revisa la contraseña y el archivo.";
  }
});

$("change-password-open").addEventListener("click", () => {
  $("password-form").reset(); $("password-error").textContent = ""; $("password-modal").showModal();
});
$("biometric-level").addEventListener("change", event => {
  state.biometricLevel = event.target.value === "extended" ? "extended" : "strong";
  persistPreferences();
  void refreshBiometricControls();
});
$("biometric-toggle").addEventListener("click", async () => {
  if (state.biometricEnabled) {
    if (!confirm("Se eliminará la credencial biométrica guardada en este dispositivo. La contraseña maestra seguirá funcionando. ¿Continuar?")) return;
    try {
      await disableBiometricUnlock();
      await refreshBiometricControls();
      toast("Desbloqueo biométrico desactivado.");
    } catch { toast("No se pudo desactivar la credencial biométrica."); }
    return;
  }
  if (!state.biometricAvailable) return;
  $("biometric-form").reset();
  $("biometric-error").textContent = "";
  $("biometric-modal-description").textContent = state.biometricLevel === "extended"
    ? "Nivel ampliado: tras validar el rostro u otra biometría del sistema, OrionGuard leerá una credencial cifrada del almacén nativo. La Clase 2 no queda vinculada criptográficamente a la clave de Keystore y ofrece menos protección que la Clase 3."
    : "Máxima seguridad: Android Keystore protegerá la credencial y exigirá una nueva autenticación biométrica fuerte de Clase 3 en cada desbloqueo.";
  $("biometric-modal").showModal();
});
$("biometric-modal").addEventListener("close", () => { $("biometric-master").value = ""; });
$("biometric-form").addEventListener("submit", async event => {
  event.preventDefault();
  const password = $("biometric-master").value;
  const submit = $("biometric-form").querySelector('[type="submit"]');
  submit.disabled = true;
  $("biometric-error").textContent = "";
  try {
    if (!state.envelope) throw new Error("La bóveda no está desbloqueada.");
    await unlockVault(password, state.envelope);
    await enableBiometricUnlock(password, state.biometricLevel);
    $("biometric-modal").close();
    await refreshBiometricControls();
    toast("Desbloqueo biométrico activado.");
  } catch (error) {
    $("biometric-error").textContent = error.message || "No se pudo activar el desbloqueo biométrico.";
  } finally {
    $("biometric-master").value = "";
    submit.disabled = false;
  }
});
$("password-form").addEventListener("submit", async event => {
  event.preventDefault();
  const oldPassword = $("old-master").value;
  const newPassword = $("new-master").value;
  try {
    if (!newPassword.length) throw new Error("La contraseña maestra no puede estar vacía.");
    if (newPassword !== $("new-master-confirm").value) throw new Error("La confirmación no coincide.");
    const biometricWasEnabled = state.biometricEnabled;
    const updated = await changeMasterPassword(state.envelope, oldPassword, newPassword);
    await setEnvelope(updated);
    state.envelope = updated;
    let biometricRefreshed = true;
    if (biometricWasEnabled) {
      try { await enableBiometricUnlock(newPassword, state.biometricEnabledLevel || state.biometricLevel); }
      catch {
        biometricRefreshed = false;
        await disableBiometricUnlock().catch(() => {});
      }
    }
    $("password-modal").close();
    await refreshBiometricControls();
    toast(biometricWasEnabled && !biometricRefreshed
      ? "Contraseña actualizada. Vuelve a activar la biometría."
      : "Contraseña maestra actualizada.");
  } catch (error) {
    $("password-error").textContent = error.message || "No se pudo cambiar la contraseña.";
  } finally {
    clearPasswordFields();
  }
});

$("delete-vault").addEventListener("click", async () => {
  if (state.confirmDelete && !confirm("Se eliminará la bóveda local. Exporta una copia cifrada antes de continuar. ¿Eliminarla?")) return;
  try {
    await disableBiometricUnlock().catch(() => {});
    await removeVault();
    showGate(false);
    toast("Bóveda eliminada de este dispositivo.");
  } catch { toast("No se pudo eliminar la bóveda local."); }
});

function resetActivity() { state.lastActivity = Date.now(); }
["pointerdown","keydown","touchstart"].forEach(name => document.addEventListener(name, resetActivity, {passive:true}));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) state.hiddenAt = Date.now();
  else if (state.lockOnBackground && state.dataKey && state.hiddenAt && Date.now() - state.hiddenAt > 30000) lockVault();
  else resetActivity();
});
setInterval(() => {
  if (state.dataKey && Date.now() - state.lastActivity > state.idleMinutes * 60000) lockVault();
}, 4000);

async function lockVault() {
  if (!state.dataKey) return;
  const copiedSecret = state.clipboardValue;
  // Bloquea la bóveda inmediatamente; el portapapeles no retrasa el cierre.
  showGate(true);
  toast("Bóveda bloqueada.");
  if (!copiedSecret) return;
  try {
    const current = await navigator.clipboard.readText();
    if (current === copiedSecret) await navigator.clipboard.writeText("");
  } catch { /* Android o el navegador pueden denegar permisos del portapapeles. */ }
}

$("lock-button").addEventListener("click", lockVault);
$("mobile-lock").addEventListener("click", lockVault);
function savePreferenceAndNotify(message) {
  toast(persistPreferences() ? message : "El cambio solo durará esta sesión: no se pudo guardar la preferencia.");
}
$("auto-lock").addEventListener("change", event => {
  state.idleMinutes = Number(event.target.value);
  savePreferenceAndNotify("Tiempo de bloqueo guardado.");
});
$("theme-select").addEventListener("change", event => {
  state.theme = event.target.value;
  applyTheme();
  savePreferenceAndNotify("Tema visual guardado.");
});
$("accent-select").addEventListener("change", event => {
  state.accent = event.target.value;
  applyTheme();
  savePreferenceAndNotify("Color de acento guardado.");
});
$("clipboard-timeout").addEventListener("change", event => {
  state.clipboardClearSeconds = Number(event.target.value);
  savePreferenceAndNotify("Preferencia del portapapeles guardada.");
});
for (const [id, key, message] of [
  ["carbon-fiber-toggle", "carbonFiber", "Fondo de fibra de carbono actualizado."],
  ["compact-mode-toggle", "compactMode", "Densidad de interfaz actualizada."],
  ["reduce-motion-toggle", "reduceMotion", "Preferencia de movimiento actualizada."],
  ["lock-background-toggle", "lockOnBackground", "Bloqueo al salir actualizado."],
  ["confirm-delete-toggle", "confirmDelete", "Confirmación de eliminación actualizada."]
]) {
  $(id).addEventListener("change", event => {
    state[key] = event.target.checked;
    applyTheme();
    savePreferenceAndNotify(message);
  });
}
$("reset-preferences").addEventListener("click", () => {
  if (!confirm("Se restaurarán los ajustes de apariencia y comportamiento. La bóveda y sus entradas no se modificarán. ¿Continuar?")) return;
  Object.assign(state, DEFAULT_PREFERENCES);
  applyTheme();
  savePreferenceAndNotify("Preferencias restauradas.");
  void refreshBiometricControls();
});
const systemThemeQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
systemThemeQuery?.addEventListener?.("change", () => {
  if (state.theme === "system") applyTheme();
});
$("add-entry").addEventListener("click", () => openEntry());
$("home-add").addEventListener("click", () => openEntry());
$("home-all").addEventListener("click", () => showView("all"));
$("empty-add").addEventListener("click", () => openEntry());
$("search").addEventListener("input", renderEntries);
$("sort").addEventListener("change", renderEntries);
$("category-filter").addEventListener("change", event => showView(event.target.value || "all", event.target.value || ""));
document.querySelectorAll(".nav-item[data-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll(".nav-item[data-category]").forEach(button => button.addEventListener("click", () => showView(button.dataset.category, button.dataset.category)));
document.querySelectorAll("[data-mobile-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.mobileView)));

let swipeStartX = null;
$("home-view").addEventListener("touchstart", event => { swipeStartX = event.changedTouches[0]?.clientX ?? null; }, { passive:true });
$("home-view").addEventListener("touchend", event => {
  const endX = event.changedTouches[0]?.clientX;
  if (swipeStartX !== null && Number.isFinite(endX) && swipeStartX - endX > 55) showView("all");
  swipeStartX = null;
}, { passive:true });
$("entries-view").addEventListener("touchstart", event => { swipeStartX = event.changedTouches[0]?.clientX ?? null; }, { passive:true });
$("entries-view").addEventListener("touchend", event => {
  const endX = event.changedTouches[0]?.clientX;
  if (swipeStartX !== null && Number.isFinite(endX) && endX - swipeStartX > 55) showView("home");
  swipeStartX = null;
}, { passive:true });
document.addEventListener("click", event => {
  const reveal = event.target.closest("[data-reveal]");
  if (reveal) {
    const input = $(reveal.dataset.reveal);
    input.type = input.type === "password" ? "text" : "password";
  }
  const close = event.target.closest("[data-close]");
  if (close) $(close.dataset.close).close();
});
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && state.dataKey) {
    event.preventDefault(); $("search").focus();
  }
  if (event.key === "Escape") {
    ["entry-modal","detail-modal","restore-modal","password-modal","biometric-modal"].forEach(id => {
      if ($(id).open) $(id).close();
    });
  }
});

(async function start() {
  syncSettingsControls();
  applyTheme(state.theme);
  if (!window.isSecureContext || !crypto?.subtle || !indexedDB) {
    $("gate-error").textContent = "Este entorno no ofrece criptografía o almacenamiento seguros. Usa HTTPS, localhost o OrionGuard Android.";
    $("gate-submit").disabled = true;
    return;
  }
  try {
    const envelope = await getEnvelope();
    setGateMode(Boolean(envelope));
    if (!Capacitor.isNativePlatform() && !window.__TAURI_INTERNALS__ && "serviceWorker" in navigator) {
      try { await navigator.serviceWorker.register("./sw.js"); } catch {}
    }
  } catch {
    $("gate-error").textContent = "No se pudo acceder al almacenamiento seguro de este dispositivo.";
    $("gate-submit").disabled = true;
  }
})();