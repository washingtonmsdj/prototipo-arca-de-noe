// VDF (Valve KeyValues) mínimo: serializa e lê o formato dos arquivos
// do Steam Input. Chaves duplicadas são preservadas como array —
// "group", "preset" e "binding" repetem de propósito no layout.
// Representação: pares ordenados [chave, valor | pares[]].

function escapeString(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function serializeVdf(pairs, depth = 0) {
  const pad = "\t".repeat(depth);
  const lines = [];
  for (const [key, value] of pairs) {
    if (Array.isArray(value)) {
      lines.push(`${pad}"${escapeString(key)}"`, `${pad}{`,
        serializeVdf(value, depth + 1), `${pad}}`);
    } else {
      lines.push(`${pad}"${escapeString(key)}"\t\t"${escapeString(value)}"`);
    }
  }
  return lines.join("\n");
}

// Parser: devolve objeto; chave repetida vira array de valores.
function parseVdf(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === "{" || c === "}") {
      tokens.push(c); i++;
    } else if (c === '"') {
      let s = ""; i++;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === "\\" && i + 1 < text.length) { s += text[i + 1]; i += 2; }
        else { s += text[i]; i++; }
      }
      i++; tokens.push({ str: s });
    } else if (/\s/.test(c)) {
      i++;
    } else {
      let s = "";
      while (i < text.length && !/[\s{}]/.test(text[i])) { s += text[i]; i++; }
      tokens.push({ str: s });
    }
  }
  let pos = 0;
  function parseBlock() {
    const obj = {};
    while (pos < tokens.length && tokens[pos] !== "}") {
      const key = tokens[pos++];
      if (!key || typeof key !== "object") throw new Error(`VDF: chave esperada na posição ${pos}`);
      let value;
      if (tokens[pos] === "{") {
        pos++; value = parseBlock();
        if (tokens[pos] !== "}") throw new Error("VDF: } esperado");
        pos++;
      } else {
        const v = tokens[pos++];
        if (!v || typeof v !== "object") throw new Error(`VDF: valor esperado p/ "${key.str}"`);
        value = v.str;
      }
      // Só chave própria é duplicata: "constructor" in {} herda
      // do protótipo e ocorrência única virava array com a
      // função Object; "__proto__" com bloco trocava o protótipo
      // e a chave sumia do objeto (provado 2026-12-16).
      if (Object.hasOwn(obj, key.str)) {
        obj[key.str] = Array.isArray(obj[key.str]) ? [...obj[key.str], value] : [obj[key.str], value];
      } else if (key.str === "__proto__") {
        Object.defineProperty(obj, key.str,
          { value, enumerable: true, writable: true, configurable: true });
      } else {
        obj[key.str] = value;
      }
    }
    return obj;
  }
  const root = parseBlock();
  if (pos !== tokens.length) throw new Error("VDF: conteúdo após o fim do bloco");
  return root;
}

module.exports = { serializeVdf, parseVdf };
