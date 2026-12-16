// QA config estrita (Agente 4, 2026-12-16): os scripts de navegador
// liam env com Number(...) direto — QA_FRAME_P95_MS=abc virava NaN e
// o orçamento strict nunca reprovava (comparação com NaN é sempre
// falsa); QA_FRAME_STRICT=sim caía no modo aviso com exit 0 e
// argumento desconhecido era ignorado. Mesma classe do falso verde
// já fechada no qa-gate/qa-budget: config inválida é erro de uso
// (quem chama sai 2), nunca gate verde sem medir o que foi pedido.

export function parseQaNumberEnv(env, name, fallback, { min, max }) {
  const raw = env[name]
  if (raw === undefined) return fallback
  const value = Number(raw)
  if (raw.trim() === "" || !Number.isFinite(value) || value < min || value > max)
    throw new Error(
      `${name}=${JSON.stringify(raw)} inválido — esperado número entre ${min} e ${max}`)
  return value
}

export function parseQaBoolEnv(env, name) {
  const raw = env[name]
  if (raw === undefined || raw === "0") return false
  if (raw === "1") return true
  throw new Error(`${name}=${JSON.stringify(raw)} inválido — esperado 0 ou 1`)
}

export function parseQaChoiceEnv(env, name, fallback, allowed) {
  const raw = env[name]
  if (raw === undefined) return fallback
  if (!allowed.includes(raw))
    throw new Error(
      `${name}=${JSON.stringify(raw)} inválido — esperado um de: ${allowed.join(", ")}`)
  return raw
}

// Caminho por env: vazio/branco não é "usa o padrão" — no smoke de
// produção, QA_SMOKE_PRODUCAO_DIST="" virava join("", "index.html"),
// o index da FONTE na raiz do repo, e o smoke servia a árvore errada
// achando que provava o dist. Explícito vazio é erro de uso.
export function parseQaPathEnv(env, name, fallback) {
  const raw = env[name]
  if (raw === undefined) return fallback
  if (raw.trim() === "")
    throw new Error(
      `${name}=${JSON.stringify(raw)} inválido — esperado caminho não-vazio ou ausente`)
  return raw
}

// Flags booleanas de script que escreve em disco: includes("--check")
// fazia --chek digitado errado REGENERAR os GLBs de runtime em
// public/ com exit 0 achando que só conferia (provado em cópia
// isolada, 2026-12-16, optimize-assets). Desconhecida ou repetida é
// erro de uso; quem chama sai 2 antes de ler/gravar asset.
export function parseQaFlagArgs(argv, allowed, script) {
  const flags = new Set()
  for (const arg of argv) {
    if (!allowed.includes(arg))
      throw new Error(
        `${script}: argumento desconhecido ${JSON.stringify(arg)} — esperado só: ${allowed.join(", ")}`)
    if (flags.has(arg))
      throw new Error(`${script}: argumento repetido ${JSON.stringify(arg)}`)
    flags.add(arg)
  }
  return flags
}

export function assertNoQaArgs(argv, script) {
  if (argv.length > 0)
    throw new Error(
      `${script} não aceita argumentos (config é por env QA_*): ${argv.join(" ")}`)
}

// Atalho dos scripts: parseia ou sai 2 com o motivo, antes de abrir
// navegador/servidor — erro de uso não pode custar um smoke inteiro
// nem fechar verde.
export function qaConfigOrExit(parse) {
  try {
    return parse()
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`)
    process.exit(2)
  }
}
