import type { Lang } from '../content/schema'

const LOCALES: Record<Lang, string> = { en: 'en-US', es: 'es-ES', it: 'it-IT', fr: 'fr-FR', pt: 'pt-BR' }

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

function voiceFor(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang))
  return voices.find((v) => v.lang.replace('_', '-') === LOCALES[lang] && v.localService) ?? voices.find((v) => v.lang.replace('_', '-') === LOCALES[lang]) ?? voices[0]
}

/** Resolve quando termina de falar. Rejeita se o aparelho não conseguir tocar. */
export function say(text: string, lang: Lang, slow = false): Promise<void> {
  if (!canSpeak()) return Promise.reject(new Error('unsupported'))
  speechSynthesis.cancel()
  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = LOCALES[lang]
    const v = voiceFor(lang)
    if (v) u.voice = v
    u.rate = slow ? 0.6 : 0.92
    // Alguns aparelhos aceitam o pedido e nunca começam a falar.
    const timer = setTimeout(() => reject(new Error('silent')), 4000)
    u.onstart = () => clearTimeout(timer)
    u.onend = () => { clearTimeout(timer); resolve() }
    u.onerror = (e) => { clearTimeout(timer); e.error === 'canceled' || e.error === 'interrupted' ? resolve() : reject(new Error(e.error)) }
    speechSynthesis.speak(u)
  })
}
export const hush = () => { if (canSpeak()) speechSynthesis.cancel() }

interface Recognition extends EventTarget {
  lang: string; interimResults: boolean; maxAlternatives: number
  start(): void; stop(): void; abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionClass = new () => Recognition
const recognitionClass = (): RecognitionClass | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export const canRecognize = () => typeof window !== 'undefined' && Boolean(recognitionClass())

export type MicProblem = 'denied' | 'silent' | 'fail'
export interface Recording { stop(): void; abort(): void; result: Promise<{ ok: true; options: string[] } | { ok: false; problem: MicProblem }> }

export function record(lang: Lang): Recording {
  const R = recognitionClass()
  if (!R) return { stop() {}, abort() {}, result: Promise.resolve({ ok: false, problem: 'fail' }) }
  hush()
  const r = new R()
  r.lang = LOCALES[lang]
  r.interimResults = false
  r.maxAlternatives = 3
  const result = new Promise<Awaited<Recording['result']>>((resolve) => {
    r.onresult = (e) => resolve({ ok: true, options: Array.from(e.results[0] ?? [], (a) => a.transcript) })
    r.onerror = (e) => resolve({ ok: false, problem: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'silent' : 'fail' })
    r.onend = () => resolve({ ok: false, problem: 'silent' })
    try { r.start() } catch { resolve({ ok: false, problem: 'fail' }) }
  })
  return { stop: () => r.stop(), abort: () => r.abort(), result }
}
