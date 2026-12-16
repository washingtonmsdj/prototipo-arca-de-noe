# Sincronia do códice — documento × jogo

Rodada 15 (frente 9, base bíblica). Auditoria de sincronia entre
[CODICE.md](CODICE.md) (fonte) e `src/ui/codexData.ts` (gerado, lane da
frente 6). Nenhuma decisão do dono é tomada aqui; é lista de regeneração.

## Estado conferido

- `docs/CODICE.md`: **51 verbetes** (índice e títulos conferem 51 × 51,
  sem duplicado, sem órfão).
- `src/ui/codexData.ts`: **37 verbetes** embutidos.
- Diferença: **14 verbetes** entraram no documento depois da geração e
  ainda não estão no jogo. Nenhum verbete do jogo sumiu do documento
  (zero IDs extras no `codexData.ts`).

## Os 14 que faltam regenerar (para a frente 6)

| ID | Verbete | Categoria | Beat | Origem |
|---|---|---|---|---|
| `oficios-forja` | Bronze na mão, ferro raro | Mundo | 1 | OFICIOS.md (rodada 4) |
| `oficios-casa-e-roupa` | Tenda, barro, lã e linho | Mundo | 1 | OFICIOS.md (rodada 4) |
| `mundo-vale-e-aldeia` | O vale e a aldeia | Mundo | 1 | MUNDO.md (rodada 6) |
| `mundo-rio` | O rio do vale | Mundo | 1 | MUNDO.md (rodada 6) |
| `oficios-carpintaria` | Enxó, cavilha e corda | Mundo | 3 | OFICIOS.md (rodada 4) |
| `mundo-mata-de-gofer` | A mata alta | Mundo | 3 | MUNDO.md (rodada 6) |
| `mundo-estacoes` | Semeadura, colheita, frio e calor | Mundo | 3 | MUNDO.md (rodada 6) |
| `oficios-estoque` | Grão, azeite e jarro selado | Mundo | 7 | OFICIOS.md (rodada 4) |
| `animais-idade` | Adultos ou jovens? | Animais | 8 | BASE-BIBLICA §2.8 (rodada 8) |
| `animais-medo` | Medo e distância | Animais | 18 | DEPOIS-DA-SAIDA.md (rodada 9) |
| `alianca-dieta-e-sangue` | Alimento e limite | Fé e aliança | 18 | DEPOIS-DA-SAIDA.md (rodada 9) |
| `animais-dispersao` | Eles se espalham | Animais | 19 | DEPOIS-DA-SAIDA.md (rodada 9) |
| `mundo-dispersao` | Famílias, línguas e terras | Fé e aliança | 19 | DEPOIS-DA-SAIDA.md (rodada 9) |
| `jogo-modo-livre` | Depois do arco | Jogo | 19 | DEPOIS-DA-SAIDA.md (rodada 9) |

Observações para a regeneração:

- 8 dos 14 são de Mundo e abrem cedo (beats 1–7): sem eles, o códice do
  início do jogo fica mais pobre que o desenho atual.
- 5 abrem nos beats 18–19 (pós-saída): nenhum vaza spoiler se a regra
  "bloqueado = ???" continuar valendo.
- `animais-idade` registra a decisão do dono (adultos jovens; juvenis
  nos grandes) — regenerar sem reescrever a etiqueta I/E.
- Ao regenerar, atualizar junto: o teste da lane de UI que fixa
  "37 verbetes" (`src/ui/codex.test.ts`) e a conquista `codice_completo`
  do desktop, cujo total precisa fechar em 51 (frente 7 já registrou a
  divergência em STEAM.md; nenhum material de loja afirma 51 no jogo
  até a regeneração pousar — PAGINA-STEAM.md já está honesta nisso).

## Referências cruzadas conferidas

Auditoria automática sobre todos os `docs/*.md` nesta rodada:

- **Links entre documentos**: nenhum link `.md` quebrado.
- **IDs de verbete citados fora do CODICE.md**: todos existem no códice
  (nenhuma referência a verbete fantasma).
- **Contagens**: BASE-BIBLICA.md, GLOSSARIO.md e STEAM.md já dizem 51 no
  documento; STEAM.md e PAGINA-STEAM.md distinguem corretamente
  51 no doc × 37 na build. Nenhuma contagem velha (41/45/46) restou nos
  docs.
- **Seções citadas** (`DOC.md §N`): nenhuma aponta para seção inexistente
  além do máximo numerado de cada documento.
- Docs novos das rodadas recentes (DECISOES.md, RESUMO-EXECUTIVO.md,
  GLOSSARIO.md, DEPOIS-DA-SAIDA.md) estão ligados ao restante sem
  referência pendurada.

## Regra daqui em diante

Verbete novo entra primeiro no CODICE.md (índice + título, contagem
conferida) e a regeneração do `codexData.ts` é tarefa da frente 6 na
mesma onda em que o verbete nascer, para a diferença não voltar a
acumular. Este arquivo é o recibo da auditoria; quando os 51 estiverem
embutidos, ele pode ser aposentado.
