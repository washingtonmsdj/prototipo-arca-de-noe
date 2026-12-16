// Ponte de save em arquivo — node puro, testável sem Electron.
// Um arquivo JSON por slot em <userData>/saves/<slot>.json, com
// backup <slot>.json.bak da versão anterior. É essa pasta que o
// Steam Auto-Cloud sincroniza (sem código de cloud): por isso nada
// de localStorage e nada de arquivo temporário sobrando no sucesso.
const fs = require("node:fs");
const path = require("node:path");

const SLOT_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
const MAX_SAVE_BYTES = 16 * 1024 * 1024; // save de jogo, não dump

function assertSlot(slot) {
  if (typeof slot !== "string" || !SLOT_RE.test(slot))
    throw new Error(`slot de save inválido: ${JSON.stringify(slot)}`);
  return slot;
}

// Escrita atômica: grava em temporário no mesmo diretório, fsync e
// rename por cima. Queda de energia no meio nunca deixa JSON cortado
// no arquivo final (o .bak cobre a versão anterior). Falha no meio
// (disco cheio no write/fsync, destino virado diretório pelo sync
// no rename) não deixa o .tmp para trás: a pasta é sincronizada
// pelo Auto-Cloud e cada autosave falho somava um lixo novo nela
// (provado 2026-12-16). writeSync pode escrever parcial — repete
// até o conteúdo inteiro estar no temporário.
function atomicWriteFile(file, content) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  let fd = null;
  try {
    fd = fs.openSync(tmp, "w");
    const buf = Buffer.isBuffer(content) ? content : Buffer.from(content);
    for (let written = 0; written < buf.length;)
      written += fs.writeSync(fd, buf, written, buf.length - written);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, file);
  } catch (error) {
    if (fd !== null) try { fs.closeSync(fd); } catch { /* segue */ }
    try { fs.rmSync(tmp, { force: true }); } catch { /* segue */ }
    throw error;
  }
}

function isValidJson(text) {
  try { JSON.parse(text); return true; } catch { return false; }
}

// Leitura com o mesmo teto da escrita: arquivo acima do teto (sync
// corrompido/adulterado na pasta do Auto-Cloud) nunca é carregado
// inteiro p/ memória nem parseado — conta como ilegível e quem lê
// cai p/ o .bak/candidatos. Antes o teto valia só no write e um
// principal gigante válido era aceito como save (2026-12-16).
function readBoundedText(file, maxBytes = MAX_SAVE_BYTES) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    const text = fs.readFileSync(file, "utf8");
    return Buffer.byteLength(text, "utf8") > maxBytes ? null : text;
  } catch { return null; }
}

function createSaveStore(dir) {
  const ensureDir = () => fs.mkdirSync(dir, { recursive: true });
  const fileFor = (slot) => path.join(dir, `${assertSlot(slot)}.json`);
  const backupFor = (slot) => `${fileFor(slot)}.bak`;

  function list() {
    ensureDir();
    const slots = [];
    for (const name of fs.readdirSync(dir)) {
      const match = /^([a-z0-9][a-z0-9_-]{0,31})\.json$/i.exec(name);
      if (!match) continue; // ignora .bak, .tmp e lixo de sincronização
      // A pasta é sincronizada por fora (Auto-Cloud): symlink
      // pendurado, diretório com nome de slot ou arquivo que some
      // entre o readdir e o stat não é save — statSync sem
      // proteção lançava ENOENT e a listagem perdia TODOS os
      // slots por causa de um lixo (2026-12-16).
      let stat;
      try { stat = fs.statSync(path.join(dir, name)); } catch { continue; }
      if (!stat.isFile()) continue;
      let hasBackup = false;
      try {
        hasBackup = fs.statSync(path.join(dir, `${name}.bak`)).isFile();
      } catch { /* sem .bak (ou sumiu no sync) */ }
      slots.push({
        slot: match[1],
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
        hasBackup,
      });
    }
    return slots.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  }

  // Retorna o JSON como string (compatível com a ponte antiga) ou
  // null se não há save. Arquivo principal corrompido cai para o
  // .bak; os dois corrompidos = null, nunca exceção p/ o renderer.
  function read(slot) {
    ensureDir();
    for (const file of [fileFor(slot), backupFor(slot)]) {
      const text = readBoundedText(file);
      if (text !== null && isValidJson(text)) return text;
    }
    return null;
  }

  // Aceita objeto ou string JSON. Recusa o que não é JSON válido ou
  // passa do teto, sem tocar no save existente.
  function write(slot, data) {
    ensureDir();
    const text = typeof data === "string" ? data : JSON.stringify(data);
    if (typeof text !== "string")
      throw new Error("save não é JSON válido");
    // Teto antes do parse: não parsear dump gigante p/ recusar depois.
    if (Buffer.byteLength(text, "utf8") > MAX_SAVE_BYTES)
      throw new Error(`save acima de ${MAX_SAVE_BYTES} bytes`);
    if (!isValidJson(text))
      throw new Error("save não é JSON válido");
    const file = fileFor(slot);
    // Backup só de versão boa: não sobrescreve .bak válido com lixo.
    const current = readBoundedText(file);
    if (current !== null && isValidJson(current))
      atomicWriteFile(backupFor(slot), current);
    atomicWriteFile(file, text);
    return { slot, sizeBytes: Buffer.byteLength(text, "utf8") };
  }

  function remove(slot) {
    ensureDir();
    let removed = false;
    for (const file of [fileFor(slot), backupFor(slot)]) {
      try { fs.unlinkSync(file); removed = true; } catch { /* já não existe */ }
    }
    return removed;
  }

  return { dir, list, read, write, remove };
}

module.exports = { createSaveStore, assertSlot, atomicWriteFile, readBoundedText, MAX_SAVE_BYTES };
