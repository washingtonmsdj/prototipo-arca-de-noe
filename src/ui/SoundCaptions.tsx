// Legendas de som essencial (rodada 16): no máximo duas linhas, fundo
// sólido opcional e escala própria, separadas das legendas de fala
// (docs/VOZES.md §6.6/§8). Quem decide exibir é a ArcaPage via
// shouldShowSoundCaptions; nas configurações a mesma peça serve de
// prévia declarada.

import { map } from "../game/rows"
import { STATUS, CAPTION_LINE, cls } from "./PanelShell"
import type { CSSProperties } from "react"
import {
  essentialSoundEvent,
  type SoundCaption,
} from "./audioSettings"
import { t, type Locale } from "./i18n"

export function SoundCaptions({
  captions,
  locale,
  scale,
  background,
}: {
  captions: readonly SoundCaption[]
  locale: Locale
  scale: number
  background: boolean
}) {
  // Sem retorno nulo: live region que nasce já preenchida não é
  // anunciada — vazia, ela existe antes da primeira legenda (o
  // contêiner vazio não desenha nada; fundo mora na linha).
  return (
    <div
      className={cls("sound-captions", background, "sound-captions-solid")}
      style={{ "--caption-scale": scale } as CSSProperties}
      role={STATUS}
    >
      {map(captions, ({ eventId }) => {
        const event = essentialSoundEvent(eventId)
        return event && (
          <p key={eventId} className={CAPTION_LINE}>
            {t(locale, event.captionKey)}
          </p>
        )
      })}
    </div>
  )
}
