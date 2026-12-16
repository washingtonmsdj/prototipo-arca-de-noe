// Gera o ícone do executável a partir de asset do próprio repo, sem
// baixar nada e sem dependência: Node puro (zlib) decodifica o PNG,
// recorta a proa/rampa da arca, redimensiona e monta o .ico (entradas
// PNG, formato aceito pelo Windows Vista+ e pelo electron-builder).
// Uso: node scripts/make-icon.cjs
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { parseNoArgs } = require("../lib/build-cli.cjs");

const SRC = path.resolve(__dirname, "../../concepts/arca/arca-concept-v1.png");
const OUT = path.resolve(__dirname, "../build");
// Recorte quadrado na proa + rampa + porta (arte 1536x1024).
const CROP = { x: 10, y: 85, size: 430 };
const ICO_SIZES = [256, 128, 64, 48, 32, 24, 16];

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

function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("não é PNG");
  let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
      if (data[12] !== 0) throw new Error("PNG entrelaçado não suportado");
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    off += 12 + len;
  }
  if (bitDepth !== 8 || ![2, 6].includes(colorType))
    throw new Error(`PNG não suportado: bitDepth=${bitDepth} colorType=${colorType} (esperado 8, RGB/RGBA)`);
  const channels = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const px = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = px.subarray(y * stride, (y + 1) * stride);
    const prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[x - channels] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= channels ? prev[x - channels] : 0;
      let v = row[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) throw new Error(`filtro PNG ${filter}`);
      out[x] = v & 0xff;
    }
  }
  // Normaliza p/ RGBA.
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba.set(px.subarray(i * channels, i * channels + 3), i * 4);
    rgba[i * 4 + 3] = channels === 4 ? px[i * 4 + 3] : 255;
  }
  return { width, height, rgba };
}

function cropResize(img, crop, size) {
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Bilinear sobre o recorte.
    const sx = crop.x + ((x + 0.5) / size) * crop.size - 0.5;
    const sy = crop.y + ((y + 0.5) / size) * crop.size - 0.5;
    const x0 = Math.max(0, Math.min(img.width - 1, Math.floor(sx)));
    const y0 = Math.max(0, Math.min(img.height - 1, Math.floor(sy)));
    const x1 = Math.min(img.width - 1, x0 + 1), y1 = Math.min(img.height - 1, y0 + 1);
    const fx = Math.max(0, Math.min(1, sx - x0)), fy = Math.max(0, Math.min(1, sy - y0));
    for (let ch = 0; ch < 4; ch++) {
      const p = (xx, yy) => img.rgba[(yy * img.width + xx) * 4 + ch];
      const v = p(x0, y0) * (1 - fx) * (1 - fy) + p(x1, y0) * fx * (1 - fy)
        + p(x0, y1) * (1 - fx) * fy + p(x1, y1) * fx * fy;
      out[(y * size + x) * 4 + ch] = Math.round(v);
    }
  }
  return out;
}

function encodePng(rgba, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++)
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(entries) { // entries: [{size, png}]
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + entries.length * 16;
  const dirs = [], blobs = [];
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size; // 0 = 256 no formato ICO
    dir[1] = dir[0];
    dir.writeUInt16LE(1, 4); dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8); dir.writeUInt32LE(offset, 12);
    dirs.push(dir); blobs.push(png); offset += png.length;
  }
  return Buffer.concat([header, ...dirs, ...blobs]);
}

function main() {
  try {
    parseNoArgs("make-icon.cjs", process.argv.slice(2));
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`);
    process.exit(2);
  }
  const img = decodePng(fs.readFileSync(SRC));
  fs.mkdirSync(path.join(OUT, "icons"), { recursive: true });
  const entries = ICO_SIZES.map((size) => {
    const png = encodePng(cropResize(img, CROP, size), size);
    fs.writeFileSync(path.join(OUT, "icons", `${size}x${size}.png`), png);
    return { size, png };
  });
  fs.writeFileSync(path.join(OUT, "icon.ico"), encodeIco(entries));
  fs.writeFileSync(path.join(OUT, "icon.png"), encodePng(cropResize(img, CROP, 512), 512));
  console.log(`ícone gerado de ${path.relative(process.cwd(), SRC)} (${img.width}x${img.height}, recorte ${CROP.size}px em ${CROP.x},${CROP.y})`);
  console.log(`build/icon.ico (${ICO_SIZES.join("/")}), build/icon.png (512), build/icons/*.png`);
}

if (require.main === module) main();
module.exports = { decodePng, encodePng, encodeIco, cropResize, ICO_SIZES };
