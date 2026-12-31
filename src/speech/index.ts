import type { Lang } from '../content/schema'
import { chooseVoice, chunks, PREFERRED } from './voices'

const synth = () => window.speechSynthesis
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

let list: SpeechSynthesisVoice[] = []
let version = 0
let choices: Partial<Record<Lang, string>> = {}
const cache = new Map<string, SpeechSynthesisVoice | undefined>()
const listeners = new Set<() => void>()
function refresh() {
  if (!canSpeak()) return
  list = synth().getVoices()
  cache.clear()
  version++
  listeners.forEach((f) => f())
}
let watching: unknown
/** A lista de vozes chega depois do carregamento, no evento voiceschanged. */
export function voices(): SpeechSynthesisVoice[] {
  if (!canSpeak()) return []
  if (watching !== synth()) { watching = synth(); synth().addEventListener?.('voiceschanged', refresh); refresh() }
  else if (!list.length) list = synth().getVoices()
  return list
}
if (typeof window !== 'undefined') {
  voices()
  window.addEventListener('online', refresh); window.addEventListener('offline', refresh)
  window.addEventListener('pagehide', () => hush())
  // Sair da tela cala a fala. Roda antes de a tela nova montar, então não corta o áudio automático dela.
  window.addEventListener('hashchange', () => hush())
}
export const subscribeVoices = (f: () => void) => { listeners.add(f); voices(); return () => void listeners.delete(f) }
export const voicesVersion = () => version
export function setVoiceChoices(next: Partial<Record<Lang, string>>) { if (next !== choices) { choices = next; cache.clear() } }
export function voiceFor(lang: Lang): SpeechSynthesisVoice | undefined {
  const all = voices()
  if (!all.length) return undefined
  if (!cache.has(lang)) cache.set(lang, chooseVoice(all, lang, choices[lang], navigator.onLine))
  return cache.get(lang)
}
/** Confirma, já com a lista carregada, que o aparelho não tem voz para o idioma. */
export function voiceMissing(lang: Lang): Promise<boolean> {
  if (!canSpeak()) return Promise.resolve(true)
  if (voices().length) return Promise.resolve(!voiceFor(lang))
  return new Promise((resolve) => setTimeout(() => resolve(!voiceFor(lang)), 2000))
}

export type AudioNotice = { kind: 'voice'; lang: Lang } | { kind: 'unsupported' } | { kind: 'failed' }
let onNotice: ((n: AudioNotice) => void) | null = null
export const watchNotices = (f: (n: AudioNotice) => void) => { onNotice = f; return () => { if (onNotice === f) onNotice = null } }
export const notify = (n: AudioNotice) => onNotice?.(n)

export const RATE = { normal: 0.95, slow: 0.7 }
/** Arquivo gravado já está no ritmo certo: só o "Devagar" muda a velocidade, sem mudar o tom. */
const FILE_RATE = { normal: 1, slow: 0.75 }

/** Só existe uma fala por vez no app. Isto encerra a atual, seja voz do aparelho ou arquivo. */
let stopCurrent: (() => void) | null = null
export function hush() {
  const stop = stopCurrent
  stopCurrent = null
  stop?.()
  if (canSpeak()) synth().cancel()
}

function speakText(text: string, lang: Lang, slow: boolean): Promise<void> {
  if (!canSpeak()) return Promise.reject(new Error('unsupported'))
  return new Promise((resolve, reject) => {
    const voice = voiceFor(lang)
    let over = false
    let watch: ReturnType<typeof setInterval> | undefined
    // Alguns aparelhos aceitam o pedido e nunca começam a falar.
    const timer = setTimeout(() => done(new Error('silent')), 4000)
    function done(error?: Error) {
      if (over) return
      over = true
      clearTimeout(timer); clearInterval(watch)
      if (stopCurrent === stop) stopCurrent = null
      if (error) { synth().cancel(); reject(error) } else resolve()
    }
    const stop = () => done()
    stopCurrent = stop
    const started = () => {
      clearTimeout(timer)
      // Há navegadores que não avisam o fim. Se a fila esvaziou, acabou.
      let idle = 0
      watch ??= setInterval(() => { idle = synth().speaking === false && synth().pending === false ? idle + 1 : 0; if (idle > 1) done() }, 500)
    }
    // Todos os trechos entram na fila agora, dentro do toque: o iPhone não deixa falar depois.
    const parts = chunks(text)
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part)
      u.lang = voice?.lang.replace('_', '-') ?? PREFERRED[lang][0]!
      if (voice) u.voice = voice
      u.rate = slow ? RATE.slow : RATE.normal
      u.pitch = 1
      u.onstart = started
      u.onend = () => { if (i === parts.length - 1) done() }
      u.onerror = (e) => done(e.error === 'canceled' || e.error === 'interrupted' ? undefined : new Error(e.error))
      synth().speak(u)
    })
  })
}

function playFile(url: string, slow: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url)
    let over = false
    const done = (error?: Error) => {
      if (over) return
      over = true
      if (stopCurrent === stop) stopCurrent = null
      if (error) reject(error); else resolve()
    }
    const stop = () => { audio.pause(); done() }
    stopCurrent = stop
    audio.preservesPitch = true
    audio.defaultPlaybackRate = audio.playbackRate = slow ? FILE_RATE.slow : FILE_RATE.normal
    audio.onended = () => done()
    audio.onerror = () => done(new Error('file'))
    audio.play()?.catch(() => done(new Error('file')))
  })
}

/**
 * Toca o arquivo do item, se houver; senão (ou se ele falhar), usa a voz do aparelho.
 * Resolve quando termina ou é interrompido. Rejeita se não der para tocar.
 */
export function say(text: string, lang: Lang, slow = false, audioUrl?: string): Promise<void> {
  hush()
  if (!audioUrl) return speakText(text, lang, slow)
  return playFile(audioUrl, slow).catch(() => speakText(text, lang, slow))
}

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
  r.lang = PREFERRED[lang][0]!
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
