import type { EnvironmentQuality } from "./environment-config"
import { ArcaCanteiroVivo } from "./environment-canteiro"
import { ArcaDispersaoPosSaida } from "./environment-dispersao"
import { ArcaEntardecer } from "./environment-entardecer"
import { ArcaInteriorVivo } from "./environment-interior"
import { ArcaVidaVisual } from "./environment-life"
import {
  ArcaInteriorLimpezaProfunda,
  ArcaValeColheita,
} from "./environment-limpeza-colheita"
import { ArcaLuzDoVale } from "./environment-luz"
import { ArcaMercadoEscambo } from "./environment-mercado"
import { ArcaPouso } from "./environment-pouso"
import { ArcaEnvironment } from "./environment-scene"
import {
  ArcaInteriorEstoqueRacao,
  ArcaValeSemeadura,
} from "./environment-semeadura-estoque"
import { ArcaTituloAmanhecer } from "./environment-titulo"
import { ArcaTrilhasDoCanteiro } from "./environment-trilhas"
import {
  unifiedEnvironmentState,
  type UnifiedEnvironmentOptions,
} from "./environment-unificado-config"
import { ArcaVigiliaInterior } from "./environment-vigilia"

export interface ArcaAmbienteUnificadoProps
  extends UnifiedEnvironmentOptions {
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

/**
 * Rodada 22 — ambiente unificado por estado: um componente só para a
 * integração plugar, ligando as camadas das rodadas 1–21 conforme o
 * estado macro (ver environment-unificado-config.ts). NÃO integrado
 * na ArcaScene nesta rodada.
 *
 * Padrão neutro travado: sem `intensity` (0) nada monta — nem a base —
 * e o visual é exatamente o de antes de plugar. Camadas com fade
 * próprio recebem a intensidade mestra; as binárias (base, canteiro,
 * interior, pouso) montam/desmontam com intensity > 0.
 */
export function ArcaAmbienteUnificado({
  quality = "alta",
  seed,
  paused = false,
  ...options
}: ArcaAmbienteUnificadoProps) {
  const s = unifiedEnvironmentState(options)
  if (s.intensity <= 0) return null
  const on = (id: keyof typeof s.layers) => s.layers[id] > 0
  return (
    <>
      {on("base") && (
        <ArcaEnvironment
          timeOfDay={s.timeOfDay}
          paused={paused}
          quality={quality}
          seed={seed}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
          floodLevel={s.floodLevel}
          rainbowIntensity={s.rainbowIntensity}
          clearingIntensity={s.clearingIntensity}
          dryingIntensity={s.dryingIntensity}
          birdState={s.birdState}
          birdKind={s.birdKind}
          season={s.season}
          seasonIntensity={s.seasonIntensity}
          nightSkyIntensity={s.nightSkyIntensity}
          moonPhase={s.moonPhase}
          livingIntensity={s.livingIntensity}
        />
      )}
      {on("titulo") && (
        <ArcaTituloAmanhecer
          intensity={s.layers.titulo}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          motionScale={s.motionScale}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("canteiro") && (
        <ArcaCanteiroVivo
          workProgress={s.workProgress}
          quality={quality}
          seed={seed}
          paused={paused}
          season={s.season}
          seasonIntensity={s.seasonIntensity}
        />
      )}
      {on("trilhas") && (
        <ArcaTrilhasDoCanteiro
          intensity={s.layers.trilhas}
          workProgress={s.workProgress}
          quality={quality}
          seed={seed}
          rainIntensity={s.rainIntensity}
        />
      )}
      {on("vida") && (
        <ArcaVidaVisual
          phase={s.lifePhase}
          intensity={s.layers.vida}
          quality={quality}
          seed={seed}
          paused={paused}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
        />
      )}
      {on("luz") && (
        <ArcaLuzDoVale
          intensity={s.layers.luz}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("entardecer") && (
        <ArcaEntardecer
          intensity={s.layers.entardecer}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("mercado") && (
        <ArcaMercadoEscambo
          intensity={s.layers.mercado}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
          season={s.season}
          seasonIntensity={s.seasonIntensity}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("colheita") && (
        <ArcaValeColheita
          intensity={s.layers.colheita}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
          season={s.season}
          seasonIntensity={s.seasonIntensity}
          harvestProgress={s.harvestProgress}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("semeadura") && (
        <ArcaValeSemeadura
          intensity={s.layers.semeadura}
          timeOfDay={s.timeOfDay}
          rainIntensity={s.rainIntensity}
          windIntensity={s.windIntensity}
          season={s.season}
          seasonIntensity={s.seasonIntensity}
          sowingProgress={s.sowingProgress}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("interior") && (
        <ArcaInteriorVivo
          phase={s.voyagePhase}
          timeOfDay={s.timeOfDay}
          quality={quality}
          seed={seed}
          paused={paused}
          atmosphereIntensity={s.atmosphereIntensity * s.layers.interior}
        />
      )}
      {/* Vigília monta sempre (keepLight): a camada visual só na
          viagem, mas a luz pontual dela nascendo na selagem e
          morrendo no pouso mudaria a contagem de luzes e
          recompilaria todo material standard na passagem. Fora da
          viagem fica só a luz apagada, 0 draw calls visuais. */}
      <ArcaVigiliaInterior
        keepLight
        intensity={s.layers.vigilia}
        phase={s.voyagePhase}
        timeOfDay={s.timeOfDay}
        quality={quality}
        seed={seed}
        paused={paused}
      />
      {on("limpeza") && (
        <ArcaInteriorLimpezaProfunda
          intensity={s.layers.limpeza}
          phase={s.voyagePhase}
          timeOfDay={s.timeOfDay}
          cleaningProgress={s.cleaningProgress}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("estoque") && (
        <ArcaInteriorEstoqueRacao
          intensity={s.layers.estoque}
          phase={s.voyagePhase}
          timeOfDay={s.timeOfDay}
          rationProgress={s.rationProgress}
          stockLevel={s.stockLevel}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("pouso") && (
        <ArcaPouso
          phase={s.pousoPhase}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
      {on("dispersao") && (
        <ArcaDispersaoPosSaida
          intensity={s.layers.dispersao}
          phase={s.pousoPhase}
          progress={s.dispersalProgress}
          quality={quality}
          seed={seed}
          paused={paused}
        />
      )}
    </>
  )
}
