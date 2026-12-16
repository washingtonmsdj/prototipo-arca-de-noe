// Ponte mínima e segura para o renderer (contextIsolation ligado).
// Expõe conquistas, save em arquivo e janela; nada de Node no jogo.
// Contrato completo (slots, modos, eventos) em docs/STEAM.md.
const { contextBridge, ipcRenderer } = require("electron");

const on = (channel) => (callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener); // unsubscribe
};

contextBridge.exposeInMainWorld("arcaDesktop", {
  isDesktop: true,
  unlockAchievement: (name) => ipcRenderer.invoke("steam:unlock-achievement", name),
  setStat: (name, value) => ipcRenderer.invoke("steam:set-stat", name, value),
  steamDefinitions: () => ipcRenderer.invoke("steam:definitions"),
  // Ações nomeadas do Steam Input: { sets: [{ name, title, actions:
  // [{ name, kind, title, glyph: { deck, xbox, keyboard } }] }] }.
  inputDefinitions: () => ipcRenderer.invoke("steam:input-definitions"),
  // Estado nomeado do Steam Input (ponte ISteamInput): sem Steam
  // ou sem backend, { active:false, source:"none", reason } e o
  // jogo lê Gamepad API/teclado. activateInputSet("Menu"|"Gameplay")
  // ao abrir/fechar menu.
  inputState: () => ipcRenderer.invoke("steam:input-state"),
  activateInputSet: (name) => ipcRenderer.invoke("steam:input-activate-set", name),
  // Acessibilidade de entrada (rodada 12): remapeamento persistido
  // das ações de botão + câmera. getInputSettings() devolve
  // { settings: { camera: { mouseSensitivity, gamepadSensitivity,
  //   invertMouseY, invertGamepadY, deadzone }, bindings },
  //   effective: { Gameplay: { Interact: { keyboard, keyboardLabel,
  //   gamepadButton, gamepadLabel: { deck, xbox }, remapped } } } }.
  // setInputBinding("Gameplay","Interact","keyboard","KeyF") valida
  // conflito/reservado e devolve { ok, reason, conflicts, ...view };
  // value null desvincula. resetInputBindings(set?, action?) volta
  // ao padrão. setInputSettings({ camera: {...} }) mescla parcial.
  // A câmera aplica: delta * sensibilidade do dispositivo, Y
  // invertido se invert*Y (contrato em docs/STEAM.md).
  getInputSettings: () => ipcRenderer.invoke("input:get-settings"),
  setInputSettings: (partial) => ipcRenderer.invoke("input:set-settings", partial),
  setInputBinding: (setName, actionName, device, value) =>
    ipcRenderer.invoke("input:set-binding", setName, actionName, device, value),
  resetInputBindings: (setName, actionName) =>
    ipcRenderer.invoke("input:reset-bindings", setName, actionName),
  onInputSettingsChanged: on("input:settings-changed"),
  // Saves: slot = [a-z0-9_-]{1,32}; write aceita objeto ou string JSON,
  // read devolve string JSON ou null (cai p/ .bak se corrompido).
  writeSave: (slot, json) => ipcRenderer.invoke("save:write", slot, json),
  readSave: (slot) => ipcRenderer.invoke("save:read", slot),
  listSaves: () => ipcRenderer.invoke("save:list"),
  deleteSave: (slot) => ipcRenderer.invoke("save:delete", slot),
  // Conflito local × nuvem (rodada 9): inspectSaves() ao abrir o
  // título; slot com needsChoice=true traz candidates[] (id=hash,
  // origin atual|backup-nuvem|backup-local, summary com nome/data
  // dos slots) p/ a tela de escolha; resolveSave(slot, id) promove
  // a escolhida sem apagar as outras. Gravar em slot em conflito
  // ou de versão mais nova é recusado até resolver/atualizar.
  inspectSaves: () => ipcRenderer.invoke("save:inspect"),
  resolveSave: (slot, candidateId) => ipcRenderer.invoke("save:resolve", slot, candidateId),
  listSaveBackups: (slot) => ipcRenderer.invoke("save:backups", slot),
  // Janela: { mode: fullscreen|borderless|windowed, width, height,
  // x, y, displayId }. set devolve { applied: live|recreated, settings }.
  getWindowSettings: () => ipcRenderer.invoke("window:get-settings"),
  setWindowSettings: (partial) => ipcRenderer.invoke("window:set-settings", partial),
  onWindowSettingsChanged: on("window:settings-changed"),
  // Cursor: pedir permissão antes de requestPointerLock; ao receber
  // cursor-released (perdeu foco), sair do pointer lock.
  requestCursorCapture: (state) =>
    ipcRenderer.invoke("window:request-cursor-capture", state),
  onCursorReleased: on("window:cursor-released"),
  // Versão/canal p/ título/about da UI: { version, channel, label }.
  // channel: dev | beta | release (release só quando o build declara).
  getBuildInfo: () => ipcRenderer.invoke("app:get-build-info"),
  // Edição do produto: { edition: full|demo, isDemo, limits, productName }.
  // Na demo, limits declara o corte (conteúdo, slots, conquistas/cloud
  // desligados, CTA de wishlist); a cena deve respeitar limits.maxDeck etc.
  getEdition: () => ipcRenderer.invoke("app:get-edition"),
  // Diagnóstico: abrir pasta de logs (suporte) e reportar erro do
  // renderer p/ o log local mascarado. Nada é enviado p/ fora.
  openLogsFolder: () => ipcRenderer.invoke("app:open-logs-folder"),
  reloadGame: () => ipcRenderer.invoke("app:reload-game"),
  reportError: (message) =>
    ipcRenderer.invoke("diagnostics:renderer-error", String(message || "")),
  // Ctrl+Q avisa aqui antes de fechar (1,5 s p/ autosave).
  onQuitRequested: on("app:quit-requested"),
});

// Temporário até a lane de src esconder isto no modo desktop:
// o link "Voltar ao laboratório" aponta para a home, que não existe
// na build de lançamento (chunk do laboratório fica fora do pacote).
window.addEventListener("DOMContentLoaded", () => {
  const hide = () =>
    document.querySelectorAll('a[href="/"]').forEach((a) => (a.style.display = "none"));
  hide();
  new MutationObserver(hide).observe(document.documentElement, { childList: true, subtree: true });
});
