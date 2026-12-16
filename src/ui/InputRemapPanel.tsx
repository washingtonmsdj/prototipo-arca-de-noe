// Tela de remapeamento de controles (rodada 7): consome o contrato
// desktop de input-settings — conflito/reservado são recusados pelo
// aplicativo e mostrados aqui, sem aplicar nada por conta própria.
// Captura por tecla/clique ou botão do gamepad; navegação por
// gamepad/teclado funciona nos botões (foco real do DOM, .game-overlay)
// e fica suspensa durante a captura (ver inputSettings.ts).
import { useCallback, useEffect } from "react"
import {
  actionLabel,
  inputSetLabel,
  applyCameraSettings,
  applyInputBinding,
  inputDesktopBridge,
  loadInputSettings,
  resetInputBindings,
  setInputCaptureActive,
  KEYBOARD,
  GAMEPAD,
  type InputDevice,
  type InputSettingsView,
} from "./inputSettings"
import { MenuItem, PanelShell, CardNote, Feedback, SettingsSubtitle, SettingsCheck, SettingsRange, RemapButton, STATUS, useNull, useFlag, useNullRef } from "./PanelShell"
import { cleanupAll, listen, KEYDOWN } from "./record"
import { pickGamepad } from "./gamepad"
import { formatNumber, t, translator, type Locale } from "./i18n"
import { entries, nowMs, isSet, map } from "../game/rows"

interface Capture {
  setName: string
  actionName: string
  device: InputDevice
}

const MOUSE_CODES = ["MouseLeft", "MouseMiddle", "MouseRight"]
// Captura sem apertar nada expira (gamepad e teclado/mouse): quem
// joga só no controle não fica preso na captura de teclado, onde a
// navegação está suspensa e clicar em Voltar viraria binding.
const CAPTURE_MS = 10_000

// Câmera (Agente 3): sliders/checks repetidos viram tabela, DOM idêntico.
// Rótulo é remap.<chave>: tp guarda só o sufixo (enxugar JS).
const CAMERA_RANGES = [
  ["mouseSensitivity", 0.2, 2, 0.05],
  ["gamepadSensitivity", 0.2, 2, 0.05],
  ["deadzone", 0.05, 0.4, 0.01],
] as const
const CAMERA_CHECKS = ["invertMouseY", "invertGamepadY"] as const

export function InputRemapPanel({
  locale,
  onClose,
}: {
  locale?: Locale
  onClose: () => void
}) {
  const tp = translator(locale, "remap")
  const label = (setName: string, actionName: string) =>
    actionLabel(setName, actionName, locale)
  const [view, setView] = useNull<InputSettingsView>()
  const [loaded, setLoaded] = useFlag()
  const [error, setError] = useNull<string>()
  const [receipt, setReceipt] = useNull<string>()
  const [capture, setCapture] = useNull<Capture>()
  // Alvo da última captura/desvínculo/reset: abrir a captura
  // desabilita o botão focado (foco cai no corpo) e
  // desvincular/resetar desmonta o botão clicado — sem guardar
  // o alvo, nada devolvia o foco ao vínculo ao terminar.
  const [returned, setReturned] = useNull<Capture>()
  const captureRef = useNullRef<Capture>()
  captureRef.current = capture
  const hasBridge = isSet(inputDesktopBridge())
  const capturing = isSet(capture)
  const captureDevice = capture?.device

  useEffect(() => {
    let alive = true
    void loadInputSettings(undefined, locale).then(outcome => {
      if (!alive) return
      setView(outcome.view)
      setError(outcome.error)
      setLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [locale])

  // Desfecho da ponte uma vez só (enxugar JS): vista nova ou erro.
  // Recibo só no sucesso e só quando a ação pede um (restaurar
  // conjunto/todos): as demais aposentam o recibo anterior.
  const applyOutcome = (
    { view, error }: { view: InputSettingsView | null; error: string | null },
    done?: string,
  ) => {
    if (view) setView(view)
    setError(error)
    setReceipt(error ? null : done ?? null)
  }

  const finishCapture = useCallback(
    (value: string | number | null) => {
      const current = captureRef.current
      setCapture(null)
      setInputCaptureActive(false)
      if (current && isSet(value))
        void applyInputBinding(
          current.setName,
          current.actionName,
          current.device,
          value,
          undefined,
          locale,
        ).then(applyOutcome)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  )

  // Engolir evento, ouvir na captura e cancelar: uma vez só
  // (enxugar JS), como nos demais painéis.
  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  const on = (type: string, handler: (event: never) => void) =>
    listen(window, type, handler, true)
  const cancel = () => finishCapture(null)

  const startCapture = (setName: string, actionName: string, device: InputDevice) => {
    setError(null)
    setReceipt(null)
    const target = { setName, actionName, device }
    setReturned(target)
    setCapture(target)
    setInputCaptureActive(true)
  }

  // Captura de teclado/mouse: Esc cancela; qualquer outra tecla (ou
  // clique) vira o binding candidato — o desktop valida. Sem apertar
  // nada, expira como a de gamepad (saída p/ quem só tem controle).
  useEffect(() => {
    if (captureDevice !== KEYBOARD) return
    const onKey = (event: KeyboardEvent) => {
      swallow(event)
      finishCapture(event.code === "Escape" ? null : event.code)
    }
    const onMouse = (event: MouseEvent) => {
      // Clique direito/meio são bindings válidos: sem isto o navegador
      // abria menu de contexto/autoscroll por cima do painel.
      swallow(event)
      const code = MOUSE_CODES[event.button]
      if (code) finishCapture(code)
    }
    const onContextMenu = (event: Event) => event.preventDefault()
    const timer = setTimeout(cancel, CAPTURE_MS)
    return cleanupAll(on(KEYDOWN, onKey), on("mousedown", onMouse), on("contextmenu", onContextMenu), () => clearTimeout(timer))
  }, [capture, finishCapture])

  // Captura de gamepad: primeiro botão recém-apertado vira o binding.
  // Esc no teclado cancela; sem apertar nada, expira em 10 s.
  useEffect(() => {
    if (captureDevice !== GAMEPAD) return
    let frame = 0
    let baseline: boolean[] | null = null
    const deadline = nowMs() + CAPTURE_MS
    const poll = () => {
      const pad = pickGamepad(navigator.getGamepads?.() ?? [])
      const pressed = pad ? map(pad.buttons, b => b.pressed) : []
      if (!isSet(baseline)) baseline = pressed
      else {
        const index = pressed.findIndex((down, i) => down && !baseline![i])
        if (index >= 0) {
          finishCapture(index)
          return
        }
      }
      if (nowMs() > deadline) return cancel()
      frame = requestAnimationFrame(poll)
    }
    frame = requestAnimationFrame(poll)
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        swallow(event)
        cancel()
      }
    }
    const off = on(KEYDOWN, onKey)
    return () => {
      cancelAnimationFrame(frame)
      off()
    }
  }, [capture, finishCapture])

  useEffect(
    () => () => setInputCaptureActive(false),
    [],
  )

  // Limpa o recibo antes da ponte: repetir o mesmo reset volta
  // a anunciar (texto igual na live region não anuncia de novo).
  const settle = (outcome: ReturnType<typeof applyInputBinding>, done?: string) => {
    setReceipt(null)
    void outcome.then(result => applyOutcome(result, done))
  }
  const unbind = (setName: string, actionName: string, device: InputDevice) => {
    setReturned({ setName, actionName, device })
    settle(applyInputBinding(setName, actionName, device, null, undefined, locale))
  }
  const reset = (setName?: string, actionName?: string) => {
    // Reset de uma ação desmonta o botão "padrão" clicado: o
    // foco volta ao vínculo de teclado da mesma linha. Reset de
    // conjunto/todos mantém o botão clicado montado.
    if (setName && actionName)
      setReturned({ setName, actionName, device: KEYBOARD })
    // Conjunto/todos mantêm o botão clicado focado e só apagam
    // as marcas "remapeado": sem recibo, restaurar vários
    // vínculos de uma vez era silencioso p/ leitor de tela.
    // Uma ação já anuncia pelo foco que volta ao vínculo.
    settle(
      resetInputBindings(setName, actionName, undefined, locale),
      actionName
        ? undefined
        : setName
          ? t(locale, "remapReceipt.set", { set: inputSetLabel(setName, locale) })
          : t(locale, "remapReceipt.all"),
    )
  }
  const camera = (partial: Parameters<typeof applyCameraSettings>[0]) => {
    if (view) setView({ ...view, camera: { ...view.camera, ...partial } })
    settle(applyCameraSettings(partial, undefined, locale))
  }

  // Captura desabilita o painel inteiro (vínculos, câmera e
  // Voltar): clique na captura de teclado virava binding
  // MouseLeft e ainda acionava o controle clicado.
  return (
    <PanelShell prefix="remap" locale={locale} onClose={onClose} backAutoFocus={!view} backDisabled={capturing}>
        {!hasBridge
          ? <CardNote>{tp("webNote")}</CardNote>
          : !loaded && <CardNote>{tp("loading")}</CardNote>}
        <Feedback>{error}</Feedback>
        <Feedback className="remap-capture" role={STATUS}>
          {capture && tp(
            captureDevice === KEYBOARD ? "captureKeyboard" : "captureGamepad",
            { action: label(capture.setName, capture.actionName) },
          )}
        </Feedback>
        {view && <>
          {map(entries(view.effective), ([setName, actions]) => (
            <div key={setName} className="remap-set">
              <div className="remap-set-head">
                <SettingsSubtitle>{inputSetLabel(setName, locale)}</SettingsSubtitle>
                {/* Nome próprio: "Restaurar conjunto" repete por
                    conjunto e "padrão" por linha — sem o contexto
                    no nome, navegar por botões não diz o alvo. */}
                <RemapButton small ariaLabel={`${tp("resetSet")}: ${inputSetLabel(setName, locale)}`} onClick={() => reset(setName)} disabled={capturing}>
                  {tp("resetSet")}
                </RemapButton>
              </div>
              {map(entries(actions), ([actionName, binding]) => {
                const capturingHere =
                  capture?.setName === setName && capture.actionName === actionName
                const name = label(setName, actionName)
                return (
                  <div key={actionName} className="remap-row">
                    <span className="remap-action">
                      {name}
                      {binding.remapped && (
                        <span className="remap-tag">{tp("remapped")}</span>
                      )}
                    </span>
                    <span className="remap-bindings">
                      {/* Teclado/gamepad em tabela (enxugar JS): mesma
                          ordem e DOM; presença do teclado é string
                          não vazia, a do gamepad aceita botão 0. */}
                      {map([
                        [KEYBOARD, binding.keyboardLabel, !!binding.keyboard, "keyAria", "noKey", "removeKey"],
                        [GAMEPAD, binding.gamepadLabel?.deck, isSet(binding.gamepadButton), "buttonAria", "noButton", "removeButton"],
                      ] as const, ([device, boundLabel, present, aria, noLabel, remove]) => {
                        // Foco de volta: a chave muda só quando a
                        // captura acaba (ou o desvínculo/reset
                        // desmonta o botão clicado) — o vínculo
                        // remonta com autoFocus e recebe o foco;
                        // re-render seguinte não rouba de novo.
                        const focusBack = !capturing &&
                          returned?.setName === setName &&
                          returned.actionName === actionName &&
                          returned.device === device
                        return [
                        <RemapButton
                          key={focusBack ? `${device}-back` : device}
                          autoFocus={focusBack}
                          ariaLabel={tp(aria, { action: name, label: boundLabel ?? tp(noLabel) })}
                          onClick={() => startCapture(setName, actionName, device)}
                          disabled={capturing}
                        >
                          {capturingHere && captureDevice === device
                            ? "…"
                            : (boundLabel ?? "—")}
                        </RemapButton>,
                        present && (
                          <RemapButton key={`${device}-remove`} small ariaLabel={tp(remove, { action: name })} onClick={() => unbind(setName, actionName, device)} disabled={capturing}>
                            ×
                          </RemapButton>
                        ),
                        ]
                      })}
                      {binding.remapped && (
                        <RemapButton small ariaLabel={`${tp("default")}: ${name}`} onClick={() => reset(setName, actionName)} disabled={capturing}>
                          {tp("default")}
                        </RemapButton>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
            <SettingsSubtitle>{tp("camera")}</SettingsSubtitle>
            {map(CAMERA_RANGES, ([key, min, max, step]) => (
              <SettingsRange
                key={key}
                label={tp(key, { value: formatNumber(locale, view.camera[key], 2, 2) })}
                min={min}
                max={max}
                step={step}
                value={view.camera[key]}
                disabled={capturing}
                onChange={value => camera({ [key]: value })}
              />
            ))}
            {map(CAMERA_CHECKS, key => (
              <SettingsCheck
                key={key}
                checked={view.camera[key]}
                disabled={capturing}
                onChange={value => camera({ [key]: value })}
              >
                {tp(key)}
              </SettingsCheck>
            ))}
            <MenuItem onClick={() => reset()} disabled={capturing}>
              {tp("resetAll")}
            </MenuItem>
        </>}
        {/* Recibo da restauração montado vazio, no fim do painel
            (perto do restaurar todos): anuncia quando o texto
            chega; vazio sai do fluxo pelo CSS. */}
        <Feedback className="remap-receipt" role={STATUS}>{receipt}</Feedback>
    </PanelShell>
  )
}
