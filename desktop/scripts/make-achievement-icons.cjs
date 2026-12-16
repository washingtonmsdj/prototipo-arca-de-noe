// Ícones das conquistas: conjunto PROVISÓRIO FINAL declarado
// (rodada 17; base da rodada 8): 64×64 PNG, versão desbloqueada
// (cor) e bloqueada (cinza), gerados em Node puro a partir de
// steam/achievements.cjs — sem baixar nada, sem dependência.
// Servem p/ criar no portal e testar com App ID de prova; a arte
// definitiva substitui os PNGs em desktop/steam-icons/ mantendo
// IDs/nomes. manifest.json (hash/tamanho/motivo por ícone) é
// gerado junto e conferido no --check.
// Uso: node scripts/make-achievement-icons.cjs [--check]
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { parseCheckArgs } = require("../lib/build-cli.cjs");
const crypto = require("node:crypto");
const { ACHIEVEMENTS, ICON_STATUS } = require("../steam/achievements.cjs");

const OUT = path.resolve(__dirname, "../steam-icons");
const SIZE = 64;

// --- PNG (RGBA, filtro 0) -------------------------------------------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(px, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 bits, RGBA
  const stride = size * 4;
  const raw = Buffer.alloc(size * (stride + 1));
  for (let y = 0; y < size; y++)
    px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- desenho mínimo --------------------------------------------------
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}

function canvas(hue) {
  const px = Buffer.alloc(SIZE * SIZE * 4);
  const top = hsl(hue, 0.45, 0.16), bottom = hsl(hue, 0.55, 0.30);
  for (let y = 0; y < SIZE; y++) {
    const t = y / (SIZE - 1);
    const c = top.map((v, i) => v + (bottom[i] - v) * t);
    for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4;
      px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
    }
  }
  const set = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const o = (y * SIZE + x) * 4;
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  };
  const rect = (x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const ellipse = (cx, cy, rx, ry, c) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, c);
  };
  const circle = (cx, cy, r, c) => ellipse(cx, cy, r, r, c);
  const line = (x0, y0, x1, y1, w, c) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let i = 0; i <= steps; i++)
      circle(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, w / 2, c);
  };
  const poly = (pts, c) => {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y))
          xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) set(x, y, c);
    }
  };
  const tri = (a, b, d, c) => poly([a, b, d], c);
  return { px, set, rect, ellipse, circle, line, poly, tri };
}

const CREAM = [242, 227, 194];
const DARK = [38, 28, 18];
const DIGITS = { // fonte 3x5 p/ o "40"
  4: ["101", "101", "111", "001", "001"],
  0: ["111", "101", "101", "101", "111"],
};
function drawText(cv, text, x, y, scale, c) {
  let cx = x;
  for (const ch of text) {
    const g = DIGITS[ch];
    if (g) g.forEach((row, j) => [...row].forEach((bit, i) => {
      if (bit === "1") cv.rect(cx + i * scale, y + j * scale, scale, scale, c);
    }));
    cx += 4 * scale;
  }
}

function drawMotif(cv, motif, hue) {
  const accent = hsl(hue, 0.75, 0.68);
  const mid = hsl(hue, 0.6, 0.5);
  const hull = (y = 44) => cv.poly([[10, y], [54, y], [47, y + 11], [17, y + 11]], CREAM);
  const animal = (x, y, s, flip = 1) => {
    cv.ellipse(x, y, 9 * s, 5.5 * s, CREAM);
    cv.circle(x + flip * 10 * s, y - 4 * s, 3.4 * s, CREAM);
    cv.line(x - flip * 9 * s, y - 3 * s, x - flip * 13 * s, y + 2 * s, 2, CREAM);
    for (const dx of [-6, 5]) cv.rect(x + dx * s - 1, y + 4 * s, 2.4, 7 * s, CREAM);
  };
  switch (motif) {
    case "village":
      for (const [x, h] of [[8, 16], [26, 22], [44, 14]]) {
        cv.rect(x, 52 - h, 13, h, CREAM);
        cv.tri([x - 2, 52 - h], [x + 15, 52 - h], [x + 6.5, 40 - h], accent);
      } break;
    case "measure":
      cv.rect(8, 26, 48, 12, CREAM);
      for (let i = 0; i <= 8; i++) cv.rect(10 + i * 5.5, 26, 2, i % 2 ? 5 : 8, DARK);
      cv.line(8, 48, 56, 48, 3, accent); break;
    case "plank":
      cv.poly([[12, 44], [44, 14], [54, 22], [22, 52]], CREAM);
      cv.line(20, 42, 46, 20, 2, mid); cv.line(26, 46, 50, 26, 2, mid); break;
    case "hull":
      hull(30);
      for (let i = 0; i < 5; i++) cv.line(17 + i * 7.5, 30, 20 + i * 6, 41, 2, mid);
      cv.rect(10, 26, 44, 4, accent); break;
    case "deck1": case "deck2": case "deck3": {
      const n = Number(motif.slice(-1));
      cv.rect(14, 14, 36, 34, CREAM);
      for (let i = 0; i < 3; i++)
        cv.rect(17, 40 - i * 11, 30, 7, i < n ? accent : mid);
      hull(50); break; }
    case "light":
      cv.poly([[10, 26], [54, 26], [48, 18], [16, 18]], CREAM);
      for (let i = 0; i < 5; i++) cv.line(16 + i * 8, 30, 13 + i * 9, 50, 3, accent);
      break;
    case "roof":
      cv.tri([8, 30], [56, 30], [32, 12], CREAM);
      cv.rect(16, 30, 32, 22, mid); cv.rect(28, 38, 8, 14, DARK); break;
    case "seal":
      hull(38);
      cv.ellipse(32, 24, 7, 10, accent); cv.tri([25, 20], [39, 20], [32, 6], accent);
      cv.circle(29, 26, 2.4, CREAM); break;
    case "door": case "door-shut":
      cv.rect(20, 10, 24, 42, CREAM);
      cv.rect(24, 14, 16, 38, motif === "door" ? accent : mid);
      if (motif === "door") cv.poly([[44, 52], [58, 58], [58, 62], [44, 56]], CREAM);
      else { cv.rect(18, 28, 28, 5, DARK); cv.circle(36, 34, 2.2, DARK); }
      break;
    case "ark":
      cv.rect(16, 22, 32, 16, CREAM);
      cv.poly([[13, 22], [51, 22], [45, 14], [19, 14]], accent);
      hull(38);
      cv.line(8, 56, 56, 56, 3, accent); break;
    case "jar":
      cv.ellipse(32, 38, 13, 15, CREAM);
      cv.rect(27, 12, 10, 12, CREAM); cv.rect(24, 9, 16, 5, accent);
      cv.line(21, 36, 43, 36, 3, mid); break;
    case "pair": animal(20, 34, 0.85, 1); animal(45, 34, 0.85, -1); break;
    case "elephant":
      cv.ellipse(30, 34, 16, 11, CREAM); cv.circle(46, 28, 8, CREAM);
      cv.ellipse(42, 28, 5, 7, mid);
      cv.line(52, 32, 54, 46, 5, CREAM);
      for (const x of [20, 36]) cv.rect(x, 42, 5, 12, CREAM);
      break;
    case "bird":
      cv.ellipse(30, 36, 14, 9, CREAM); cv.circle(45, 27, 6, CREAM);
      cv.tri([50, 25], [59, 28], [50, 31], accent);
      cv.ellipse(28, 34, 9, 5, mid);
      cv.poly([[17, 32], [6, 24], [8, 38], [18, 40]], accent);
      cv.line(30, 45, 30, 54, 2, CREAM); cv.line(36, 45, 36, 54, 2, CREAM);
      break;
    case "mouse":
      cv.ellipse(30, 40, 15, 9, CREAM); cv.circle(45, 36, 7, CREAM);
      cv.circle(41, 29, 4.5, CREAM); cv.circle(41, 29, 2.2, accent);
      cv.line(16, 42, 5, 34, 2.5, accent); cv.circle(49, 35, 1.8, DARK);
      break;
    case "groups":
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++)
        cv.rect(12 + i * 11, 12 + j * 11, 8, 8, (i + j) % 2 ? accent : CREAM);
      break;
    case "lives":
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++)
        cv.circle(14 + i * 9, 14 + j * 9, 3, (i * 5 + j) % 3 ? CREAM : accent);
      break;
    case "family":
      for (let i = 0; i < 8; i++) {
        const x = 12 + (i % 4) * 13, y = i < 4 ? 22 : 44;
        cv.circle(x, y - 7, 4, CREAM); cv.rect(x - 3.5, y - 2, 7, 11, i % 2 ? accent : CREAM);
      } break;
    case "rain": case "rain40":
      cv.ellipse(26, 20, 14, 9, CREAM); cv.ellipse(40, 17, 12, 10, CREAM);
      cv.rect(13, 18, 40, 9, CREAM);
      for (let i = 0; i < 5; i++) cv.line(16 + i * 8, 34, 12 + i * 8, 46, 3, accent);
      if (motif === "rain40") drawText(cv, "40", 20, 48, 2.6, CREAM);
      break;
    case "mountain":
      cv.tri([6, 56], [58, 56], [32, 12], CREAM);
      cv.tri([24, 26], [40, 26], [32, 12], accent);
      cv.rect(27, 30, 10, 5, DARK); break;
    case "peaks":
      cv.tri([2, 56], [30, 56], [16, 24], mid);
      cv.tri([18, 56], [48, 56], [33, 14], CREAM);
      cv.tri([38, 56], [62, 56], [50, 28], accent);
      cv.tri([27, 26], [39, 26], [33, 14], accent); break;
    case "olive":
      cv.line(14, 54, 46, 16, 3.5, CREAM);
      for (let i = 0; i < 5; i++) {
        const x = 20 + i * 6, y = 46 - i * 7;
        cv.ellipse(x - 5, y - 3, 6, 2.6, accent);
        cv.ellipse(x + 5, y + 1, 6, 2.6, mid);
      }
      cv.circle(48, 30, 4, accent); cv.circle(40, 40, 4, CREAM); break;
    case "sun":
      cv.circle(32, 32, 11, accent);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        cv.line(32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15,
          32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23, 3.5, CREAM);
      } break;
    case "release":
      cv.rect(10, 14, 18, 38, CREAM); cv.rect(14, 18, 11, 34, DARK);
      animal(42, 42, 0.7, 1);
      cv.line(38, 16, 44, 11, 2.5, accent); cv.line(44, 11, 50, 16, 2.5, accent);
      cv.line(48, 24, 53, 20, 2.5, CREAM); cv.line(53, 20, 58, 24, 2.5, CREAM);
      break;
    case "altar":
      cv.rect(14, 46, 36, 8, CREAM); cv.rect(19, 37, 26, 8, mid);
      cv.rect(24, 28, 16, 8, CREAM);
      cv.ellipse(32, 18, 5, 8, accent); cv.tri([27, 16], [37, 16], [32, 4], accent);
      cv.ellipse(32, 20, 2.4, 4, CREAM); break;
    case "book": case "book-full":
      cv.poly([[32, 16], [14, 11], [14, 50], [32, 55]], CREAM);
      cv.poly([[32, 16], [50, 11], [50, 50], [32, 55]], mid);
      cv.line(32, 16, 32, 55, 2.5, DARK);
      for (let i = 0; i < 3; i++) {
        cv.line(18, 20 + i * 8, 28, 23 + i * 8, 2, DARK);
        cv.line(36, 23 + i * 8, 46, 20 + i * 8, 2, CREAM);
      }
      if (motif === "book-full") {
        cv.line(24, 34, 30, 41, 4, accent); cv.line(30, 41, 42, 26, 4, accent);
      } break;
    case "shelves":
      for (const y of [24, 42, 58]) cv.rect(8, y, 48, 3.5, CREAM);
      for (let i = 0; i < 6; i++) cv.rect(11 + i * 7.5, 10, 5.5, 14, i % 2 ? accent : mid);
      for (let i = 0; i < 5; i++) cv.rect(13 + i * 9, 29, 6, 13, i % 2 ? mid : accent);
      break;
    default:
      cv.circle(32, 32, 14, CREAM); cv.circle(32, 32, 7, accent);
  }
}

function renderIcon(achievement, locked) {
  const cv = canvas(achievement.icon.hue);
  drawMotif(cv, achievement.icon.motif, achievement.icon.hue);
  // Moldura do conjunto provisório final: borda interna clara +
  // filete escuro externo, p/ ler como ícone e não como recorte.
  const frame = hsl(achievement.icon.hue, 0.55, 0.78);
  cv.rect(0, 0, SIZE, 2, DARK); cv.rect(0, SIZE - 2, SIZE, 2, DARK);
  cv.rect(0, 0, 2, SIZE, DARK); cv.rect(SIZE - 2, 0, 2, SIZE, DARK);
  cv.rect(2, 2, SIZE - 4, 1, frame); cv.rect(2, SIZE - 3, SIZE - 4, 1, frame);
  cv.rect(2, 2, 1, SIZE - 4, frame); cv.rect(SIZE - 3, 2, 1, SIZE - 4, frame);
  if (locked) { // bloqueada: cinza escuro, mesmo desenho
    for (let i = 0; i < cv.px.length; i += 4) {
      const g = (0.299 * cv.px[i] + 0.587 * cv.px[i + 1] + 0.114 * cv.px[i + 2]) * 0.55;
      cv.px[i] = cv.px[i + 1] = cv.px[i + 2] = g;
    }
  }
  return encodePng(cv.px, SIZE);
}

// Mapa nome-do-arquivo -> Buffer (testes comparam com o disco).
function outputs() {
  const map = new Map();
  for (const a of ACHIEVEMENTS) {
    map.set(`${a.id}.png`, renderIcon(a, false));
    map.set(`${a.id}_gray.png`, renderIcon(a, true));
  }
  return map;
}

// Manifesto declarado do conjunto: status, especificação e
// hash/tamanho de cada arquivo (portal confere sem abrir imagem).
function manifest() {
  const files = outputs();
  const entry = (name) => {
    const buf = files.get(name);
    return {
      file: name, bytes: buf.length,
      sha256: crypto.createHash("sha256").update(buf).digest("hex"),
    };
  };
  return {
    ...ICON_STATUS,
    note: "Arte definitiva substitui os PNGs mantendo IDs e nomes de arquivo; nenhum App ID definido ainda.",
    achievements: ACHIEVEMENTS.map((a) => ({
      id: a.id, beat: a.beat, hidden: Boolean(a.hidden), wiring: a.wiring,
      motif: a.icon.motif, hue: a.icon.hue,
      unlocked: entry(`${a.id}.png`), locked: entry(`${a.id}_gray.png`),
    })),
  };
}

function main() {
  let check;
  try {
    ({ check } = parseCheckArgs(
      "make-achievement-icons.cjs", process.argv.slice(2)));
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`);
    process.exit(2);
  }
  const files = outputs();
  files.set("manifest.json",
    Buffer.from(JSON.stringify(manifest(), null, 2) + "\n"));
  let bad = 0;
  for (const [name, buf] of files) {
    const file = path.join(OUT, name);
    if (check) {
      const disk = fs.existsSync(file) ? fs.readFileSync(file) : null;
      if (!disk || !disk.equals(buf)) { console.error(`ícone desatualizado: ${name}`); bad++; }
    } else {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(file, buf);
    }
  }
  // Arquivo órfão em steam-icons/ também é deriva do conjunto.
  if (check && fs.existsSync(OUT))
    for (const name of fs.readdirSync(OUT))
      if (!files.has(name)) { console.error(`arquivo órfão: ${name}`); bad++; }
  if (bad) process.exit(1);
  console.log(check
    ? `ícones de conquista OK (${files.size - 1} PNGs 64x64 + manifest.json, ${ICON_STATUS.status})`
    : `ícones gerados: ${files.size - 1} PNGs + manifest.json em ${OUT}`);
}

if (require.main === module) main();
module.exports = { outputs, renderIcon, manifest, SIZE };
