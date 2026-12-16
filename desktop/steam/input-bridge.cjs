// Ponte ISteamInput (rodada 8): desenho + fallback honesto.
//
// O layout VDF (rodada 7) só vira entrada se o jogo ler a API
// ISteamInput. Esta ponte é o módulo do processo main que faz
// isso quando o backend existe — e declara que não existe quando
// não existe, sem fingir controle:
//
// - Backend = objeto injetado (em produção, o cliente do
//   steamworks.js; nos testes, um fake). A ponte sonda a
//   superfície ISteamInput conhecida (init/runFrame/handles/
//   GetDigitalActionData/GetAnalogActionData/ActivateActionSet)
//   em vez de presumir que o binding expõe: steamworks.js pode
//   não expor input, e aí o estado é { active:false, reason } e
//   o renderer segue com Gamepad API/teclado (contrato da
//   rodada 7). Nenhum App ID é inventado: sem Steam inicializada,
//   a ponte nem tenta.
// - O renderer consome só NOMES de ação (steam/input-actions.cjs):
//   poll() devolve estado nomeado do action set ativo, com
//   pressed/released por borda. Remapear no Steam Input funciona
//   sem tocar no jogo; nada emula teclado/mouse.
// - Nunca lança: erro do backend degrada p/ inativo com motivo,
//   igual ao resto da ponte Steam (steam.cjs).
// - Glifo: se o backend expõe GetGlyphForActionOrigin, usa o
//   oficial; senão cai p/ a tabela de glifos das definições
//   (deck/xbox/teclado) — a UI nunca mostra tecla emulada.

const { ACTION_SETS } = require("./input-actions.cjs");

const REQUIRED = [
  "getActionSetHandle", "activateActionSet",
  "getDigitalActionHandle", "getDigitalActionData",
  "getAnalogActionHandle", "getAnalogActionData",
];

// Handle de verdade: InputHandle_t é inteiro não-zero (o binding
// pode entregar number, bigint ou string opaca, como no fake dos
// testes). Truthiness aceitava []/true/{} e "0" como handle e a
// ponte declarava ativa sobre superfície podre (provado
// 2026-12-16); handle zero é ação não declarada no manifesto.
function isValidHandle(handle) {
  if (typeof handle === "number")
    return Number.isFinite(handle) && handle !== 0;
  if (typeof handle === "bigint") return handle !== 0n;
  if (typeof handle === "string")
    return handle.trim() !== "" && handle.trim() !== "0";
  return false;
}

function neutralState(reason) {
  return {
    active: false, source: "none", reason,
    set: null, controllers: [], digital: {}, analog: {},
  };
}

function createInputBridge(options = {}) {
  const backend = options.backend || null; // ex.: client.input
  const log = typeof options.log === "function" ? options.log : () => {};
  let status;
  let activeSet = null;
  let previous = {}; // nome -> bool (borda pressed/released)
  const handles = { sets: new Map(), digital: new Map(), analog: new Map() };
  let timer = null;

  function degrade(reason) {
    status = { active: false, reason };
    log("warn", "steam-input", reason);
    return status;
  }

  // Sonda o backend uma vez. Não inicializa Steam nem inventa
  // App ID: quem chama só passa backend se initSteam deu certo.
  function init() {
    if (!backend)
      return degrade("sem backend ISteamInput (Steam não inicializada ou binding sem input)");
    const missing = REQUIRED.filter((fn) => typeof backend[fn] !== "function");
    if (missing.length)
      return degrade(`backend sem ISteamInput completo: falta ${missing.join(", ")}`);
    try {
      // ISteamInput::Init devolve bool: false explícito é recusa,
      // não ponte ativa. Wrapper void (undefined) segue aceito —
      // só a recusa declarada degrada, sem presumir o retorno.
      if (typeof backend.init === "function" &&
          backend.init() === false)
        return degrade("ISteamInput init recusou (retornou false)");
      // Resolve handles de todos os sets/ações já na entrada:
      // handle 0 = ação não declarada no manifesto IGA publicado.
      for (const set of ACTION_SETS) {
        const setHandle = backend.getActionSetHandle(set.name);
        if (!isValidHandle(setHandle))
          return degrade(`action set sem handle: ${set.name}`);
        handles.sets.set(set.name, setHandle);
        for (const action of set.actions) {
          const key = `${set.name}/${action.name}`;
          const handle = action.kind === "button"
            ? backend.getDigitalActionHandle(action.name)
            : backend.getAnalogActionHandle(action.name);
          if (!isValidHandle(handle))
            return degrade(`ação sem handle no manifesto: ${key}`);
          (action.kind === "button" ? handles.digital : handles.analog).set(key, handle);
        }
      }
    } catch (error) {
      return degrade(`ISteamInput falhou ao inicializar: ${error && error.message || error}`);
    }
    status = { active: true, reason: null };
    return status;
  }

  function activateActionSet(name) {
    if (!status || !status.active) return false;
    if (!handles.sets.has(name)) return false;
    try {
      // ISteamInput ativa por controle; sem lista de controles,
      // o backend aplica ao(s) conectado(s). Controller handle
      // explícito entra quando houver prova no Deck/Windows.
      for (const controller of controllers()) {
        backend.activateActionSet(controller, handles.sets.get(name));
      }
      activeSet = name;
      previous = {};
      return true;
    } catch (error) {
      degrade(`ActivateActionSet falhou: ${error && error.message || error}`);
      return false;
    }
  }

  function controllers() {
    if (typeof backend.getConnectedControllers !== "function") return [0];
    const list = backend.getConnectedControllers();
    return Array.isArray(list) && list.length ? list : [0];
  }

  // Estado nomeado do set ativo. Sem backend: estado neutro com
  // motivo — o renderer mantém Gamepad API/teclado.
  function poll() {
    if (!status) init();
    if (!status.active) return neutralState(status.reason);
    const set = ACTION_SETS.find((s) => s.name === activeSet) || ACTION_SETS[0];
    try {
      if (typeof backend.runFrame === "function") backend.runFrame();
      const controller = controllers()[0];
      const digital = {}, analog = {};
      // Sem coerção do backend: Boolean("false") é true e
      // Number(true)/Number("0.5") são 1/0.5 — retorno podre do
      // binding virava botão apertado e analógico defletido sem
      // ninguém tocar no controle (provado 2026-12-16). Só
      // boolean/número finito de verdade vale; o resto é neutro.
      const record = (data) =>
        data && typeof data === "object" && !Array.isArray(data) ? data : {};
      const clamp = (v) => typeof v === "number" && Number.isFinite(v)
        ? Math.max(-1, Math.min(1, v)) : 0;
      for (const action of set.actions) {
        const key = `${set.name}/${action.name}`;
        if (action.kind === "button") {
          const data = record(backend.getDigitalActionData(controller, handles.digital.get(key)));
          const state = data.state === true;
          digital[action.name] = {
            active: data.active === true, state,
            pressed: state && !previous[action.name],
            released: !state && previous[action.name] === true,
          };
          previous[action.name] = state;
        } else {
          const data = record(backend.getAnalogActionData(controller, handles.analog.get(key)));
          analog[action.name] = {
            active: data.active === true, x: clamp(data.x), y: clamp(data.y),
          };
        }
      }
      return {
        active: true, source: "steam-input", reason: null,
        set: set.name, controllers: controllers(), digital, analog,
      };
    } catch (error) {
      degrade(`leitura ISteamInput falhou: ${error && error.message || error}`);
      return neutralState(status.reason);
    }
  }

  // Glifo oficial se o backend der; senão tabela das definições.
  function glyphFor(setName, actionName, device = "deck") {
    const set = ACTION_SETS.find((s) => s.name === setName);
    const action = set && set.actions.find((a) => a.name === actionName);
    if (!action) return null;
    if (status && status.active
        && typeof backend.getGlyphForActionOrigin === "function"
        && typeof backend.getActionOrigin === "function") {
      try {
        const origin = backend.getActionOrigin(
          controllers()[0], handles.sets.get(setName),
          handles.digital.get(`${setName}/${actionName}`)
            ?? handles.analog.get(`${setName}/${actionName}`));
        const glyph = origin && backend.getGlyphForActionOrigin(origin);
        // Só string de verdade é glifo oficial: String(["A"])
        // fingia glifo do Steam Input vindo de retorno podre.
        if (typeof glyph === "string" && glyph)
          return { glyph, source: "steam-input" };
      } catch { /* cai p/ a tabela */ }
    }
    // Só glifo string de verdade: glyph["constructor"] herda a
    // função Object do protótipo e o device podre devolvia
    // função como glifo das definições (provado 2026-12-16).
    const tableGlyph = action.glyph[device];
    return {
      glyph: typeof tableGlyph === "string" && tableGlyph
        ? tableGlyph : action.glyph.deck,
      source: "definitions",
    };
  }

  // Polling opcional p/ empurrar estado ao renderer por IPC.
  // Scheduler injetável p/ teste; timer real não segura o app.
  function start(onState, intervalMs = 16, scheduler = setInterval) {
    stop();
    timer = scheduler(() => onState(poll()), intervalMs);
    if (timer && typeof timer.unref === "function") timer.unref();
    return timer;
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  return {
    init, activateActionSet, poll, glyphFor, start, stop,
    get status() { return status || { active: false, reason: "não inicializada" }; },
    get activeSet() { return activeSet; },
  };
}

module.exports = { createInputBridge, neutralState };
