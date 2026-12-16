// Privacidade e confiança — guardrails puros, SEM coleta.
// O jogo não tem conta própria, anúncios, analytics nem telemetria.
// Este módulo só declara o inventário de dados e as regras que uma
// telemetria futura teria de respeitar (opt-in desligado por padrão).
// Não há transporte, endpoint nem envio aqui de propósito: ligar
// coleta exige decisão do dono + política publicada + revisão legal.

const PRIVACY_POLICY_VERSION = 1; // rascunho pré-lançamento
const TELEMETRY_CONSENT_VERSION = 1;

// Inventário honesto: o que existe, onde fica e se sai da máquina.
// "steam" = processado pela plataforma quando o recurso é usado
// (conquista/estatística/Auto-Cloud), sob a política da Valve.
const DATA_INVENTORY = Object.freeze([
  Object.freeze({
    id: "saves", onde: "local+steam-cloud", saiDaMaquina: "so-via-steam",
    detalhe: "Slots de save em <userData>/saves (inclui nome do slot " +
      "escolhido pelo jogador); Auto-Cloud sincroniza na edição completa. " +
      "Backups/diário em save-local ficam fora da sincronização. Demo: só local.",
  }),
  Object.freeze({
    id: "conquistas-estatisticas", onde: "steam", saiDaMaquina: "so-via-steam",
    detalhe: "IDs de conquista desbloqueada e contadores de estatística " +
      "definidos em steam/achievements.cjs; nada além disso é enviado. " +
      "Demo: desligado no shell.",
  }),
  Object.freeze({
    id: "logs-diagnostico", onde: "local", saiDaMaquina: "nunca-automatico",
    detalhe: "Log rotativo mascarado em <userData>/logs (5 arquivos de " +
      "1 MB): versão/canal/plataforma, erros e crashes, sem caminho de " +
      "usuário, e-mail, IP, SteamID ou token. Só sai se o jogador " +
      "anexar o arquivo ao suporte por vontade própria.",
  }),
  Object.freeze({
    id: "configuracoes-janela", onde: "local", saiDaMaquina: "nunca",
    detalhe: "Modo de janela, resolução, posição e monitor em " +
      "<userData>/window-settings.json.",
  }),
  Object.freeze({
    id: "perfil-local-ui", onde: "local", saiDaMaquina: "nunca",
    detalhe: "Configurações da interface e progresso de leitura do " +
      "códice no armazenamento local do renderer (perfil Electron); " +
      "fora do Auto-Cloud, que sincroniza só a pasta de saves.",
  }),
  Object.freeze({
    id: "entrada-controle", onde: "local", saiDaMaquina: "nunca",
    detalhe: "Estado de teclado/gamepad/Steam Input lido em tempo real " +
      "para jogar; não é gravado nem enviado pelo jogo.",
  }),
  Object.freeze({
    id: "conta-steam", onde: "steam", saiDaMaquina: "so-via-steam",
    detalhe: "Conta, compra, overlay e amigos são da Steam (Valve). " +
      "O jogo não cria conta própria nem recebe senha/e-mail do jogador.",
  }),
]);

// Telemetria futura: DESLIGADA por padrão. Só um opt-in explícito,
// na versão vigente do consentimento, liga — ausência, corrupção ou
// versão antiga de escopo contam como desligado (re-perguntar).
function resolveTelemetryConsent(stored) {
  const off = { enabled: false, version: TELEMETRY_CONSENT_VERSION };
  if (!stored || typeof stored !== "object") return off;
  if (stored.optIn !== true) return off;
  if (stored.version !== TELEMETRY_CONSENT_VERSION) return off;
  return { enabled: true, version: TELEMETRY_CONSENT_VERSION };
}

// Allowlist de campos de um evento futuro: agregado e técnico, sem
// identificador. Qualquer campo fora da lista é descartado, não
// enviado — nome de slot, texto livre, IP, SteamID e fingerprint
// nunca entram, mesmo se um chamador tentar.
const TELEMETRY_ALLOWED_FIELDS = Object.freeze([
  "event", "buildVersion", "channel", "edition", "platform",
  "beat", "durationBucket", "errorCode", "fpsBucket",
]);

function sanitizeTelemetryEvent(event) {
  if (!event || typeof event !== "object") return null;
  if (typeof event.event !== "string" || !event.event) return null;
  const clean = {};
  for (const field of TELEMETRY_ALLOWED_FIELDS) {
    const value = event[field];
    if (typeof value === "string") clean[field] = value.slice(0, 64);
    else if (typeof value === "number" && Number.isFinite(value))
      clean[field] = value;
  }
  return clean.event ? clean : null;
}

module.exports = {
  PRIVACY_POLICY_VERSION, TELEMETRY_CONSENT_VERSION, DATA_INVENTORY,
  resolveTelemetryConsent, TELEMETRY_ALLOWED_FIELDS, sanitizeTelemetryEvent,
};
