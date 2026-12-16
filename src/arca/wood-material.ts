import {
  ColorRepresentation, DoubleSide, MeshStandardMaterial, Side,
} from "three"

/**
 * Madeira procedural em shader (frente 1, rodada 4).
 *
 * Os GLBs de runtime não trazem UV (só POSITION/NORMAL — conferido nos
 * três arquivos), então mapa de textura é impossível sem gerar UV no
 * Blender. Em vez disso o veio é calculado no fragment shader a partir
 * da posição em metros: zero bytes de asset, zero draw calls extras e
 * variação por tábua/peça/setor via hash da posição.
 *
 * Alinhamento com docs/OFICIOS.md: madeira resinosa de gofer sem nomear
 * espécie (T: gofer; I: conífera resinosa) — veio reto de tábua serrada/
 * desbastada com enxó, juntas escuras de betume por dentro e por fora
 * (Gn 6:14). A variante "betume" é massa aplicada: manchas irregulares,
 * brilho desigual (fresco × envelhecido), sem tábua nem veio.
 *
 * Espaço do veio:
 * - padrão (mundo): casco fundido, interior e guardas instanciadas são
 *   estáticos — o veio ancora no mundo e a tábua de 0,42 m atravessa
 *   peças vizinhas com continuidade;
 * - localSpace: folha da porta animada — o veio acompanha a peça ao
 *   girar na dobradiça, sem "nadar" sobre a madeira.
 */

export type WoodVariant = "madeira" | "betume"

export interface WoodMaterialOptions {
  name?: string
  color: ColorRepresentation
  roughness?: number
  metalness?: number
  side?: Side
  variant?: WoodVariant
  localSpace?: boolean
}

const VERTEX_DECLARATIONS = /* glsl */ `
varying vec3 vWoodPos;
varying vec3 vWoodNormal;
uniform float uWoodLocal;
`

const VERTEX_MAIN = /* glsl */ `
#include <begin_vertex>
{
  vec4 woodPos4 = vec4(transformed, 1.0);
  vec3 woodNor = objectNormal;
  #ifdef USE_INSTANCING
    woodPos4 = instanceMatrix * woodPos4;
    woodNor = mat3(instanceMatrix) * woodNor;
  #endif
  vWoodPos = uWoodLocal > 0.5 ? transformed : (modelMatrix * woodPos4).xyz;
  vWoodNormal = uWoodLocal > 0.5 ? objectNormal : mat3(modelMatrix) * woodNor;
}
`

const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec3 vWoodPos;
varying vec3 vWoodNormal;
uniform float uWoodBetume;
float gWoodRoughDelta = 0.0;
// Fade do detalhe pelo footprint do pixel (Agente 1): junta de
// 0,019 m e linhas de 0,066 m viram subpixel a ~15-30 m e o casco
// cintilava/moiré de longe e de esguelha (Deck, DPR adaptativo).
// gWoodFine apaga junta/veio fino/linhas, gWoodPlank o tom por
// tábua e o nó — sempre p/ a média do detalhe, nunca clareando.
float gWoodFine = 1.0;
float gWoodPlank = 1.0;

float woodHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float woodNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(woodHash(i), woodHash(i + vec2(1.0, 0.0)), u.x),
    mix(woodHash(i + vec2(0.0, 1.0)), woodHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float woodFbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    v += a * woodNoise(p);
    p = p * 2.13 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

// uv: u ao longo da tábua, v através dela (metros). seed separa as faces.
vec3 woodPlankTint(vec2 uv, float seed) {
  float plankWidth = 0.42;
  float plank = floor(uv.y / plankWidth);
  float across = fract(uv.y / plankWidth);
  float tone = woodHash(vec2(plank, seed));
  // Tom por tábua: cada peça serrada sai de um tronco/trecho diferente.
  // Longe, tábua subpixel funde no tom médio (0.5 = média do hash).
  vec3 tint = mix(
    vec3(1.0, 0.99, 0.97),
    vec3(0.86 + 0.28 * tone, 0.88 + 0.22 * tone, 0.90 + 0.14 * tone),
    gWoodPlank
  );
  // Veio reto alongado + linhas finas de crescimento.
  float grain = woodFbm(vec2(uv.x * 0.55, uv.y * 13.0) + seed * 31.7);
  tint *= mix(1.0, 0.90 + 0.20 * grain, gWoodFine);
  float lines = sin(uv.y * 95.0 + grain * 9.0 + tone * 6.2831);
  tint *= 1.0 - 0.045 * gWoodFine * smoothstep(0.55, 1.0, lines);
  // Variação longa de setor (sol, umidade, idade da peça).
  tint *= 0.94 + 0.12 * woodFbm(uv * vec2(0.07, 0.45) + seed * 7.3);
  // Nó ocasional, alongado no sentido do veio.
  vec2 knotCell = vec2(floor(uv.x / 3.7), plank);
  if (woodHash(knotCell + seed) > 0.84) {
    vec2 knotCenter = vec2(
      (knotCell.x + 0.25 + 0.5 * woodHash(knotCell + 3.1)) * 3.7,
      (plank + 0.3 + 0.4 * woodHash(knotCell + 5.7)) * plankWidth
    );
    vec2 d = (uv - knotCenter) * vec2(1.0, 3.2);
    float knot = smoothstep(0.16, 0.03, length(d));
    tint *= 1.0 - 0.38 * gWoodPlank * knot;
    tint *= 1.0 - 0.10 * gWoodPlank * smoothstep(0.30, 0.16, length(d));
  }
  // Junta escura entre tábuas: fibra socada + betume (OFICIOS §2.2/§4).
  // Longe vira o tom médio dela (~0,97), não some clareando o casco.
  float seam = smoothstep(0.0, 0.045, across) * smoothstep(1.0, 0.955, across);
  tint *= mix(0.97, mix(0.42, 1.0, seam), gWoodFine);
  return tint;
}

// Betume aplicado quente: mancha irregular, sem tábua; brilho desigual.
// O delta de rugosidade leva o mesmo peso triplanar da cor: as três
// projeções executam sempre, e sem peso somavam 3× (base 0,9 no piso).
vec3 woodBitumenTint(vec2 uv, float seed, float blend) {
  float blotch = woodFbm(uv * 1.35 + seed * 13.9);
  float streak = woodFbm(vec2(uv.x * 2.6, uv.y * 0.55) + seed * 4.7);
  vec3 tint = vec3(0.72 + 0.55 * blotch) * (0.88 + 0.24 * streak);
  gWoodRoughDelta += blend * mix(0.06, -0.30, smoothstep(0.45, 0.80, blotch));
  return tint;
}
`

const FRAGMENT_MAIN = /* glsl */ `
#include <color_fragment>
{
  // Metros por pixel na superfície: de esguelha o footprint cresce
  // e o fade entra antes — é onde o moiré mais aparece no casco.
  float footprint = length(fwidth(vWoodPos));
  gWoodFine = 1.0 - smoothstep(0.008, 0.035, footprint);
  gWoodPlank = 1.0 - smoothstep(0.08, 0.35, footprint);
  vec3 woodN = normalize(vWoodNormal);
  vec3 woodW = pow(abs(woodN), vec3(4.0));
  woodW /= max(woodW.x + woodW.y + woodW.z, 1e-4);
  // Tábuas correm ao longo do casco (x): nas faces laterais (±z) a
  // largura da tábua é a altura; no convés (±y), a largura é z; nas
  // extremidades (±x), o veio corre em z. Blend triplanar pelas normais.
  vec2 uvX = vec2(vWoodPos.z, vWoodPos.y);
  vec2 uvY = vec2(vWoodPos.x, vWoodPos.z);
  vec2 uvZ = vec2(vWoodPos.x, vWoodPos.y);
  vec3 tint;
  if (uWoodBetume > 0.5) {
    tint = woodW.x * woodBitumenTint(uvX, 1.0, woodW.x)
         + woodW.y * woodBitumenTint(uvY, 2.0, woodW.y)
         + woodW.z * woodBitumenTint(uvZ, 3.0, woodW.z);
  } else {
    tint = woodW.x * woodPlankTint(uvX, 1.0)
         + woodW.y * woodPlankTint(uvY, 2.0)
         + woodW.z * woodPlankTint(uvZ, 3.0);
    gWoodRoughDelta = (woodFbm(vWoodPos.xz * 0.8 + vWoodPos.y) - 0.5) * 0.12;
  }
  diffuseColor.rgb *= tint;
}
`

const FRAGMENT_ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + gWoodRoughDelta, 0.05, 1.0);
`

/** Injeta o veio procedural num MeshStandardMaterial existente. */
export function applyProceduralWood(
  material: MeshStandardMaterial,
  variant: WoodVariant = "madeira",
  localSpace = false,
): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWoodLocal = { value: localSpace ? 1 : 0 }
    shader.uniforms.uWoodBetume = { value: variant === "betume" ? 1 : 0 }
    shader.vertexShader = VERTEX_DECLARATIONS + shader.vertexShader.replace(
      "#include <begin_vertex>",
      VERTEX_MAIN,
    )
    shader.fragmentShader = FRAGMENT_DECLARATIONS + shader.fragmentShader
      .replace("#include <color_fragment>", FRAGMENT_MAIN)
      .replace("#include <roughnessmap_fragment>", FRAGMENT_ROUGHNESS)
  }
  // Sem cache key própria o three reutilizaria o programa chapado de
  // outro MeshStandardMaterial com os mesmos defines.
  material.customProgramCacheKey = () =>
    `arca-wood-${variant}-${localSpace ? "local" : "world"}`
  return material
}

/**
 * Traços do material do GLB que sobrevivem à troca p/ madeira
 * (Agente 1): o loader preserva alphaMode/emissive do glTF e o join
 * separa por eles, mas a conversão só herdava vertexColors/
 * flatShading — BLEND/MASK/emissivo do próximo asset viraria madeira
 * opaca sem brilho em silêncio. Cor/rugosidade/metal/lado seguem da
 * conversão (decisão visual da cena); o resto é do asset.
 */
export function inheritGlbMaterialTraits(
  material: MeshStandardMaterial,
  source: MeshStandardMaterial,
): MeshStandardMaterial {
  material.vertexColors = source.vertexColors
  material.flatShading = source.flatShading
  material.transparent = source.transparent
  material.opacity = source.opacity
  material.alphaTest = source.alphaTest
  material.depthWrite = source.depthWrite
  material.emissive.copy(source.emissive)
  material.emissiveIntensity = source.emissiveIntensity
  return material
}

export function createWoodMaterial(options: WoodMaterialOptions): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    name: options.name ?? "Madeira_Procedural_Runtime",
    color: options.color,
    roughness: options.roughness ?? 0.9,
    metalness: options.metalness ?? 0,
    side: options.side ?? DoubleSide,
  })
  return applyProceduralWood(material, options.variant ?? "madeira", options.localSpace ?? false)
}
