// GLBs de runtime comprimidos com Meshopt por scripts/optimize-assets.mjs
// (npm run assets:optimize). O loader precisa do MeshoptDecoder — ver
// useArcaGLTF em ArcaScene.tsx. Contrato completo em
// public/assets/arca/manifest.json.
export const ARCA_ASSETS = {
  interior: "/assets/arca/arca-interior-runtime-v1.glb",
  arca: "/assets/arca/arca-exterior-runtime-v1.glb",
  terrain: "/assets/arca/terreno-canteiro-v2.glb",
} as const

export const ARCA_SCALE = {
  unit: "metre",
  length: 135,
  width: 22.5,
  height: 13.5,
} as const
