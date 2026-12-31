/** Escolha da voz nativa de cada curso. Funções puras sobre a lista do aparelho, fáceis de testar. */
import type { Lang } from '../content/schema'

/** Locales preferidos de cada curso, do melhor para o pior. */
export const PREFERRED: Record<Lang, string[]> = {
  en: ['en-US', 'en-GB'],
  es: ['es-ES', 'es-MX', 'es-US'],
  fr: ['fr-FR', 'fr-CA'],
  it: ['it-IT'],
  pt: ['pt-BR', 'pt-PT'],
}

export type Voice = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'voiceURI' | 'localService'>

export const isNovelty = (v: Voice) => NOVELTY.test(`${v.name} ${v.voiceURI}`)
const tag = (v: Voice) => v.lang.replace('_', '-').toLowerCase()
const GOOD = /natural|neural|premium|enhanced|aprimorad|mejorad|améliorée/i
/** Vozes de brincadeira e robóticas da Apple: existem em vários idiomas, mas não servem para pronúncia. */
const NOVELTY = /eloquence|\b(albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i

/**
 * Vozes do idioma, da melhor para a pior: locale da lista, nome "natural/premium",
 * ordem dos locales e, por fim, voz instalada no aparelho.
 */
export function rankVoices<V extends Voice>(all: V[], lang: Lang, online = true): V[] {
  const rank = (v: V) => {
    const at = PREFERRED[lang].findIndex((l) => l.toLowerCase() === tag(v))
    return [isNovelty(v) ? 1 : 0, !online && !v.localService ? 1 : 0, at < 0 ? 1 : 0, GOOD.test(`${v.name} ${v.voiceURI}`) ? 0 : 1, at < 0 ? 99 : at, v.localService ? 0 : 1]
  }
  const sorted = all
    .filter((v) => tag(v) === lang || tag(v).startsWith(`${lang}-`))
    .map((v, i) => ({ v, key: [...rank(v), i] }))
    .sort((a, b) => { const i = a.key.findIndex((x, n) => x !== b.key[n]); return i < 0 ? 0 : a.key[i]! - b.key[i]! })
    .map((x) => x.v)
  // O iPhone lista a mesma voz duas vezes: fica só a melhor de cada nome + locale.
  return sorted.filter((v, i) => sorted.findIndex((o) => same(o, v)) === i)
}
const same = (a: Voice, b: Voice) => a.name === b.name && tag(a) === tag(b)

/** A voz escolhida pelo aluno, se ainda existir; senão, a melhor. */
export function chooseVoice<V extends Voice>(all: V[], lang: Lang, preferred?: string, online = true): V | undefined {
  const ranked = rankVoices(all, lang, online)
  // A preferência salva pode apontar para a cópia descartada: vale o nome + locale.
  const saved = all.find((v) => v.voiceURI === preferred)
  return ranked.find((v) => saved && same(v, saved) && (online || v.localService)) ?? ranked[0]
}

/** Frases longas viram trechos: o Chrome corta falas compridas no meio. */
export function chunks(text: string, max = 160): string[] {
  const pieces = (s: string, sep: RegExp): string[] => (s.length <= max ? [s] : s.split(sep))
  const parts = pieces(text.trim(), /(?<=[.!?…])\s+/)
    .flatMap((s) => pieces(s, /(?<=[,;:])\s+/))
    .flatMap((s) => pieces(s, /\s+/))
  // Junta vizinhos enquanto couberem, para as pausas ficarem naturais.
  return parts.reduce<string[]>((out, p) => {
    const last = out.at(-1)
    if (last !== undefined && last.length + 1 + p.length <= max) out[out.length - 1] = `${last} ${p}`
    else if (p) out.push(p)
    return out
  }, [])
}
