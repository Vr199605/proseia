import type { Lang } from '../content/schema'
import { expand } from './patterns'

export type TextStatus = 'correct' | 'accent' | 'apostrophe' | 'wrong'
export interface TextResult {
  status: TextStatus
  /** Resposta certa mais parecida com o que o aluno escreveu. */
  best: string
}
type AnswerLang = Lang

/** No pretérito espanhol o acento separa tempo e pessoa: compro e compró, llegue e llegué. */
const PRETERITE_PAIRS: string[][] = 'habl compr trabaj estudi tom visit cocin viaj llam qued esper llev pas cen desayun mir escuch camin bail cant gan regres entr dej prepar descans limpi cambi mand encontr empez termin ayud'
  .split(' ')
  // -ara/-ará separa o imperfeito do subjuntivo ("que esperara") do futuro ("esperará").
  .flatMap((r) => [[`${r}o`, `${r}ó`], [`${r}e`, `${r}é`], [`${r}ara`, `${r}ará`]])
  .concat([['llego', 'llegó'], ['llegue', 'llegué'], ['jugo', 'jugó'], ['saque', 'saqué'], ['busque', 'busqué'], ['pague', 'pagué']])

/** Palavras em que o acento muda o sentido. Trocar uma pela outra é erro, não descuido. */
const MEANING_PAIRS: Record<Lang, string[][]> = {
  en: [],
  pt: [['e', 'é'], ['esta', 'está'], ['a', 'à', 'á'], ['as', 'às'], ['avo', 'avó', 'avô'], ['pais', 'país'], ['por', 'pôr'], ['da', 'dá'], ['de', 'dê'], ['so', 'só'], ['nos', 'nós'], ['secretaria', 'secretária'], ['sabia', 'sábia', 'sabiá'], ['coco', 'cocô'], ['pode', 'pôde'], ['tem', 'têm'], ['que', 'quê'], ['porque', 'porquê'], ['vem', 'vêm'], ['forro', 'forró']],
  // Que, como, donde e afins ficam de fora: sem o acento, a pergunta continua clara.
  es: [['el', 'él'], ['tu', 'tú'], ['mi', 'mí'], ['si', 'sí'], ['se', 'sé'], ['te', 'té'], ['de', 'dé'], ['mas', 'más'], ['esta', 'está', 'ésta'], ['ano', 'año'], ['anos', 'años'], ['papa', 'papá'], ['hablo', 'habló'], ['este', 'esté'], ['estes', 'estés'], ...PRETERITE_PAIRS],
  it: [['e', 'è'], ['da', 'dà'], ['la', 'là'], ['li', 'lì'], ['si', 'sì'], ['ne', 'né'], ['te', 'tè'], ['se', 'sé'], ['pero', 'però'], ['papa', 'papà'], ['meta', 'metà'], ['parlo', 'parlò']],
  fr: [['a', 'à'], ['ou', 'où'], ['la', 'là'], ['du', 'dû'], ['sur', 'sûr'], ['des', 'dès'], ['mur', 'mûr'], ['parle', 'parlé'], ['mange', 'mangé'], ['peche', 'pêche', 'péché']],
}

const PARTICIPLES = "been|had|gone|done|seen|eaten|taken|given|written|driven|broken|stolen|chosen|forgotten|gotten|got|lost|left|met|made|bought|brought|thought|caught|taught|told|said|heard|found|felt|kept|slept|spent|sent|sold|paid|known|grown|flown|begun|drunk|fallen|worn|won|better"
const HAD = new RegExp(`\\b(i|you|he|she|it|we|they|there)'d (?=(?:(?:just|already|never|ever|always|only|not|also|even) )?(?:${PARTICIPLES}|\\w{2,}ed)\\b)`, 'g')

/** Formas equivalentes, reduzidas à forma longa. */
const EQUIVALENTS: Record<Lang, [RegExp, string][]> = {
  en: [
    [/\b(can't|cannot)\b/g, 'can not'],
    [/\bwon't\b/g, 'will not'],
    [/\b(\w+)n't\b/g, '$1 not'],
    [/\bi'm\b/g, 'i am'],
    [/\b(you|we|they)'re\b/g, '$1 are'],
    [/\b(i|you|we|they)'ve\b/g, '$1 have'],
    [/\b(i|you|he|she|it|we|they)'ll\b/g, '$1 will'],
    [/\blet's\b/g, 'let us'],
    // Antes de been, had e got, o 's só pode ser "has".
    [/\b(he|she|it|that|there|what|where|who|how|when)'s (?=(?:(?:just|already|never|ever|always|only) )?(?:been|had|got|gotten)\b)/g, '$1 has '],
    // Só palavras em que 's é "is". Em "Ana's book" o 's é posse e fica como está.
    [/\b(he|she|it|that|there|here|what|where|who|how|when|name)'s\b/g, '$1 is'],
    [/\b(i|you|he|she|we|they)'d like\b/g, '$1 would like'],
    [/\b(should|could|would|might|must|may|will|not)'ve\b/g, '$1 have'],
    [/\b(that|there|this|who|what)'ll\b/g, '$1 will'],
    // Antes de particípio, 'd é "had". Nos outros casos, é "would".
    [HAD, '$1 had '],
    [/\b(i|you|he|she|it|we|they|there)'d\b/g, '$1 would'],
    [/\bok\b/g, 'okay'],
    // Grafia britânica e americana valem igual.
    [/\bcolour/g, 'color'], [/\bfavourite/g, 'favorite'], [/\bneighbour/g, 'neighbor'], [/\bmum\b/g, 'mom'], [/\bcentre\b/g, 'center'],
    [/\btheatre\b/g, 'theater'], [/\b(travel|cancel)l(ed|ing|er|ers)\b/g, '$1$2'], [/\b(organ|real|apolog|recogn)is(e|es|ed|ing)\b/g, '$1iz$2'], [/\bgrey\b/g, 'gray'], [/\bpyjamas\b/g, 'pajamas'],
  ],
  pt: [
    // \b não reconhece letra acentuada, por isso os limites são por espaço.
    [/(?<!\S)tô(?!\S)/g, 'estou'], [/(?<!\S)tá(?!\S)/g, 'está'],
    [/(?<!\S)cê(?!\S)/g, 'você'], [/(?<!\S)pra(?!\S)/g, 'para'], [/(?<!\S)pro(?!\S)/g, 'para o'],
  ],
  es: [], it: [], fr: [],
}

/** Inglês digitado sem apóstrofo. Só formas que não são outra palavra ("its", "were" e "well" ficam de fora). */
const NO_APOSTROPHE: Record<string, string> = {
  im: "i'm", youre: "you're", hes: "he's", shes: "she's", theyre: "they're", whats: "what's", wheres: "where's",
  whos: "who's", isnt: "isn't", arent: "aren't", dont: "don't", doesnt: "doesn't", didnt: "didn't", wasnt: "wasn't",
  werent: "weren't", thats: "that's", ive: "i've", youve: "you've", cant: "can't", hows: "how's",
}

/** Sem o apóstrofo, viram outra palavra: "l'a" e "la", "c'e" e "ce". */
const OTHER_WORDS = { fr: ['la', 'ma', 'ta', 'sa', 'mes', 'tes', 'ses', 'ces', 'des', 'les', 'dit', 'lune', 'lui'], it: ['ce', 'la', 'luna', 'loro', 'lira', 'dai', 'nelle', 'dove', 'ora'] }

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')

/** Minúsculas, sem pontuação e sem espaços extras. Apóstrofo interno fica, porque pode mudar a palavra. */
export function normalize(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}'\s]/gu, ' ')
    .replace(/(^|\s)'+|'+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function canonical(input: string, lang: AnswerLang): string {
  let s = normalize(input)
  for (const [re, to] of EQUIVALENTS[lang]) s = s.replace(re, to)
  return s
}

/** Verdadeiro se alguma troca de acento transformou uma palavra em outra. */
function accentChangesMeaning(given: string, expected: string, lang: AnswerLang): boolean {
  const g = given.split(' ')
  const e = expected.split(' ')
  const pairs = MEANING_PAIRS[lang]
  return g.some((w, i) => w !== e[i] && pairs.some((set) => set.includes(w) && set.includes(e[i]!)))
}

export function gradeText(input: string, accepted: string[], lang: AnswerLang): TextResult {
  const all = accepted.flatMap(expand)
  const given = canonical(input, lang)
  const best = closest(given, all, lang)
  if (!given) return { status: 'wrong', best }

  for (const a of all) if (canonical(a, lang) === given) return { status: 'correct', best: a }

  for (const a of all) {
    const c = canonical(a, lang)
    if (fold(c) === fold(given) && !accentChangesMeaning(given, c, lang)) return { status: 'accent', best: a }
  }

  if (lang === 'en') {
    const fixed = normalize(input).split(' ').map((w) => NO_APOSTROPHE[w] ?? w).join(' ')
    for (const a of all) if (canonical(a, lang) === canonical(fixed, lang)) return { status: 'apostrophe', best: a }
  }
  // Francês e italiano: "j appelle" ou "jappelle" no lugar de "j'appelle".
  if (lang === 'fr' || lang === 'it') {
    const raw = fold(given)
    for (const a of all) {
      const c = fold(canonical(a, lang))
      if (!c.includes("'") || accentChangesMeaning(given, canonical(a, lang), lang)) continue
      const joins = c.split(' ').filter((w) => w.includes("'")).map((w) => w.replace(/'/g, ''))
      if (joins.some((w) => OTHER_WORDS[lang].includes(w))) continue
      if (c.replace(/'/g, '') === raw || c.replace(/'/g, ' ') === raw) return { status: 'apostrophe', best: a }
    }
  }
  return { status: 'wrong', best }
}

/** Posições das palavras de `b` presentes em `a`, na ordem (maior subsequência comum). */
function commonWords(a: string[], b: string[]): Set<number> {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!)
  const hit = new Set<number>()
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) { hit.add(j); i++; j++ } else if (t[i + 1]![j]! >= t[i]![j + 1]!) i++
    else j++
  }
  return hit
}

export function similarity(input: string, target: string, lang: Lang): number {
  const a = spokenWords(input, lang)
  const b = spokenWords(target, lang)
  if (!a.length || !b.length) return 0
  return commonWords(a, b).size / Math.max(a.length, b.length)
}

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/** O reconhecimento de voz costuma devolver números em algarismos ("555"). */
function spokenWords(s: string, lang: Lang): string[] {
  let c = fold(canonical(s, lang))
  if (lang === 'en') c = c.replace(/\b10\b/g, 'ten').replace(/\d/g, (d) => ` ${DIGITS[Number(d)]} `)
  return c.split(/\s+/).filter(Boolean)
}

function closest(given: string, all: string[], lang: AnswerLang): string {
  const g = given.split(' ')
  let best = all[0]!
  let top = -1
  for (const a of all) {
    const w = canonical(a, lang).split(' ')
    const score = commonWords(g, w).size / Math.max(g.length, w.length)
    if (score > top + 1e-9) { top = score; best = a }
  }
  return best
}

/** Separa a resposta certa em palavras, marcando as que faltaram ou saíram diferentes. */
export function diffWords(input: string, answer: string): { word: string; missed: boolean }[] {
  const words = answer.split(/\s+/)
  const hit = commonWords(normalize(input).split(' '), words.map(normalize))
  return words.map((word, i) => ({ word, missed: !hit.has(i) }))
}
