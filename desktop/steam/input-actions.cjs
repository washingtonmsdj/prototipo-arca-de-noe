// Steam Input — fonte única das ações nomeadas do jogo (rodada 7).
// O renderer lê AÇÕES (mover, interagir, construir...), nunca teclas:
// quem traduz botão físico -> ação é o layout do Steam Input
// (desktop/steam-input/*.vdf, gerado por scripts/make-steam-input.cjs)
// ou, fora da Steam, a Gamepad API com o mesmo mapa standard abaixo.
// Nada aqui emula teclado/mouse: binding "key_press"/"mouse_button"
// é proibido por teste, senão o glifo na tela mente.
//
// Estado honesto: gamepad lê menus/HUD e gameplay (mover, câmera,
// interagir, correr, zoom e os atalhos de painel/categoria), e a
// ponte ISteamInput existe no processo main
// (desktop/steam/input-bridge.cjs, ligada em desktop/main.cjs).
// Parcial segue sendo o selo: sem prova com controle/Deck reais e
// sem App ID, nada aqui declara controle completo (docs/STEAM.md).

// kind: "stick" (StickPadGyro) | "trigger" (AnalogTrigger) | "button"
// bindings: entradas físicas padrão do layout oficial (Deck/Xbox).
// glyph: o que a UI mostra por último dispositivo usado.
const ACTION_SETS = [
  {
    name: "Gameplay",
    title: { en: "Gameplay", "pt-BR": "Jogo" },
    actions: [
      { name: "Move", kind: "stick", inputMode: "joystick_move",
        title: { en: "Move Noah", "pt-BR": "Mover Noé" },
        bindings: [{ source: "left_joystick" }],
        glyph: { deck: "L", xbox: "LS", keyboard: "WASD" } },
      { name: "Camera", kind: "stick", inputMode: "absolute_mouse",
        title: { en: "Camera", "pt-BR": "Câmera" },
        bindings: [{ source: "right_joystick" }],
        glyph: { deck: "R", xbox: "RS", keyboard: "Mouse" } },
      { name: "ZoomOut", kind: "trigger",
        title: { en: "Zoom out", "pt-BR": "Afastar câmera" },
        bindings: [{ source: "left_trigger" }],
        glyph: { deck: "L2", xbox: "LT", keyboard: "Roda ↓" } },
      { name: "ZoomIn", kind: "trigger",
        title: { en: "Zoom in", "pt-BR": "Aproximar câmera" },
        bindings: [{ source: "right_trigger" }],
        glyph: { deck: "R2", xbox: "RT", keyboard: "Roda ↑" } },
      { name: "Interact", kind: "button",
        title: { en: "Interact", "pt-BR": "Interagir" },
        bindings: [{ source: "button_diamond", input: "button_a" }],
        glyph: { deck: "A", xbox: "A", keyboard: "E" } },
      { name: "Cancel", kind: "button",
        title: { en: "Cancel / back", "pt-BR": "Cancelar / voltar" },
        bindings: [{ source: "button_diamond", input: "button_b" }],
        glyph: { deck: "B", xbox: "B", keyboard: "Esc" } },
      { name: "Build", kind: "button",
        title: { en: "Build / place piece", "pt-BR": "Construir / colocar peça" },
        bindings: [{ source: "button_diamond", input: "button_x" }],
        glyph: { deck: "X", xbox: "X", keyboard: "Clique" } },
      { name: "ToggleView", kind: "button",
        title: { en: "Toggle view", "pt-BR": "Alternar vista" },
        bindings: [{ source: "button_diamond", input: "button_y" }],
        glyph: { deck: "Y", xbox: "Y", keyboard: "V" } },
      { name: "PrevCategory", kind: "button",
        title: { en: "Previous piece / category", "pt-BR": "Peça / categoria anterior" },
        bindings: [
          { source: "switch", input: "left_bumper" },
          { source: "dpad", input: "dpad_west" },
        ],
        glyph: { deck: "L1", xbox: "LB", keyboard: "Roda ↓" } },
      { name: "NextCategory", kind: "button",
        title: { en: "Next piece / category", "pt-BR": "Próxima peça / categoria" },
        bindings: [
          { source: "switch", input: "right_bumper" },
          { source: "dpad", input: "dpad_east" },
        ],
        glyph: { deck: "R1", xbox: "RB", keyboard: "Roda ↑" } },
      // Correr no clique do analógico esquerdo (toggle): decisão
      // fechada na rodada 7 — B fica só cancelar, sem conflito.
      { name: "Run", kind: "button",
        title: { en: "Run (toggle)", "pt-BR": "Correr (alternar)" },
        bindings: [{ source: "left_joystick", input: "click" }],
        glyph: { deck: "L3", xbox: "LS", keyboard: "Shift" } },
      { name: "CenterCamera", kind: "button",
        title: { en: "Center camera", "pt-BR": "Centralizar câmera" },
        bindings: [{ source: "right_joystick", input: "click" }],
        glyph: { deck: "R3", xbox: "RS", keyboard: "—" } },
      { name: "Orders", kind: "button",
        title: { en: "Family orders", "pt-BR": "Ordens à família" },
        bindings: [{ source: "dpad", input: "dpad_north" }],
        glyph: { deck: "↑", xbox: "D-pad ↑", keyboard: "O" } },
      { name: "Codex", kind: "button",
        title: { en: "Codex", "pt-BR": "Códice" },
        bindings: [{ source: "dpad", input: "dpad_south" }],
        glyph: { deck: "↓", xbox: "D-pad ↓", keyboard: "C" } },
      { name: "Help", kind: "button",
        title: { en: "Map / help", "pt-BR": "Mapa / ajuda" },
        bindings: [{ source: "switch", input: "button_select" }],
        glyph: { deck: "⧉", xbox: "View", keyboard: "H" } },
      { name: "Pause", kind: "button",
        title: { en: "Pause / menu", "pt-BR": "Pausa / menu" },
        bindings: [{ source: "switch", input: "button_start" }],
        glyph: { deck: "☰", xbox: "Menu", keyboard: "Esc" } },
    ],
  },
  {
    name: "Menu",
    title: { en: "Menus", "pt-BR": "Menus" },
    actions: [
      { name: "MenuNavigate", kind: "stick", inputMode: "joystick_move",
        title: { en: "Navigate", "pt-BR": "Navegar" },
        bindings: [{ source: "left_joystick" }],
        glyph: { deck: "L", xbox: "LS", keyboard: "Setas" } },
      { name: "MenuUp", kind: "button",
        title: { en: "Up", "pt-BR": "Para cima" },
        bindings: [{ source: "dpad", input: "dpad_north" }],
        glyph: { deck: "↑", xbox: "D-pad ↑", keyboard: "↑" } },
      { name: "MenuDown", kind: "button",
        title: { en: "Down", "pt-BR": "Para baixo" },
        bindings: [{ source: "dpad", input: "dpad_south" }],
        glyph: { deck: "↓", xbox: "D-pad ↓", keyboard: "↓" } },
      { name: "MenuLeft", kind: "button",
        title: { en: "Left", "pt-BR": "Para a esquerda" },
        bindings: [{ source: "dpad", input: "dpad_west" }],
        glyph: { deck: "←", xbox: "D-pad ←", keyboard: "←" } },
      { name: "MenuRight", kind: "button",
        title: { en: "Right", "pt-BR": "Para a direita" },
        bindings: [{ source: "dpad", input: "dpad_east" }],
        glyph: { deck: "→", xbox: "D-pad →", keyboard: "→" } },
      { name: "MenuConfirm", kind: "button",
        title: { en: "Confirm", "pt-BR": "Confirmar" },
        bindings: [{ source: "button_diamond", input: "button_a" }],
        glyph: { deck: "A", xbox: "A", keyboard: "Enter" } },
      { name: "MenuBack", kind: "button",
        title: { en: "Back", "pt-BR": "Voltar" },
        bindings: [{ source: "button_diamond", input: "button_b" }],
        glyph: { deck: "B", xbox: "B", keyboard: "Esc" } },
      { name: "MenuPause", kind: "button",
        title: { en: "Pause / resume", "pt-BR": "Pausar / retomar" },
        bindings: [{ source: "switch", input: "button_start" }],
        glyph: { deck: "☰", xbox: "Menu", keyboard: "Esc" } },
    ],
  },
];

const ACTION_NAMES = new Set(
  ACTION_SETS.flatMap((s) => s.actions.map((a) => `${s.name}/${a.name}`)),
);

// Definição serializável p/ o renderer (glifos/títulos por ação).
function inputDefinitions() {
  return {
    sets: ACTION_SETS.map((s) => ({
      name: s.name,
      title: s.title,
      actions: s.actions.map(({ name, kind, title, glyph }) => ({ name, kind, title, glyph })),
    })),
  };
}

module.exports = { ACTION_SETS, ACTION_NAMES, inputDefinitions };
