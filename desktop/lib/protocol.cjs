// Resolução pura do protocolo arca:// — sem Electron, testável com node.
// Mapeia arca://game/<rota> para arquivo dentro de appDist; rotas sem
// extensão (/arca, /) caem no index.html, igual ao fallback SPA do Vite.
const path = require("node:path");

function resolveRequest(url, appDist) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url).pathname);
  } catch {
    return null; // URL malformada ou %-escape inválido
  }
  const clean = pathname.replace(/^\/+/, "").replace(/\\/g, "/");
  const isFile = /\.[a-z0-9]+$/i.test(clean);
  const rel = clean && isFile ? clean : "index.html";
  const root = path.resolve(appDist);
  const file = path.resolve(root, rel);
  // Dentro da raiz de verdade: rejeita ../ e o bypass de prefixo
  // (app-dist-evil começa com "app-dist" mas não está dentro dele).
  const inside = path.relative(root, file);
  if (inside.startsWith("..") || path.isAbsolute(inside)) return null;
  return file;
}

module.exports = { resolveRequest };
