import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { AdditiveBlending, AmbientLight, BackSide, BufferGeometry, Color, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Points, Vector3 } from "three"
import {
  activeCloudPuffs,
  BIRD_FLIGHT_SECONDS,
  birdDepthWrite,
  birdPoseAt,
  activeDebris,
  activePuddles,
  activeRainDrops,
  CANTEIRO_BOUNDS,
  clamp01,
  createEnvironmentPaletteCache,
  effectiveWind,
  FLOOD_COUNTS,
  floodRiverWidth,
  floodSurfaceY,
  groundColorDrying,
  livingEnvironmentState,
  activeStars,
  mudFactor,
  nightSkyStateAt,
  paletteAfterRain,
  paletteAt,
  paletteWithRain,
  paletteWithSeason,
  seasonVisualState,
  scatterClouds,
  scatterDebris,
  scatterHills,
  scatterMud,
  scatterPuddles,
  scatterRain,
  scatterRocks,
  scatterStars,
  STAR_SPHERE_RADIUS,
  scatterVegetation,
  ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT,
  ENVIRONMENT_SHADOW_MAP_SIZE,
  environmentShadowNormalBias,
  sunPositionAfterRain,
  sunPositionAt,
  type BirdFlightState,
  type BirdKind,
  type DayPalette,
  type EnvironmentQuality,
  type NightSkyState,
  type ScatterInstance,
  type ValleySeason,
} from "./environment-config"
import { environmentFrameDelta } from "./environment-math"
import { setBufferAttributes, useDisposable } from "./environment-shared"
import { buildRainbowRingGeometry } from "./ring-geometry"

/**
 * Ambiente do canteiro: céu/hora do dia, névoa, luz, anel de mata distante,
 * colinas de horizonte e continuação do rio — pronto para plugar na
 * ArcaScene SUBSTITUINDO o <ArcaLighting /> (ver docs/AMBIENTE.md).
 *
 * Não duplica o que o GLB do terreno já tem (380 árvores, rochas e o rio
 * dentro de x±210/z±161): tudo aqui vive fora desses bounds e fora da
 * exclusão arca+rampa+pátio. Orçamento: 7 draw calls, ~43k tris na
 * qualidade alta (environmentBudget em environment-config.ts).
 *
 * Rodada 11 — rio vivo e vegetação ao vento: `livingIntensity`
 * (padrão 0 = identidade exata) liga correnteza, ondulação, reflexo
 * simples de céu/sol, espuma/faixa molhada nas margens e rajadas
 * viajando pelas copas/troncos, tudo nos shaders/meshes existentes
 * (+0 draw calls/tris). Estação, chuva e flood modulam a leitura.
 *
 * Rodada 9 — céu noturno e crepúsculos: estrelas instanciadas em
 * pontos (+1 draw call só à noite), Via Láctea discreta, lua com fase
 * e brilho de horizonte no amanhecer/entardecer, tudo derivado da
 * mesma `timeOfDay`. De dia (inclui o padrão das 10h) as
 * visibilidades são 0 e nada muda; `nightSkyIntensity={0}` desliga.
 *
 * Rodada 8 — estações do vale: `season`/`seasonIntensity` (primeiras
 * chuvas, inverno chuvoso, primavera, verão seco; docs/MUNDO.md §6)
 * tingem paleta, mata, colinas e rio sem draw call novo. Padrão
 * "neutra" = visual das rodadas 1–7 intacto. Quem decide a virada e o
 * efeito mecânico leve é o gameplay; aqui é só apresentação, sem
 * presságio do dilúvio.
 *
 * Rodada 4 — epílogo: `rainbowIntensity` (arco da aliança, Gn 9:8–17),
 * `clearingIntensity` (luz pós-chuva, sol baixo, névoa abrindo),
 * `dryingIntensity` (terra secando/verdejando, Gn 8:13–14) e
 * `birdState`/`birdKind` (corvo/pomba de Gn 8:6–12). Todos padrão
 * neutro: nada muda nem é desenhado sem a prop.
 *
 * Rodada 3 — águas: `floodLevel` 0–1 (padrão 0, neutro) sobe o rio,
 * transborda para o canteiro, traz detritos e, no recuo, lama. É a água
 * "de baixo" de Gn 7:11; a "de cima" é o rainIntensity. Cronologia e
 * flutuação da arca são do gameplay/integração, não daqui.
 *
 * Rodada 2 — clima: `rainIntensity` 0–1 (padrão 0, visual da rodada 1)
 * escurece a paleta de qualquer hora, fecha a névoa, junta nuvens
 * instanciadas, balança as copas por shader (0 draw calls) e liga chuva
 * instanciada (+2 draw calls, environmentWeatherBudget).
 *
 * Padrão de instancing igual ao de src/world/GeneratedEnvironment.tsx
 * (tronco+ copa em InstancedMesh), na escala do canteiro.
 */

const MOONLIGHT_COLOR = new Color("#cdd9ee")
// Alvos de lerp da paleta (Agente 1): constantes fora do useFrame —
// antes nasciam 4 Color novos por frame no caminho quente.
const WET_GROUND_COLOR = new Color("#3d3428")
const NEW_GREEN_COLOR = new Color("#c4e2a4")
const DRY_HILL_COLOR = new Color("#5d7a3e")
const DRY_MUD_COLOR = new Color("#8a7a52")

export interface ArcaEnvironmentProps {
  /** Hora do dia 0–24. Padrão 10h = iluminação atual da ArcaScene. */
  timeOfDay?: number
  /** Se > 0, o relógio anda sozinho (horas por segundo real). */
  animateHoursPerSecond?: number
  paused?: boolean
  quality?: EnvironmentQuality
  seed?: number
  /**
   * Chuva se aproximando, 0–1. Padrão 0 = visual da rodada 1, sem
   * nuvens/chuva desenhadas. Combina com timeOfDay (a paleta escurece
   * e a névoa fecha sobre qualquer hora).
   */
  rainIntensity?: number
  /** Vento 0–1 nas copas/nuvens/chuva. Sem prop, nasce da chuva. */
  windIntensity?: number
  /**
   * Águas subindo, 0–1. Padrão 0 = visual das rodadas 1–2, sem lâmina,
   * poças, detritos ou lama desenhados. Quem decide nível/cronologia é
   * o núcleo de gameplay; aqui é só a tradução visual (floodStage).
   */
  floodLevel?: number
  /**
   * Arco nas nuvens, 0–1 (Gn 9:8–17). Padrão 0 = nenhum arco desenhado.
   * É sinal dado no fechamento, não recompensa: quem liga é o gameplay.
   */
  rainbowIntensity?: number
  /**
   * Luz pós-chuva, 0–1: ar limpo, névoa abrindo, sol baixo e quente.
   * Padrão 0 = paleta da hora/chuva intacta.
   */
  clearingIntensity?: number
  /**
   * Terra secando/verdejando após o recuo, 0–1 (Gn 8:13–14): apaga
   * lama/poças e verdeja chão, copas e colinas. Padrão 0 = neutro.
   */
  dryingIntensity?: number
  /** Voo da ave (Gn 8:6–12). Padrão "ausente" = nada desenhado. */
  birdState?: BirdFlightState
  /** "pomba" (padrão) ou "corvo" — mesma trajetória, outra plumagem. */
  birdKind?: BirdKind
  /**
   * Estação do vale (docs/MUNDO.md §6). Padrão "neutra" = visual das
   * rodadas 1–7 intacto. Inverno enche e turva o rio, fecha a névoa e
   * baixa o sol; verão seca o capim, baixa o rio e sobe o sol;
   * primavera verdeja mata e colinas. Compõe com hora/chuva/águas —
   * com floodLevel alto, as águas mandam e a estação some do rio.
   */
  season?: ValleySeason
  /** Intensidade da estação 0–1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
  /**
   * Céu noturno 0–1: estrelas, Via Láctea, lua e brilho de
   * crepúsculo derivados da hora. Padrão 1 — mas de dia a
   * visibilidade é 0 e o visual é o das rodadas 1–8; 0 desliga
   * em qualquer hora. Chuva fecha o céu sobre ele.
   */
  nightSkyIntensity?: number
  /** Fase da lua 0–1: 0 nova, 0,5 cheia. Padrão 0,5. */
  moonPhase?: number
  /**
   * Rio vivo + vegetação ao vento, 0–1. Padrão 0 = shader e
   * orçamento das rodadas 1–10 intactos. Ligado, o rio ganha
   * correnteza/ondulação/reflexo simples/margem molhada e a mata
   * ganha rajadas viajando e tremor fino, modulados por estação,
   * chuva, flood e vento — sem mesh, draw call ou triângulo novo.
   */
  livingIntensity?: number
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  // Rodada 9: crepúsculo, Via Láctea e lua no mesmo domo (0 draw calls).
  // De dia todos os fatores são 0 e a cor é a das rodadas 1–8.
  uniform float uTwilight;
  uniform vec3 uHorizonGlow;
  uniform vec3 uOppositeGlow;
  uniform float uMilkyWay;
  uniform vec3 uMoonDir;
  uniform float uMoonVisibility;
  uniform float uMoonPhase;
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.08, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(max(h, 0.0), 0.62));
    float sun = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * (pow(sun, 350.0) * 1.4 + pow(sun, 8.0) * 0.16);

    // Brilho de horizonte do amanhecer/entardecer: quente no azimute
    // do sol, rosa-azulado fraco no lado oposto (cinturão de Vênus).
    vec2 flatDir = normalize(dir.xz + vec2(0.0001));
    vec2 flatSun = normalize(uSunDir.xz + vec2(0.0001));
    float azimuth = dot(flatDir, flatSun) * 0.5 + 0.5;
    float horizonBand = exp(-max(dir.y, 0.0) * 5.2);
    col += uHorizonGlow * horizonBand * pow(azimuth, 3.0) * uTwilight * 0.55;
    col += uOppositeGlow * horizonBand * pow(1.0 - azimuth, 3.0) * uTwilight * 0.26;

    // Via Láctea discreta: faixa inclinada com estrutura suave, sem
    // virar nebulosa de ficção. Some perto do horizonte e na chuva
    // (a visibilidade já vem abatida do estado puro).
    vec3 galacticNormal = normalize(vec3(0.45, 0.28, -0.85));
    float galacticDist = dot(dir, galacticNormal) * 3.1;
    float band = exp(-galacticDist * galacticDist);
    float structure = 0.55
      + 0.25 * sin(dir.x * 23.0 + dir.y * 31.0)
      + 0.2 * sin(dir.z * 41.0 - dir.x * 17.0);
    float aboveHorizon = smoothstep(-0.02, 0.2, dir.y);
    col += vec3(0.72, 0.78, 0.94) * band * structure * aboveHorizon * uMilkyWay * 0.16;

    // Lua: disco com terminador pela fase, mares suaves e halo.
    vec3 moonDir = normalize(uMoonDir);
    float moonCos = dot(dir, moonDir);
    vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir) + vec3(0.0001));
    vec3 moonUp = cross(moonDir, moonRight);
    vec2 moonLocal = vec2(dot(dir, moonRight), dot(dir, moonUp)) / 0.023;
    float moonR2 = dot(moonLocal, moonLocal);
    float disc = smoothstep(1.0, 0.92, moonR2);
    float curve = cos(uMoonPhase * 6.2831853)
      * sqrt(max(0.0, 1.0 - moonLocal.y * moonLocal.y));
    float lit = uMoonPhase < 0.5
      ? smoothstep(curve - 0.1, curve + 0.1, moonLocal.x)
      : smoothstep(curve + 0.1, curve - 0.1, moonLocal.x);
    float maria = 0.82
      + 0.1 * sin(moonLocal.x * 5.0 + moonLocal.y * 3.0)
      + 0.08 * sin(moonLocal.y * 7.0 - moonLocal.x * 2.0);
    vec3 moonSurface = vec3(0.92, 0.94, 0.98) * maria;
    // Lado escuro com luz da Terra bem fraca, nunca preto chapado.
    col = mix(col, moonSurface * mix(0.07, 1.0, lit), disc * uMoonVisibility);
    float halo = pow(max(moonCos, 0.0), 700.0) * 0.3
      + pow(max(moonCos, 0.0), 70.0) * 0.055;
    col += vec3(0.78, 0.84, 0.96) * halo * uMoonVisibility;

    gl_FragColor = vec4(col, 1.0);
  }
`

const STAR_VERTEX = /* glsl */ `
  attribute float aBrightness;
  attribute float aSize;
  attribute float aWarmth;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vWarmth;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.82 + 0.18 * sin(uTime * (1.4 + aPhase * 2.2) + aPhase * 39.0);
    // Estrela nasce junto ao horizonte sem furar o chão distante.
    float horizon = smoothstep(-0.02, 0.14, normalize(position).y);
    vAlpha = aBrightness * twinkle * horizon;
    vWarmth = aWarmth;
    gl_PointSize = aSize * uPixelRatio * 1.7;
  }
`

const STAR_FRAGMENT = /* glsl */ `
  uniform float uVisibility;
  varying float vAlpha;
  varying float vWarmth;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = smoothstep(1.0, 0.1, d);
    vec3 col = mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.9, 0.76), vWarmth);
    gl_FragColor = vec4(col, core * vAlpha * uVisibility);
  }
`

const RIVER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const RIVER_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFoam;
  uniform float uTime;
  uniform float uFlow;
  uniform float uFoamAmount;
  // Rodada 11: camada viva opt-in. Com uLiving = 0, o ramo inicial
  // reproduz o rio das rodadas 1–10 (mais a névoa da cena).
  uniform float uLiving;
  uniform float uCurrent;
  uniform float uRipple;
  uniform float uReflection;
  uniform float uSunGlint;
  uniform float uBankFoam;
  uniform float uWetMargin;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vFogDepth;
  // Névoa da cena (Agente 1): ShaderMaterial não recebe o chunk de
  // fog do three — sem misturar aqui, o rio ficava saturado contra
  // o chão enevoado e a ponta a 430 m recortava no horizonte.
  // Mesma fórmula do chunk: smoothstep(near, far, profundidade).
  vec3 sceneFog(vec3 c) {
    return mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFogDepth));
  }
  void main() {
    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    if (uLiving <= 0.0) {
      float flow = sin((vUv.y * 90.0) - uTime * (1.6 + uFlow * 7.0) + sin(vUv.x * 12.0) * 1.4);
      float foam = smoothstep(0.86, 1.0, flow) * (0.35 + uFoamAmount * 0.45);
      gl_FragColor = vec4(sceneFog(mix(uColor, uFoam, foam)), 0.88 * edge);
      return;
    }

    float current = max(uCurrent, uFlow * 0.72);
    float travel = uTime * (0.7 + current * 3.4);
    // Ondulação analítica em duas escalas: normal barata para o
    // reflexo, sem textura, render target nem geometria nova.
    float waveA = sin(vWorld.z * 0.72 - travel * 2.1 + sin(vWorld.x * 0.31) * 1.8);
    float waveB = sin(vWorld.z * 1.85 - travel * 3.7 + vWorld.x * 0.53);
    float waveC = cos(vWorld.x * 1.24 + vWorld.z * 0.38 - travel * 1.35);
    vec3 normal = normalize(vec3(
      (waveA * 0.055 + waveC * 0.035) * uRipple,
      1.0,
      (waveB * 0.045 - waveA * 0.028) * uRipple
    ));

    vec3 viewDir = normalize(cameraPosition - vWorld);
    vec3 reflectDir = reflect(-viewDir, normal);
    float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 3.0);
    vec3 skyReflection = mix(
      uSkyHorizon,
      uSkyTop,
      smoothstep(0.02, 0.72, reflectDir.y)
    );
    float sunAmount = max(dot(reflectDir, normalize(uSunDir)), 0.0);
    float glint = (pow(sunAmount, 110.0) * 1.25 + pow(sunAmount, 18.0) * 0.18)
      * uSunGlint;

    // Correnteza alongada no sentido do rio + fio fino de superfície.
    float streak = sin(
      vWorld.z * 1.55 - travel * 5.2 + sin(vWorld.x * 0.42) * 2.1
    );
    float fineStreak = sin(
      vWorld.z * 4.6 - travel * 8.0 + sin(vWorld.x * 1.1) * 1.2
    );
    float currentFoam = smoothstep(0.88, 1.0, streak)
      * (0.12 + uFoamAmount * 0.42 + current * 0.2)
      + smoothstep(0.94, 1.0, fineStreak) * current * 0.16;

    // Margem: água rasa clareia, faixa molhada escurece a borda e uma
    // linha de espuma acompanha a margem com leve respiro da corrente.
    float bankDistance = min(vUv.x, 1.0 - vUv.x);
    float shallow = 1.0 - smoothstep(0.0, 0.24, bankDistance);
    float wet = (1.0 - smoothstep(0.015, 0.17, bankDistance)) * uWetMargin;
    float foamLineCenter = 0.045 + sin(vWorld.z * 0.62 - travel * 1.7) * 0.008;
    float bankFoam = smoothstep(0.038, 0.0, abs(bankDistance - foamLineCenter))
      * uBankFoam;

    vec3 shallowColor = mix(uColor, uFoam, 0.16 + shallow * 0.2);
    vec3 col = mix(uColor, shallowColor, shallow * 0.62);
    col = mix(
      col,
      skyReflection,
      clamp((0.14 + fresnel * 0.66) * uReflection, 0.0, 0.82)
    );
    col += uSunColor * glint;
    col = mix(col, col * vec3(0.58, 0.62, 0.54), wet * 0.58);
    col = mix(col, uFoam, clamp(currentFoam + bankFoam * 0.72, 0.0, 0.86));

    float alpha = max(0.88 * edge, wet * 0.42);
    gl_FragColor = vec4(sceneFog(col), alpha);
  }
`

const RAIN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 origin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float speed = 26.0 + fract(origin.x * 0.37 + origin.z * 0.73) * 14.0;
    float y = mod(origin.y - uTime * speed, 55.0);
    vec3 center = vec3(origin.x + uWind * (55.0 - y) * 0.14, y, origin.z);
    // Billboard cilíndrico: o risco encara a câmera sem girar no eixo Y.
    vec3 toCamera = cameraPosition - center;
    toCamera.y = 0.0;
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(toCamera)));
    float len = 0.85 * length(instanceMatrix[0].xyz);
    vec3 world = center + right * position.x * 0.035
      + vec3(uWind * 0.22, 1.0, 0.0) * position.y * len;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`

const RAIN_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float edge = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    float tip = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
    gl_FragColor = vec4(vec3(0.78, 0.85, 0.92), uOpacity * edge * tip);
  }
`

const FLOOD_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vFogDepth;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    // Ondulação baixa que cresce com o nível; em 0 a lâmina nem desenha.
    world.y += sin(world.x * 0.11 + uTime * 1.3) * cos(world.z * 0.09 - uTime)
      * (0.02 + uLevel * 0.09);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const FLOOD_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFoam;
  uniform float uTime;
  uniform float uLevel;
  uniform float uOpacity;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vFogDepth;
  // Névoa da cena, mesma régua do rio (sceneFog).
  vec3 sceneFog(vec3 c) {
    return mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFogDepth));
  }
  void main() {
    // A arca é selada: a lâmina não entra no casco (retângulo do hull).
    if (abs(vWorld.x) < 68.5 && abs(vWorld.z) < 12.5) discard;
    float streak = sin(vWorld.z * 0.55 - uTime * (1.2 + uLevel * 6.0)
      + sin(vWorld.x * 0.21) * 2.2);
    float foam = smoothstep(0.9, 1.0, streak) * (0.12 + uLevel * 0.4);
    float radius = length(vWorld.xz / vec2(430.0, 360.0));
    float edge = smoothstep(1.0, 0.82, radius);
    gl_FragColor = vec4(sceneFog(mix(uColor, uFoam, foam)), uOpacity * edge);
  }
`

const DEBRIS_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSurfaceY;
  uniform float uCurrent;
  varying float vShade;
  varying float vFogDepth;
  void main() {
    vec4 origin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float speed = (2.0 + fract(origin.x * 0.41) * 3.0) * uCurrent;
    float z = mod(origin.z + uTime * speed + 210.0, 420.0) - 210.0;
    float bob = sin(uTime * 1.6 + origin.x * 0.7 + origin.z) * 0.07;
    float angle = atan(instanceMatrix[0][2], instanceMatrix[0][0])
      + sin(uTime * 0.35 + origin.z * 0.2) * 0.35;
    float scale = length(instanceMatrix[0].xyz);
    vec3 local = position * vec3(scale, 1.0, scale);
    float c = cos(angle);
    float s = sin(angle);
    vec3 rotated = vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
    vec3 world = vec3(origin.x, uSurfaceY + 0.04 + bob, z) + rotated;
    vShade = 0.75 + fract(origin.x * 0.13 + origin.z * 0.29) * 0.45;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vFogDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const DEBRIS_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying float vShade;
  varying float vFogDepth;
  // Névoa da cena, mesma régua do rio (sceneFog): tábua a 200 m
  // não lê mais escura que a água enevoada sob ela.
  vec3 sceneFog(vec3 c) {
    return mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFogDepth));
  }
  void main() {
    gl_FragColor = vec4(sceneFog(vec3(0.32, 0.24, 0.16) * vShade), uOpacity);
  }
`

const RAINBOW_VERTEX = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RAINBOW_FRAGMENT = /* glsl */ `
  uniform float uIntensity;
  varying vec2 vPos;
  vec3 spectrum(float t) {
    // Vermelho por fora, violeta por dentro (arco principal).
    vec3 c = vec3(1.0, 0.25, 0.15);
    c = mix(c, vec3(1.0, 0.55, 0.15), smoothstep(0.0, 0.22, t));
    c = mix(c, vec3(1.0, 0.85, 0.25), smoothstep(0.22, 0.42, t));
    c = mix(c, vec3(0.35, 0.8, 0.4), smoothstep(0.42, 0.6, t));
    c = mix(c, vec3(0.25, 0.55, 0.95), smoothstep(0.6, 0.8, t));
    c = mix(c, vec3(0.55, 0.35, 0.85), smoothstep(0.8, 1.0, t));
    return c;
  }
  void main() {
    float r = length(vPos) / 380.0;
    float mainBand = smoothstep(0.845, 0.885, r) * smoothstep(1.0, 0.965, r);
    float mainT = clamp((1.0 - r) / 0.14, 0.0, 1.0);
    // Arco secundário, mais fraco e com as cores invertidas.
    float secondBand = smoothstep(0.735, 0.765, r) * smoothstep(0.83, 0.8, r);
    float secondT = clamp((r - 0.74) / 0.09, 0.0, 1.0);
    float horizon = smoothstep(-6.0, 26.0, vPos.y);
    vec3 col = spectrum(mainT) * mainBand + spectrum(secondT) * secondBand * 0.4;
    float alpha = (mainBand * 0.5 + secondBand * 0.2) * horizon * uIntensity;
    gl_FragColor = vec4(col, alpha);
  }
`

type WindUniforms = {
  uTime: { value: number }
  uWind: { value: number }
  uLife: { value: number }
  uGust: { value: number }
  uFlutter: { value: number }
}

/**
 * Vento na vegetação sem draw call novo: injeta o balanço no vertex
 * shader do MeshStandardMaterial existente. Fase pela posição da
 * instância, amplitude cresce com a altura local (base fixa, topo
 * balança). Na rodada 11, `uGust/uFlutter` só entram com a camada
 * viva ligada: rajada viajando pelo anel + tremor fino da copa.
 * Troncos usam amplitude pequena multiplicada por `uLife`, portanto
 * com a camada desligada seguem exatamente estáticos como antes.
 */
function addWindSway(
  material: MeshStandardMaterial,
  uniforms: WindUniforms,
  options: {
    amplitudeScale?: number
    heightMin?: number
    heightMax?: number
    lifeOnly?: boolean
    cacheKey?: string
  } = {},
) {
  const amplitudeScale = options.amplitudeScale ?? 1
  const heightMin = options.heightMin ?? -0.74
  const heightMax = options.heightMax ?? 0.74
  const lifeFactor = options.lifeOnly ? " * uWindLife" : ""
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uTime
    shader.uniforms.uWindStrength = uniforms.uWind
    shader.uniforms.uWindLife = uniforms.uLife
    shader.uniforms.uWindGust = uniforms.uGust
    shader.uniforms.uWindFlutter = uniforms.uFlutter
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform float uWindLife;
        uniform float uWindGust;
        uniform float uWindFlutter;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float windPhase = instanceMatrix[3][0] * 0.35 + instanceMatrix[3][2] * 0.53;
          float windHeight = smoothstep(${heightMin.toFixed(2)}, ${heightMax.toFixed(2)}, position.y);
          float windSway = sin(uWindTime * 1.7 + windPhase)
            + 0.5 * sin(uWindTime * 3.1 + windPhase * 1.7);
          float gustWave = 0.5 + 0.5 * sin(
            uWindTime * 0.55
            - instanceMatrix[3][0] * 0.018
            - instanceMatrix[3][2] * 0.026
          );
          float gustFactor = mix(1.0, 0.58 + gustWave * 0.84, uWindGust);
          float flutter = sin(uWindTime * 5.3 + windPhase * 3.7)
            * 0.18 * uWindFlutter;
          float livingSway = windSway * gustFactor + flutter;
          transformed.x += livingSway * ${(0.028 * amplitudeScale).toFixed(5)}
            * uWindStrength * windHeight${lifeFactor};
          transformed.z += livingSway * ${(0.017 * amplitudeScale).toFixed(5)}
            * uWindStrength * windHeight${lifeFactor};
        #endif`,
      )
  }
  material.customProgramCacheKey = () =>
    options.cacheKey ?? "ambiente-copas-vento-vivo"
}

function InstancedScatter({
  items,
  name,
  children,
}: {
  items: ScatterInstance[]
  name: string
  children: React.ReactNode
}) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    if (!mesh.current) return
    const dummy = new Object3D()
    items.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z)
      dummy.rotation.set(0, item.rotation, 0)
      dummy.scale.setScalar(item.scale)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(index, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [items])
  if (!items.length) return null
  return (
    <instancedMesh
      ref={mesh}
      name={name}
      args={[undefined, undefined, items.length]}
      receiveShadow
      userData={{ noCollision: true }}
    >
      {children}
    </instancedMesh>
  )
}

/** Troncos e copas com as proporções do laboratório (GeneratedEnvironment). */
function DistantForest({
  items,
  windUniforms,
  crownMaterialRef,
}: {
  items: ScatterInstance[]
  windUniforms: WindUniforms
  crownMaterialRef?: React.RefObject<MeshStandardMaterial | null>
}) {
  const trunks = useRef<InstancedMesh>(null)
  const crowns = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const dummy = new Object3D()
    const color = new Color()
    items.forEach((tree, index) => {
      dummy.rotation.set(0, tree.rotation, 0)
      dummy.scale.setScalar(tree.scale)
      dummy.position.set(tree.x, tree.y + 0.48 * tree.scale, tree.z)
      dummy.updateMatrix()
      trunks.current?.setMatrixAt(index, dummy.matrix)
      dummy.position.set(tree.x, tree.y + 1.23 * tree.scale, tree.z)
      dummy.updateMatrix()
      crowns.current?.setMatrixAt(index, dummy.matrix)
      color.set(tree.dark ? "#26351f" : "#38533a")
      crowns.current?.setColorAt(index, color)
    })
    if (trunks.current) {
      trunks.current.instanceMatrix.needsUpdate = true
      trunks.current.computeBoundingSphere()
    }
    if (crowns.current) {
      crowns.current.instanceMatrix.needsUpdate = true
      if (crowns.current.instanceColor) crowns.current.instanceColor.needsUpdate = true
      crowns.current.computeBoundingSphere()
    }
  }, [items])
  if (!items.length) return null
  return (
    <>
      <instancedMesh
        ref={trunks}
        name="Ambiente_Troncos_Distantes"
        args={[undefined, undefined, items.length]}
        receiveShadow
        userData={{ noCollision: true }}
      >
        <cylinderGeometry args={[0.09, 0.14, 0.96, 7]} />
        <meshStandardMaterial
          color="#594733"
          roughness={1}
          ref={(material) => {
            if (material) {
              addWindSway(material, windUniforms, {
                amplitudeScale: 0.18,
                heightMin: -0.48,
                heightMax: 0.48,
                lifeOnly: true,
                cacheKey: "ambiente-troncos-vento-vivo",
              })
            }
          }}
        />
      </instancedMesh>
      <instancedMesh
        ref={crowns}
        name="Ambiente_Copas_Distantes"
        args={[undefined, undefined, items.length]}
        receiveShadow
        userData={{ noCollision: true }}
      >
        <coneGeometry args={[0.52, 1.48, 8]} />
        <meshStandardMaterial
          roughness={1}
          ref={(material) => {
            if (crownMaterialRef) crownMaterialRef.current = material
            if (material) addWindSway(material, windUniforms)
          }}
        />
      </instancedMesh>
    </>
  )
}

/**
 * Nuvens + chuva instanciadas (2 draw calls, só com chuva > 0).
 * Contagem ativa e opacidade são mutadas por refs em useFrame no pai;
 * aqui só monta as instâncias determinísticas.
 */
function WeatherLayer({
  quality,
  seed,
  cloudsRef,
  rainRef,
  cloudMaterialRef,
  rainUniforms,
}: {
  quality: EnvironmentQuality
  seed?: number
  cloudsRef: React.RefObject<InstancedMesh | null>
  rainRef: React.RefObject<InstancedMesh | null>
  cloudMaterialRef: React.RefObject<MeshStandardMaterial | null>
  rainUniforms: {
    uTime: { value: number }
    uWind: { value: number }
    uOpacity: { value: number }
  }
}) {
  const clouds = useMemo(() => scatterClouds(quality, seed), [quality, seed])
  const drops = useMemo(() => scatterRain(quality, seed), [quality, seed])

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const color = new Color()
    clouds.forEach((puff, index) => {
      dummy.position.set(puff.x, puff.y, puff.z)
      dummy.rotation.set(0, puff.rotation, 0)
      dummy.scale.set(puff.scale, puff.scale * 0.34, puff.scale * 0.72)
      dummy.updateMatrix()
      cloudsRef.current?.setMatrixAt(index, dummy.matrix)
      color.set(puff.dark ? "#59636e" : "#98a2ab")
      cloudsRef.current?.setColorAt(index, color)
    })
    if (cloudsRef.current) {
      cloudsRef.current.instanceMatrix.needsUpdate = true
      if (cloudsRef.current.instanceColor) cloudsRef.current.instanceColor.needsUpdate = true
      cloudsRef.current.computeBoundingSphere()
      cloudsRef.current.count = 0
      cloudsRef.current.visible = false
    }
    drops.forEach((drop, index) => {
      dummy.position.set(drop.x, drop.y, drop.z)
      dummy.rotation.set(0, drop.rotation, 0)
      dummy.scale.setScalar(drop.scale)
      dummy.updateMatrix()
      rainRef.current?.setMatrixAt(index, dummy.matrix)
    })
    if (rainRef.current) {
      rainRef.current.instanceMatrix.needsUpdate = true
      rainRef.current.computeBoundingSphere()
      rainRef.current.count = 0
      rainRef.current.visible = false
      rainRef.current.frustumCulled = false
    }
  }, [clouds, drops, cloudsRef, rainRef])

  return (
    <>
      <instancedMesh
        ref={cloudsRef}
        name="Ambiente_Nuvens"
        args={[undefined, undefined, clouds.length]}
        userData={{ noCollision: true }}
        renderOrder={2}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          ref={cloudMaterialRef}
          roughness={1}
          flatShading
          transparent
          opacity={0}
          depthWrite={false}
          fog={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={rainRef}
        name="Ambiente_Chuva"
        args={[undefined, undefined, drops.length]}
        userData={{ noCollision: true }}
        renderOrder={3}
      >
        <planeGeometry args={[1, 1]} />
        <shaderMaterial
          uniforms={rainUniforms}
          vertexShader={RAIN_VERTEX}
          fragmentShader={RAIN_FRAGMENT}
          transparent
          depthWrite={false}
        />
      </instancedMesh>
    </>
  )
}

/**
 * Águas instanciadas (rodada 3): lâmina + poças + detritos + lama,
 * 4 draw calls, só com floodLevel > 0 ou lama de recuo. Contagens,
 * opacidades e cota são mutadas por refs em useFrame no pai.
 * Tudo noCollision: água visual não é colisor nem lógica de gameplay.
 */
function FloodLayer({
  quality,
  seed,
  sheetRef,
  puddlesRef,
  debrisRef,
  mudRef,
  puddleMaterialRef,
  mudMaterialRef,
  floodUniforms,
  debrisUniforms,
}: {
  quality: EnvironmentQuality
  seed?: number
  sheetRef: React.RefObject<Mesh | null>
  puddlesRef: React.RefObject<InstancedMesh | null>
  debrisRef: React.RefObject<InstancedMesh | null>
  mudRef: React.RefObject<InstancedMesh | null>
  puddleMaterialRef: React.RefObject<MeshStandardMaterial | null>
  mudMaterialRef: React.RefObject<MeshStandardMaterial | null>
  floodUniforms: {
    uColor: { value: Color }
    uFoam: { value: Color }
    uTime: { value: number }
    uLevel: { value: number }
    uOpacity: { value: number }
    uFogColor: { value: Color }
    uFogNear: { value: number }
    uFogFar: { value: number }
  }
  debrisUniforms: {
    uTime: { value: number }
    uSurfaceY: { value: number }
    uCurrent: { value: number }
    uOpacity: { value: number }
    uFogColor: { value: Color }
    uFogNear: { value: number }
    uFogFar: { value: number }
  }
}) {
  const puddles = useMemo(() => scatterPuddles(quality, seed), [quality, seed])
  const debris = useMemo(() => scatterDebris(quality, seed), [quality, seed])
  const mud = useMemo(() => scatterMud(quality, seed), [quality, seed])

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const place = (
      mesh: InstancedMesh | null,
      items: ScatterInstance[],
      squashZ: number,
    ) => {
      items.forEach((item, index) => {
        dummy.position.set(item.x, item.y, item.z)
        dummy.rotation.set(item.y < 0 ? -Math.PI / 2 : 0, 0, item.rotation)
        dummy.scale.set(item.scale, item.scale * squashZ, 1)
        dummy.updateMatrix()
        mesh?.setMatrixAt(index, dummy.matrix)
      })
      if (mesh) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
        mesh.count = 0
        mesh.visible = false
        mesh.frustumCulled = false
      }
    }
    place(puddlesRef.current, puddles, 0.62)
    place(mudRef.current, mud, 0.55)
    // Detritos: a matriz guarda só origem/rotação/escala; o shader deriva.
    debris.forEach((item, index) => {
      dummy.position.set(item.x, item.y, item.z)
      dummy.rotation.set(0, item.rotation, 0)
      dummy.scale.setScalar(item.scale)
      dummy.updateMatrix()
      debrisRef.current?.setMatrixAt(index, dummy.matrix)
    })
    if (debrisRef.current) {
      debrisRef.current.instanceMatrix.needsUpdate = true
      debrisRef.current.computeBoundingSphere()
      debrisRef.current.count = 0
      debrisRef.current.visible = false
      debrisRef.current.frustumCulled = false
    }
  }, [puddles, debris, mud, puddlesRef, debrisRef, mudRef])

  return (
    <>
      {/* Lâmina sobre o canteiro; o shader recorta o casco da arca */}
      <mesh
        ref={sheetRef}
        name="Ambiente_Lamina_Diluvio"
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, CANTEIRO_BOUNDS.river.surfaceY, 0]}
        userData={{ noCollision: true }}
        renderOrder={1}
        visible={false}
      >
        <planeGeometry args={[860, 720, 24, 24]} />
        <shaderMaterial
          uniforms={floodUniforms}
          vertexShader={FLOOD_VERTEX}
          fragmentShader={FLOOD_FRAGMENT}
          transparent
          depthWrite={false}
        />
      </mesh>
      <instancedMesh
        ref={puddlesRef}
        name="Ambiente_Pocas"
        args={[undefined, undefined, puddles.length]}
        userData={{ noCollision: true }}
        renderOrder={1}
      >
        <circleGeometry args={[1, 16]} />
        <meshStandardMaterial
          ref={puddleMaterialRef}
          color="#54685f"
          roughness={0.25}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={mudRef}
        name="Ambiente_Lama_Recuo"
        args={[undefined, undefined, mud.length]}
        userData={{ noCollision: true }}
        renderOrder={1}
      >
        <circleGeometry args={[1, 16]} />
        <meshStandardMaterial
          ref={mudMaterialRef}
          color="#4a3a28"
          roughness={1}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={debrisRef}
        name="Ambiente_Detritos"
        args={[undefined, undefined, debris.length]}
        userData={{ noCollision: true }}
        renderOrder={2}
      >
        <boxGeometry args={[1, 0.09, 0.22]} />
        <shaderMaterial
          uniforms={debrisUniforms}
          vertexShader={DEBRIS_VERTEX}
          fragmentShader={DEBRIS_FRAGMENT}
          transparent
          depthWrite={false}
        />
      </instancedMesh>
    </>
  )
}

/**
 * Arco nas nuvens (rodada 4): anel com shader de espectro, 1 draw call,
 * só desenhado com intensidade > 0. Fica de frente para a câmera, com o
 * centro afastado na direção oposta, para o arco ler no céu em qualquer
 * ângulo de órbita; a base some no horizonte e as colinas ocluem o pé.
 */
function RainbowArc({ intensity }: { intensity: number }) {
  const mesh = useRef<Mesh>(null)
  const uniforms = useMemo(() => ({ uIntensity: { value: 0 } }), [])
  // Anel próprio idêntico ao RingGeometry (ring-geometry.ts): a
  // classe do three não embarca por este único uso. Geometria via
  // prop não é descartada pelo R3F ao desmontar (Mesh não tem
  // dispose): useDisposable, como estrelas/camadas, senão cada
  // remontagem da cena vazava os buffers do anel na GPU.
  const geometry = useDisposable(useMemo(buildRainbowRingGeometry, []))
  useFrame(({ camera }) => {
    const value = clamp01(intensity)
    uniforms.uIntensity.value = value
    if (!mesh.current) return
    mesh.current.visible = value > 0
    if (value === 0) return
    const dx = camera.position.x
    const dz = camera.position.z
    const len = Math.hypot(dx, dz) || 1
    mesh.current.position.set((-dx / len) * 260, -12, (-dz / len) * 260)
    mesh.current.rotation.y = Math.atan2(dx, dz)
  })
  return (
    <mesh
      ref={mesh}
      name="Ambiente_Arco_Alianca"
      geometry={geometry}
      userData={{ noCollision: true }}
      renderOrder={-9}
      visible={false}
      frustumCulled={false}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={RAINBOW_VERTEX}
        fragmentShader={RAINBOW_FRAGMENT}
        transparent
        depthWrite={false}
        fog={false}
        side={DoubleSide}
      />
    </mesh>
  )
}

/**
 * Voo da pomba/corvo (Gn 8:6–12), componente simples controlado por
 * estado: sai, volta, volta com ramo de oliveira ou não volta. Sem
 * lógica de gameplay — quem encadeia os estados de sete em sete dias é
 * o núcleo; aqui o relógio interno só percorre a curva de birdPoseAt
 * uma vez por mudança de estado e segura a pose final.
 * Teto de 6 draw calls (corpo, cabeça, 2 asas, cauda, ramo).
 */
export function ArcaBirdFlight({
  state = "ausente",
  kind = "pomba",
  paused = false,
}: {
  state?: BirdFlightState
  kind?: BirdKind
  paused?: boolean
}) {
  const group = useRef<Group>(null)
  const wingLeft = useRef<Group>(null)
  const wingRight = useRef<Group>(null)
  const branch = useRef<Mesh>(null)
  const materials = useRef<MeshStandardMaterial[]>([])
  const progress = useRef(0)

  useEffect(() => {
    progress.current = 0
  }, [state, kind])

  const plumage = kind === "corvo" ? "#23242a" : "#e8e4da"
  const register = (material: MeshStandardMaterial | null) => {
    if (material && !materials.current.includes(material)) {
      materials.current.push(material)
    }
  }

  useFrame((_, delta) => {
    if (!paused && state !== "ausente") {
      progress.current = Math.min(
        1, progress.current + environmentFrameDelta(delta) / BIRD_FLIGHT_SECONDS,
      )
    }
    const pose = birdPoseAt(state, progress.current)
    if (!group.current) return
    group.current.visible = pose.visible
    if (!pose.visible) return
    group.current.position.set(...pose.position)
    group.current.rotation.y = pose.heading
    const flap = Math.sin(pose.flapPhase * Math.PI * 2) * 0.85
    if (wingLeft.current) wingLeft.current.rotation.z = 0.15 + flap
    if (wingRight.current) wingRight.current.rotation.z = -0.15 - flap
    if (branch.current) branch.current.visible = pose.branch
    // Fade do nao-volta sem depthWrite (birdDepthWrite): senão as
    // peças transparentes se recortam durante o sumiço.
    const depthWrite = birdDepthWrite(pose.opacity)
    for (const material of materials.current) {
      material.opacity = pose.opacity
      material.depthWrite = depthWrite
    }
  })

  if (state === "ausente") return null
  return (
    <group ref={group} name={`Ambiente_Ave_${kind}`} userData={{ noCollision: true }}>
      <mesh name="Ave_Corpo" scale={[0.34, 0.3, 0.85]} userData={{ noCollision: true }}>
        <sphereGeometry args={[1, 10, 7]} />
        <meshStandardMaterial ref={register} color={plumage} roughness={0.9} transparent />
      </mesh>
      <mesh name="Ave_Cabeca" position={[0, 0.22, 0.78]} scale={0.24} userData={{ noCollision: true }}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial ref={register} color={plumage} roughness={0.9} transparent />
      </mesh>
      <group ref={wingLeft} position={[0.24, 0.16, 0.05]}>
        <mesh name="Ave_Asa_Esquerda" position={[0.62, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noCollision: true }}>
          <planeGeometry args={[1.25, 0.52]} />
          <meshStandardMaterial ref={register} color={plumage} roughness={0.9} transparent side={DoubleSide} />
        </mesh>
      </group>
      <group ref={wingRight} position={[-0.24, 0.16, 0.05]}>
        <mesh name="Ave_Asa_Direita" position={[-0.62, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noCollision: true }}>
          <planeGeometry args={[1.25, 0.52]} />
          <meshStandardMaterial ref={register} color={plumage} roughness={0.9} transparent side={DoubleSide} />
        </mesh>
      </group>
      <mesh name="Ave_Cauda" position={[0, 0.05, -0.85]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noCollision: true }}>
        <planeGeometry args={[0.55, 0.7]} />
        <meshStandardMaterial ref={register} color={plumage} roughness={0.9} transparent side={DoubleSide} />
      </mesh>
      {/* Ramo de oliveira no bico (Gn 8:11), só em volta-com-ramo */}
      <mesh
        ref={branch}
        name="Ave_Ramo_Oliveira"
        position={[0.12, 0.05, 1.25]}
        rotation={[Math.PI / 2.4, 0, 0.5]}
        visible={false}
        userData={{ noCollision: true }}
      >
        <coneGeometry args={[0.16, 0.85, 6]} />
        <meshStandardMaterial ref={register} color="#5d7a3e" roughness={1} transparent />
      </mesh>
    </group>
  )
}

/**
 * Estrelas em pontos (rodada 9): 1 draw call, só visível à noite.
 * Ordenadas da mais brilhante para a mais fraca, para a contagem
 * ativa acompanhar a visibilidade (crepúsculo mostra só as fortes).
 * Via Láctea, lua e brilho de horizonte vivem no shader do domo.
 */
function NightSkyLayer({
  quality,
  seed,
  starsRef,
  starUniforms,
}: {
  quality: EnvironmentQuality
  seed?: number
  starsRef: React.RefObject<Points | null>
  starUniforms: {
    uTime: { value: number }
    uVisibility: { value: number }
    uPixelRatio: { value: number }
  }
}) {
  const geometry = useMemo(() => {
    const stars = [...scatterStars(quality, seed)].sort(
      (a, b) => b.brightness - a.brightness,
    )
    const positions = new Float32Array(stars.length * 3)
    const brightness = new Float32Array(stars.length)
    const size = new Float32Array(stars.length)
    const warmth = new Float32Array(stars.length)
    const phase = new Float32Array(stars.length)
    stars.forEach((star, i) => {
      positions[i * 3] = star.x * STAR_SPHERE_RADIUS
      positions[i * 3 + 1] = star.y * STAR_SPHERE_RADIUS
      positions[i * 3 + 2] = star.z * STAR_SPHERE_RADIUS
      brightness[i] = star.brightness
      size[i] = star.size
      warmth[i] = star.warmth
      phase[i] = star.twinklePhase
    })
    const geo = new BufferGeometry()
    setBufferAttributes(geo, [["position", positions, 3], ["aBrightness", brightness, 1], ["aSize", size, 1], ["aWarmth", warmth, 1], ["aPhase", phase, 1]])
    geo.setDrawRange(0, 0)
    return geo
  }, [quality, seed])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <points
      ref={starsRef}
      name="Ambiente_Estrelas"
      geometry={geometry}
      userData={{ noCollision: true }}
      renderOrder={-9}
      visible={false}
      frustumCulled={false}
    >
      <shaderMaterial
        uniforms={starUniforms}
        vertexShader={STAR_VERTEX}
        fragmentShader={STAR_FRAGMENT}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}

export function ArcaEnvironment({
  timeOfDay = 10,
  animateHoursPerSecond = 0,
  paused = false,
  quality = "alta",
  seed,
  rainIntensity = 0,
  windIntensity,
  floodLevel = 0,
  rainbowIntensity = 0,
  clearingIntensity = 0,
  dryingIntensity = 0,
  birdState = "ausente",
  birdKind = "pomba",
  season = "neutra",
  seasonIntensity = 1,
  nightSkyIntensity = 1,
  moonPhase = 0.5,
  livingIntensity = 0,
}: ArcaEnvironmentProps) {
  const { gl, scene, camera } = useThree()
  const rain = clamp01(rainIntensity)
  const wind = effectiveWind(rain, windIntensity)
  const flood = clamp01(floodLevel)
  const clearing = clamp01(clearingIntensity)
  const drying = clamp01(dryingIntensity)
  const seasonState = useMemo(
    () => seasonVisualState(season, seasonIntensity),
    [season, seasonIntensity],
  )
  const livingState = useMemo(
    () =>
      livingEnvironmentState({
        intensity: livingIntensity,
        season,
        seasonIntensity,
        rainIntensity: rain,
        floodLevel: flood,
        windIntensity,
      }),
    [livingIntensity, season, seasonIntensity, rain, flood, windIntensity],
  )
  const initial = useMemo(
    () =>
      paletteWithRain(
        paletteWithSeason(paletteAt(timeOfDay), season, seasonIntensity),
        rainIntensity,
      ),
    [timeOfDay, rainIntensity, season, seasonIntensity],
  )
  const hour = useRef(timeOfDay)
  // Paleta/noite do frame cacheadas por entrada (hora fixa no jogo):
  // frame idêntico não recalcula a cadeia nem reaplica cores/luzes.
  const paletteCache = useMemo(createEnvironmentPaletteCache, [])
  const lastAppliedPalette = useRef<{
    frame: ReturnType<typeof paletteCache>
    wetGround: number
    drying: number
    quality: EnvironmentQuality
  } | null>(null)
  const lastShadowHour = useRef(-1)
  const lastShadowRain = useRef(-1)
  const lastShadowClearing = useRef(-1)
  const lastShadowSeason = useRef("")
  const weatherTime = useRef(0)

  const windUniforms = useMemo<WindUniforms>(
    () => ({
      uTime: { value: 0 },
      uWind: { value: 0 },
      uLife: { value: 0 },
      uGust: { value: 0 },
      uFlutter: { value: 0 },
    }),
    [],
  )
  const rainUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWind: { value: 0 },
      uOpacity: { value: 0 },
    }),
    [],
  )
  // Névoa compartilhada das águas (Agente 1): as mesmas entradas
  // de uniform entram no rio, na lâmina e nos detritos — a paleta
  // escreve uma vez e os três shaders misturam igual ao material
  // padrão. Nomes próprios (uFog*): os internos do three
  // (fogColor/fogNear) são renomeados pelo enxugamento no JS.
  const fogUniforms = useMemo(
    () => ({
      uFogColor: { value: new Color(initial.fog) },
      uFogNear: { value: initial.fogNear },
      uFogFar: { value: initial.fogFar },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const floodUniforms = useMemo(
    () => ({
      uColor: { value: new Color("#465e57") },
      uFoam: { value: new Color("#dfe8dd") },
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uOpacity: { value: 0 },
      ...fogUniforms,
    }),
    [fogUniforms],
  )
  const debrisUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSurfaceY: { value: CANTEIRO_BOUNDS.river.surfaceY as number },
      uCurrent: { value: 0 },
      uOpacity: { value: 0 },
      ...fogUniforms,
    }),
    [fogUniforms],
  )
  const sheetMesh = useRef<Mesh>(null)
  const puddlesMesh = useRef<InstancedMesh>(null)
  const debrisMesh = useRef<InstancedMesh>(null)
  const mudMesh = useRef<InstancedMesh>(null)
  const puddleMaterial = useRef<MeshStandardMaterial>(null)
  const mudMaterial = useRef<MeshStandardMaterial>(null)
  const riverMesh = useRef<Mesh>(null)
  // Pico já visto: é dele que nasce a lama quando a água recua.
  const floodPeak = useRef(0)
  const mudAmount = useRef(0)
  const cloudsMesh = useRef<InstancedMesh>(null)
  const rainMesh = useRef<InstancedMesh>(null)
  const cloudMaterial = useRef<MeshStandardMaterial>(null)
  const starsMesh = useRef<Points>(null)
  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uVisibility: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )

  const trees = useMemo(() => scatterVegetation(quality, seed), [quality, seed])
  const rocks = useMemo(() => scatterRocks(quality, seed), [quality, seed])
  const hills = useMemo(() => scatterHills(quality, seed), [quality, seed])

  const skyUniforms = useMemo(
    () => {
      const night = nightSkyStateAt(timeOfDay, nightSkyIntensity, rainIntensity, moonPhase)
      return {
        uTop: { value: new Color(initial.skyTop) },
        uHorizon: { value: new Color(initial.skyHorizon) },
        uSunColor: { value: new Color(initial.sun) },
        uSunDir: { value: new Vector3(...sunPositionAt(timeOfDay)).normalize() },
        uTwilight: { value: night.twilight * night.intensity },
        uHorizonGlow: { value: new Color(night.horizonGlow) },
        uOppositeGlow: { value: new Color(night.oppositeGlow) },
        uMilkyWay: { value: night.milkyWayVisibility },
        uMoonDir: { value: new Vector3(...night.moonPosition).normalize() },
        uMoonVisibility: { value: night.moonVisibility },
        uMoonPhase: { value: night.moonPhase },
      }
    },
    // Uniforms são mutados em useFrame; só o valor inicial importa aqui.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const riverUniforms = useMemo(
    () => ({
      uColor: { value: new Color("#4d6b63") },
      uFoam: { value: new Color("#dfe8dd") },
      uTime: { value: 0 },
      uFlow: { value: 0 },
      uFoamAmount: { value: 0 },
      uLiving: { value: 0 },
      uCurrent: { value: 0 },
      uRipple: { value: 0 },
      uReflection: { value: 0 },
      uSunGlint: { value: 0 },
      uBankFoam: { value: 0 },
      uWetMargin: { value: 0 },
      uSkyTop: { value: new Color(initial.skyTop) },
      uSkyHorizon: { value: new Color(initial.skyHorizon) },
      uSunColor: { value: new Color(initial.sun) },
      uSunDir: {
        value: new Vector3(...sunPositionAt(timeOfDay)).normalize(),
      },
      ...fogUniforms,
    }),
    // Uniforms são mutados em useFrame; só o valor inicial importa aqui.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const sun = useRef<DirectionalLight>(null)
  const hemisphere = useRef<HemisphereLight>(null)
  const ambient = useRef<AmbientLight>(null)
  const groundMaterial = useRef<MeshStandardMaterial>(null)
  const crownMaterial = useRef<MeshStandardMaterial>(null)
  const hillMaterial = useRef<MeshStandardMaterial>(null)

  // Névoa vai direto na cena (attach dentro de <group> não alcançaria o fog).
  useEffect(() => {
    const previous = scene.fog
    scene.fog = new Fog(initial.fog, initial.fogNear, initial.fogFar)
    return () => {
      scene.fog = previous
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene])

  // Mesmo contrato do ArcaLighting atual: sombra estática, atualiza sob demanda.
  useEffect(() => {
    const previous = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = previous
    }
  }, [gl])

  // Troca de degrau adaptativo muda o lado do shadow map: o three
  // só realoca o render target se o mapa atual for descartado —
  // sem isto, mapSize novo é ignorado e o alívio não acontece.
  useEffect(() => {
    const shadow = sun.current?.shadow
    if (shadow?.map) {
      shadow.map.dispose()
      shadow.map = null
    }
    gl.shadowMap.needsUpdate = true
  }, [gl, quality])

  useEffect(() => {
    hour.current = timeOfDay
  }, [timeOfDay])

  const applyPalette = (palette: DayPalette, wetGround = 0, night?: NightSkyState) => {
    const [sunX, sunY, sunZ] = sunPositionAfterRain(palette.hour, clearing)
    // Sol baixo do inverno / alto do verão sobre a mesma hora.
    const sunPos: [number, number, number] = [
      sunX,
      Math.max(24, sunY * seasonState.sunElevationScale),
      sunZ,
    ]
    skyUniforms.uTop.value.set(palette.skyTop)
    skyUniforms.uHorizon.value.set(palette.skyHorizon)
    skyUniforms.uSunColor.value.set(palette.sun)
    skyUniforms.uSunDir.value.set(...sunPos).normalize()
    // Reflexo simples do rio acompanha a mesma paleta/sol da cena.
    riverUniforms.uSkyTop.value.set(palette.skyTop)
    riverUniforms.uSkyHorizon.value.set(palette.skyHorizon)
    riverUniforms.uSunColor.value.set(palette.sun)
    riverUniforms.uSunDir.value.set(...sunPos).normalize()
    // Céu noturno/crepúsculo no domo: de dia os fatores são 0.
    if (night) {
      skyUniforms.uTwilight.value = night.twilight * night.intensity * (1 - rain * 0.75)
      skyUniforms.uHorizonGlow.value.set(night.horizonGlow)
      skyUniforms.uOppositeGlow.value.set(night.oppositeGlow)
      skyUniforms.uMilkyWay.value = night.milkyWayVisibility
      skyUniforms.uMoonDir.value.set(...night.moonPosition).normalize()
      skyUniforms.uMoonVisibility.value = night.moonVisibility
      skyUniforms.uMoonPhase.value = night.moonPhase
    }
    if (scene.fog instanceof Fog) {
      scene.fog.color.set(palette.fog)
      scene.fog.near = palette.fogNear
      scene.fog.far = palette.fogFar
    }
    // Águas de shader acompanham a mesma névoa (entradas
    // compartilhadas rio/lâmina/detritos).
    fogUniforms.uFogColor.value.set(palette.fog)
    fogUniforms.uFogNear.value = palette.fogNear
    fogUniforms.uFogFar.value = palette.fogFar
    if (sun.current) {
      // Na noite fechada a luz direcional vira luar: posição e cor da
      // lua, intensidade pela fase. Transição suave pelo crepúsculo;
      // com nightSkyIntensity 0 ou de dia, é o sol de sempre, exato.
      const moonlight = night
        ? Math.min(1, Math.max(0, (night.darkness - 0.35) / 0.5)) * night.intensity
        : 0
      if (moonlight > 0 && night) {
        sun.current.position.set(
          sunPos[0] + (night.moonPosition[0] - sunPos[0]) * moonlight,
          Math.max(30, sunPos[1] + (night.moonPosition[1] - sunPos[1]) * moonlight),
          sunPos[2] + (night.moonPosition[2] - sunPos[2]) * moonlight,
        )
        sun.current.color
          .set(palette.sun)
          .lerp(MOONLIGHT_COLOR, moonlight)
        const moonIntensity = 0.14 + night.moonIllumination * night.moonVisibility * 0.5
        sun.current.intensity =
          palette.sunIntensity + (moonIntensity - palette.sunIntensity) * moonlight
      } else {
        sun.current.position.set(...sunPos)
        sun.current.color.set(palette.sun)
        sun.current.intensity = palette.sunIntensity
      }
    }
    if (hemisphere.current) {
      hemisphere.current.color.set(palette.hemisphereSky)
      hemisphere.current.groundColor.set(palette.hemisphereGround)
      hemisphere.current.intensity = palette.hemisphereIntensity
    }
    if (ambient.current) ambient.current.intensity = palette.ambientIntensity
    if (groundMaterial.current) {
      groundMaterial.current.color.set(groundColorDrying(palette.ground, drying))
      // Chão encharcado/lama do recuo escurece o disco distante; a terra
      // secando (drying) desfaz esse escurecimento na mesma proporção.
      const wet = wetGround * (1 - drying)
      if (wet > 0) {
        groundMaterial.current.color.lerp(WET_GROUND_COLOR, wet * 0.55)
      }
    }
    // Estação tinge copas/colinas; o verde novo pós-recuo tinge por cima.
    if (crownMaterial.current) {
      crownMaterial.current.color
        .set(seasonState.crownTint)
        .lerp(NEW_GREEN_COLOR, drying * 0.55)
    }
    if (hillMaterial.current) {
      hillMaterial.current.color
        .set(seasonState.hillTint)
        .lerp(DRY_HILL_COLOR, drying * 0.7)
    }
  }

  useFrame((_, delta) => {
    // Teto visual: suspensão/aba oculta não pula hora/lama/nuvens.
    const dt = environmentFrameDelta(delta)
    if (!paused) {
      riverUniforms.uTime.value += dt
      weatherTime.current += dt
      if (animateHoursPerSecond > 0) {
        hour.current = (hour.current + dt * animateHoursPerSecond) % 24
      }
    }
    // Águas: pico guarda a memória do recuo; sem água nova, a lama seca
    // devagar (o pico decai) para o padrão voltar a ser o das rodadas 1–2.
    if (!paused) {
      if (flood > floodPeak.current) floodPeak.current = flood
      else if (flood === 0 && floodPeak.current > 0) {
        floodPeak.current = Math.max(0, floodPeak.current - dt / 180)
      }
      const mudTarget = mudFactor(floodPeak.current, flood)
      mudAmount.current += (mudTarget - mudAmount.current) * Math.min(1, dt * 1.5)
      if (mudAmount.current < 0.004 && mudTarget === 0) mudAmount.current = 0
    }
    const mud = mudAmount.current
    const surfaceY = floodSurfaceY(flood)

    // Paleta da hora + estação + chuva + luz pós-chuva, sempre
    // combinadas; estação neutra, chuva 0 e clearing 0 = rodada 1.
    // Cache por entrada: com hora/estado parados (o caso do jogo),
    // devolve o mesmo objeto e a reaplicação de cores/luzes pula —
    // só lama/secagem/qualidade mudando forçam aplicar de novo.
    const paletteFrame = paletteCache(
      hour.current, season, seasonIntensity, rain, clearing,
      nightSkyIntensity, moonPhase,
    )
    const night = paletteFrame.night
    const wetGround = Math.max(flood, mud, seasonState.wetness * 0.35)
    const lastApplied = lastAppliedPalette.current
    if (
      !lastApplied
      || lastApplied.frame !== paletteFrame
      || lastApplied.wetGround !== wetGround
      || lastApplied.drying !== drying
      || lastApplied.quality !== quality
    ) {
      lastAppliedPalette.current = {
        frame: paletteFrame, wetGround, drying, quality,
      }
      applyPalette(paletteFrame.palette, wetGround, night)
    }

    // Estrelas: contagem e opacidade acompanham a visibilidade;
    // de dia o objeto some e o draw call não existe.
    starUniforms.uTime.value = weatherTime.current
    starUniforms.uVisibility.value = night.starVisibility
    starUniforms.uPixelRatio.value = gl.getPixelRatio()
    if (starsMesh.current) {
      const active = activeStars(quality, night)
      starsMesh.current.visible = active > 0
      starsMesh.current.geometry.setDrawRange(0, active)
    }

    windUniforms.uTime.value = weatherTime.current
    windUniforms.uWind.value = Math.max(wind, livingState.vegetationWind)
    windUniforms.uLife.value = livingState.intensity
    windUniforms.uGust.value = livingState.gust
    windUniforms.uFlutter.value = livingState.flutter
    rainUniforms.uTime.value = weatherTime.current
    rainUniforms.uWind.value = wind

    if (cloudsMesh.current) {
      const active = activeCloudPuffs(quality, rain)
      cloudsMesh.current.count = active
      cloudsMesh.current.visible = active > 0
      // Nuvens derivam com o vento, sem custo por instância.
      if (!paused) cloudsMesh.current.rotation.y += dt * 0.004 * (0.3 + wind)
    }
    if (cloudMaterial.current) {
      cloudMaterial.current.opacity = rain === 0 ? 0 : 0.35 + rain * 0.55
    }
    if (rainMesh.current) {
      const active = activeRainDrops(quality, rain)
      // Dentro da arca não chove: some com a câmera sob o teto.
      const c = camera.position
      const insideArk = Math.abs(c.x) < 67 && Math.abs(c.z) < 11.5 && c.y < 13.5
      rainMesh.current.count = active
      rainMesh.current.visible = active > 0 && !insideArk
      rainUniforms.uOpacity.value = insideArk ? 0 : rain * 0.55
    }

    // Rio da estação: cheio e turvo no inverno, baixo e claro no verão.
    // Com as águas subindo (flood), a estação some do rio e o nível do
    // relato manda sozinho — em flood 1, nada sazonal resta.
    const seasonRiver = 1 - flood
    riverUniforms.uFlow.value = Math.max(flood, seasonState.riverFlow * seasonRiver)
    riverUniforms.uFoamAmount.value = Math.max(flood, seasonState.riverFoam * seasonRiver)
    riverUniforms.uLiving.value = livingState.intensity
    riverUniforms.uCurrent.value = livingState.current
    riverUniforms.uRipple.value = livingState.ripple
    riverUniforms.uReflection.value = livingState.reflection
    riverUniforms.uSunGlint.value = livingState.sunGlint
    riverUniforms.uBankFoam.value = livingState.bankFoam
    riverUniforms.uWetMargin.value = livingState.wetMargin
    if (riverMesh.current) {
      const widthScale = 1 + (seasonState.riverWidthScale - 1) * seasonRiver
      const width = floodRiverWidth(flood) * widthScale
      const baseWidth = CANTEIRO_BOUNDS.river.maxX - CANTEIRO_BOUNDS.river.minX
      riverMesh.current.scale.x = width / baseWidth
      riverMesh.current.position.x = CANTEIRO_BOUNDS.river.maxX - width / 2
      riverMesh.current.position.y =
        surfaceY + seasonState.riverLevelOffset * seasonRiver
    }
    floodUniforms.uTime.value = weatherTime.current
    floodUniforms.uLevel.value = flood
    // Lâmina só vira superfície contínua depois do transbordo (~0,35);
    // antes disso quem aparece são as poças no pátio.
    floodUniforms.uOpacity.value = flood <= 0.35 ? 0 : 0.55 + flood * 0.35
    if (sheetMesh.current) {
      sheetMesh.current.visible = flood > 0.35
      sheetMesh.current.position.y = surfaceY
    }
    if (puddlesMesh.current) {
      const active = activePuddles(quality, flood)
      puddlesMesh.current.count = active
      puddlesMesh.current.visible = active > 0 && flood <= 0.82
    }
    if (puddleMaterial.current) {
      puddleMaterial.current.opacity = Math.min(0.82, flood * 2.2) * (1 - drying * 0.9)
    }
    debrisUniforms.uTime.value = weatherTime.current
    debrisUniforms.uSurfaceY.value = surfaceY
    debrisUniforms.uCurrent.value = flood
    debrisUniforms.uOpacity.value = flood > 0.3 ? 0.95 : 0
    if (debrisMesh.current) {
      const active = activeDebris(quality, flood)
      debrisMesh.current.count = active
      debrisMesh.current.visible = active > 0
    }
    if (mudMesh.current) {
      mudMesh.current.count = mud > 0 ? FLOOD_COUNTS[quality].mudPatches : 0
      mudMesh.current.visible = mud > 0
    }
    if (mudMaterial.current) {
      mudMaterial.current.opacity = mud * 0.78 * (1 - drying * 0.9)
      mudMaterial.current.color
        .set("#4a3a28")
        .lerp(DRY_MUD_COLOR, drying * 0.8)
    }

    // Sol andando ou chuva mudando = sombra muda; só então re-renderiza.
    const seasonKey = `${season}:${seasonState.intensity}:${nightSkyIntensity}:${moonPhase}`
    if (
      Math.abs(hour.current - lastShadowHour.current) > 0.01 ||
      Math.abs(rain - lastShadowRain.current) > 0.01 ||
      Math.abs(clearing - lastShadowClearing.current) > 0.01 ||
      seasonKey !== lastShadowSeason.current
    ) {
      lastShadowHour.current = hour.current
      lastShadowRain.current = rain
      lastShadowClearing.current = clearing
      lastShadowSeason.current = seasonKey
      gl.shadowMap.needsUpdate = true
    }
  })

  const river = CANTEIRO_BOUNDS.river
  const riverWidth = river.maxX - river.minX

  return (
    <group name="Ambiente_Canteiro">
      <ambientLight ref={ambient} intensity={initial.ambientIntensity} />
      <hemisphereLight
        ref={hemisphere}
        args={[initial.hemisphereSky, initial.hemisphereGround, initial.hemisphereIntensity]}
      />
      <directionalLight
        ref={sun}
        castShadow
        color={initial.sun}
        intensity={initial.sunIntensity}
        position={sunPositionAt(timeOfDay)}
        shadow-mapSize-width={ENVIRONMENT_SHADOW_MAP_SIZE[quality]}
        shadow-mapSize-height={ENVIRONMENT_SHADOW_MAP_SIZE[quality]}
        shadow-normalBias={environmentShadowNormalBias(quality)}
        shadow-camera-left={-ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT}
        shadow-camera-right={ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT}
        shadow-camera-top={ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT}
        shadow-camera-bottom={-ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT}
        shadow-camera-near={1}
        shadow-camera-far={900}
      />

      {/* Céu: gradiente + disco do sol, sem textura */}
      <mesh name="Ambiente_Ceu" userData={{ noCollision: true }} renderOrder={-10}>
        <sphereGeometry args={[900, 24, 12]} />
        <shaderMaterial
          uniforms={skyUniforms}
          vertexShader={SKY_VERTEX}
          fragmentShader={SKY_FRAGMENT}
          side={BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      <NightSkyLayer
        quality={quality}
        seed={seed}
        starsRef={starsMesh}
        starUniforms={starUniforms}
      />

      {/* Chão distante até o horizonte, abaixo da cota do GLB */}
      <mesh
        name="Ambiente_Chao_Distante"
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, CANTEIRO_BOUNDS.groundY, 0]}
        receiveShadow
        userData={{ noCollision: true }}
      >
        <circleGeometry args={[CANTEIRO_BOUNDS.groundRadius, 48]} />
        <meshStandardMaterial ref={groundMaterial} color={initial.ground} roughness={1} />
      </mesh>

      {/* Continuação do rio do GLB (x 137–165) para além do terreno */}
      <mesh
        ref={riverMesh}
        name="Ambiente_Rio"
        rotation={[-Math.PI / 2, 0, 0]}
        position={[(river.minX + river.maxX) / 2, river.surfaceY, 0]}
        userData={{ noCollision: true }}
        renderOrder={1}
      >
        <planeGeometry args={[riverWidth, river.halfLength * 2, 1, 32]} />
        <shaderMaterial
          uniforms={riverUniforms}
          vertexShader={RIVER_VERTEX}
          fragmentShader={RIVER_FRAGMENT}
          transparent
          depthWrite={false}
        />
      </mesh>

      <RainbowArc intensity={rainbowIntensity} />

      <DistantForest items={trees} windUniforms={windUniforms} crownMaterialRef={crownMaterial} />

      <ArcaBirdFlight state={birdState} kind={birdKind} paused={paused} />

      <WeatherLayer
        quality={quality}
        seed={seed}
        cloudsRef={cloudsMesh}
        rainRef={rainMesh}
        cloudMaterialRef={cloudMaterial}
        rainUniforms={rainUniforms}
      />

      <FloodLayer
        quality={quality}
        seed={seed}
        sheetRef={sheetMesh}
        puddlesRef={puddlesMesh}
        debrisRef={debrisMesh}
        mudRef={mudMesh}
        puddleMaterialRef={puddleMaterial}
        mudMaterialRef={mudMaterial}
        floodUniforms={floodUniforms}
        debrisUniforms={debrisUniforms}
      />

      <InstancedScatter items={rocks} name="Ambiente_Rochas_Distantes">
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#6f6a5e" roughness={1} flatShading />
      </InstancedScatter>

      <InstancedScatter items={hills} name="Ambiente_Colinas">
        <coneGeometry args={[1.6, 0.55, 7]} />
        <meshStandardMaterial ref={hillMaterial} color="#51603f" roughness={1} flatShading />
      </InstancedScatter>
    </group>
  )
}
