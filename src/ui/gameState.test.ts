import { describe, expect, it } from "vitest"
import {
  DEFAULT_SETTINGS,
  SAVE_KEY,
  SETTINGS_KEY,
  activeSave,
  loadSave,
  loadSaveSlots,
  loadSettings,
  newSave,
  parseSave,
  parseSaveSlots,
  renameSlot,
  slotIdAt,
  slotIndexOf,
  upsertSlot,
  parseSettings,
  qualityDpr,
  storeSave,
  storeSaveSlots,
  storeSettings,
  type KeyValueStorage,
} from "./gameState"

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: key => void data.delete(key),
  }
}

describe("save", () => {
  it("novo save nasce fechado na entrada, com schema e data", () => {
    const save = newSave(new Date("2026-12-15T00:00:00.000Z"))
    expect(save).toEqual({
      schemaVersion: 2,
      slotId: "slot-1",
      name: "Slot 1",
      savedAt: "2026-12-15T00:00:00.000Z",
      doorOpen: false,
      birds: false,
      gameplay: null,
    })
  })

  it("roundtrip store/load preserva porta e ponto de exploração", () => {
    const storage = memoryStorage()
    storeSave({ ...newSave(), doorOpen: true, birds: true }, storage)
    const loaded = loadSave(storage)
    expect(loaded?.doorOpen).toBe(true)
    expect(loaded?.birds).toBe(true)
    expect(storage.data.has(SAVE_KEY)).toBe(true)
  })

  it("sem save, corrompido ou de versão futura => null (oferece novo jogo)", () => {
    const storage = memoryStorage()
    expect(loadSave(storage)).toBeNull()
    storage.setItem(SAVE_KEY, "{não é json")
    expect(loadSave(storage)).toBeNull()
    expect(parseSave({ schemaVersion: 99, savedAt: "2026-12-15T00:00:00Z", doorOpen: true, birds: false })).toBeNull()
    expect(parseSave({ schemaVersion: 1, savedAt: "ontem", doorOpen: true, birds: false })).toBeNull()
    expect(parseSave({ schemaVersion: 1, savedAt: "2026-12-15T00:00:00Z", doorOpen: "sim", birds: false })).toBeNull()
    expect(parseSave({ schemaVersion: 2, slots: "não é lista" })).toBeNull()
    expect(parseSave(null)).toBeNull()
  })
})

describe("slots nomeados (schema v2)", () => {
  it("migra save v1 para o slot 1 e regrava como v2", () => {
    const storage = memoryStorage()
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        savedAt: "2026-12-14T23:00:00.000Z",
        doorOpen: true,
        birds: true,
      }),
    )
    const slots = loadSaveSlots(storage)
    expect(slots.activeSlotId).toBe("slot-1")
    expect(activeSave(slots)).toMatchObject({
      schemaVersion: 2,
      slotId: "slot-1",
      name: "Slot 1",
      doorOpen: true,
      birds: true,
      gameplay: null,
    })
    // A próxima gravação já sai no formato v2, na mesma chave.
    storeSave({ ...activeSave(slots)!, doorOpen: false }, storage)
    const raw = JSON.parse(storage.data.get(SAVE_KEY)!)
    expect(raw.schemaVersion).toBe(2)
    expect(raw.slots).toHaveLength(1)
    expect(loadSave(storage)?.doorOpen).toBe(false)
  })

  it("slots coexistem: gravar um não apaga o outro; ativo é o último gravado", () => {
    const storage = memoryStorage()
    storeSave({ ...newSave(new Date(), 0, "Família"), doorOpen: true }, storage)
    storeSave({ ...newSave(new Date(), 1, "Construção"), birds: true }, storage)
    const slots = loadSaveSlots(storage)
    expect(slots.slots.map(slot => slot.name)).toEqual(["Família", "Construção"])
    expect(slots.activeSlotId).toBe("slot-2")
    expect(activeSave(slots)?.birds).toBe(true)
    // Trocar o ativo persiste sem tocar nos saves.
    storeSaveSlots({ ...slots, activeSlotId: "slot-1" }, storage)
    expect(loadSave(storage)?.name).toBe("Família")
    // Selecionar um slot ainda vazio também persiste: reabrir não
    // pode voltar sozinho para o primeiro slot com save (Agente 3).
    storeSaveSlots({ ...slots, activeSlotId: "slot-3" }, storage)
    const reopened = loadSaveSlots(storage)
    expect(reopened.activeSlotId).toBe("slot-3")
    expect(activeSave(reopened)).toBeNull()
  })

  it("índice do slot é o do id, não a posição; fusão ordena e ativa", () => {
    expect([0, 1, 2].map(index => slotIndexOf(slotIdAt(index)))).toEqual([0, 1, 2])
    expect(slotIndexOf("fora-do-padrao")).toBe(0)
    const storage = memoryStorage()
    storeSave(newSave(new Date(), 2, "Terceiro"), storage)
    const merged = upsertSlot(loadSaveSlots(storage), newSave(new Date(), 0, "Primeiro"))
    expect(merged.slots.map(slot => slot.slotId)).toEqual(["slot-1", "slot-3"])
    expect(merged.activeSlotId).toBe("slot-1")
  })

  it("renomear apara/limita o nome e não cria slot fantasma", () => {
    const storage = memoryStorage()
    storeSave(newSave(new Date(), 2), storage)
    const renamed = renameSlot(loadSaveSlots(storage), "slot-3", "  Arca da família inteira mesmo  ")
    expect(renamed.slots[0].name).toBe("Arca da família inteira")
    expect(renameSlot(renamed, "slot-1", "Fantasma").slots).toHaveLength(1)
    expect(renameSlot(renamed, "slot-3", "   ").slots[0].name).toBe("Slot 3")
  })

  it("slot corrompido é descartado sem apagar os válidos; gameplay opaco passa", () => {
    const parsed = parseSaveSlots({
      schemaVersion: 2,
      activeSlotId: "slot-9",
      slots: [
        { schemaVersion: 2, slotId: "slot-1", name: "Ok", savedAt: "2026-12-15T00:00:00Z", doorOpen: false, birds: false, gameplay: "{\"saveVersion\":1}" },
        { schemaVersion: 2, slotId: "slot-2", name: "Ruim", savedAt: "ontem", doorOpen: false, birds: false, gameplay: null },
        { schemaVersion: 2, slotId: "slot-4", name: "Fora", savedAt: "2026-12-15T00:00:00Z", doorOpen: false, birds: false, gameplay: null },
      ],
    })
    expect(parsed.slots.map(slot => slot.slotId)).toEqual(["slot-1"])
    expect(parsed.activeSlotId).toBe("slot-1")
    expect(parsed.slots[0].gameplay).toContain("saveVersion")
  })
})

describe("configurações", () => {
  it("padrão quando não há nada gravado", () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS)
  })

  it("roundtrip e clamp de sensibilidade/volume", () => {
    const storage = memoryStorage()
    storeSettings({ ...DEFAULT_SETTINGS, quality: "media", sensitivity: 9, volume: -1 }, storage)
    expect(storage.data.has(SETTINGS_KEY)).toBe(true)
    // O clamp acontece na leitura: valor fora da faixa nunca chega ao jogo.
    expect(loadSettings(storage)).toEqual({
      ...DEFAULT_SETTINGS,
      quality: "media",
      sensitivity: 2,
      volume: 0,
    })
  })

  it("campos inválidos voltam ao padrão sem descartar os válidos", () => {
    expect(parseSettings({ schemaVersion: 1, quality: "ultra", sensitivity: "rápida", volume: 0.5 })).toEqual({
      ...DEFAULT_SETTINGS,
      volume: 0.5,
    })
    expect(parseSettings({ schemaVersion: 2, quality: "baixa" })).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings("lixo")).toEqual(DEFAULT_SETTINGS)
  })

  it("modo construção nasce desligado; ligado persiste; antigo/inválido desliga", () => {
    expect(DEFAULT_SETTINGS.constructionMode).toBe(false)

    const storage = memoryStorage()
    storeSettings({ ...DEFAULT_SETTINGS, constructionMode: true }, storage)
    expect(loadSettings(storage).constructionMode).toBe(true)

    // Settings de antes da rodada 9 (sem o campo) e valor inválido leem
    // desligado: o padrão arca finalizada não muda por acidente.
    const old = parseSettings({ schemaVersion: 1, quality: "media" })
    expect(old.constructionMode).toBe(false)
    expect(
      parseSettings({ schemaVersion: 1, constructionMode: "sim" }).constructionMode,
    ).toBe(false)
  })

  it("qualidade mapeia DPR crescente", () => {
    expect(qualityDpr("baixa")).toEqual([1, 1])
    expect(qualityDpr("media")[1]).toBeGreaterThan(qualityDpr("baixa")[1])
    expect(qualityDpr("alta")[1]).toBeGreaterThan(qualityDpr("media")[1])
  })
})

describe("falha de gravação do save (Agente 3)", () => {
  it("storage que recusa (cota/privado) reporta false; sucesso, true", () => {
    // Gravar nunca lançava e ninguém ficava sabendo: "Salvar e
    // voltar ao título" parecia salvar e o progresso se perdia
    // ao fechar. Quem grava agora recebe o desfecho p/ avisar;
    // o valor devolvido segue o da sessão, sem travar o jogo.
    const refusing: KeyValueStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("quota") },
      removeItem: () => {},
    }
    const results: boolean[] = []
    const stamped = storeSave(newSave(), refusing, ok => results.push(ok))
    expect(results).toEqual([false])
    expect(stamped.slotId).toBe("slot-1")
    expect(loadSave(refusing)).toBeNull()

    storeSave(newSave(), memoryStorage(), ok => results.push(ok))
    storeSave(newSave(), null, ok => results.push(ok))
    expect(results).toEqual([false, true, false])
    // Ajustes seguem a mesma régua: mudar idioma/qualidade/volume
    // parecia gravar e voltava ao padrão ao fechar, em silêncio.
    storeSettings(DEFAULT_SETTINGS, refusing, ok => results.push(ok))
    storeSettings(DEFAULT_SETTINGS, memoryStorage(), ok => results.push(ok))
    expect(results).toEqual([false, true, false, false, true])
  })
})
