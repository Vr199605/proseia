import type { Lang } from '../content/schema'
import { chooseVoice, chunks, PREFERRED } from './voices'

const synth = () => window.speechSynthesis
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

let list: SpeechSynthesisVoice[] = []
let version = 0
let choices: Partial<Record<Lang, string>> = {}
const cache = new Map<string, SpeechSynthesisVoice | undefined>()
const listeners = new Set<() => void>()
/** Passado este tempo sem lista, o aparelho não vai mais informar as vozes. */
const VOICES_WAIT = 3000
let gaveUp = false
let poll: ReturnType<typeof setInterval> | undefined
function stopPolling() { clearInterval(poll); poll = undefined }
/** O iPhone não avisa sempre com voiceschanged: perguntamos até a lista chegar. */
function waitForVoices() {
  if (poll !== undefined || gaveUp) return
  const started = Date.now()
  poll = setInterval(() => {
    if (!canSpeak()) return stopPolling()
    if (synth().getVoices().length) return refresh()
    if (Date.now() - started >= VOICES_WAIT) { stopPolling(); gaveUp = true; version++; listeners.forEach((f) => f()) }
  }, 250)
}
export const voicesLoading = () => canSpeak() && !list.length && !gaveUp
function refresh() {
  if (!canSpeak()) return
  const next = synth().getVoices()
  // Uma resposta vazia passageira não apaga a lista que já temos.
  if (!next.length) return
  stopPolling()
  list = next
  cache.clear()
  version++
  listeners.forEach((f) => f())
}
let watching: unknown
/** A lista de vozes chega depois do carregamento, no evento voiceschanged. */
export function voices(): SpeechSynthesisVoice[] {
  if (!canSpeak()) return []
  if (watching !== synth()) { watching = synth(); list = []; gaveUp = false; stopPolling(); synth().addEventListener?.('voiceschanged', refresh); refresh() }
  if (!list.length) { refresh(); if (!list.length) waitForVoices() }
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
let generation = 0
export function hush() {
  generation++
  const stop = stopCurrent
  stopCurrent = null
  stop?.()
  if (canSpeak()) synth().cancel()
}

/** Guarda as falas em andamento: se o navegador as descartar da memória, o aviso de fim não chega. */
let alive: SpeechSynthesisUtterance[] = []
/** Teto folgado de duração, para o botão nunca ficar preso em "tocando". */
export const maxSpeech = (chars: number, rate: number) => 3000 + (chars * 130) / rate

function speakParts(texts: string[], lang: Lang, slow: boolean): Promise<void> {
  if (!canSpeak()) return Promise.reject(new Error('unsupported'))
  return new Promise((resolve, reject) => {
    const voice = voiceFor(lang)
    const rate = slow ? RATE.slow : RATE.normal
    // Todos os trechos entram na fila agora, dentro do toque: o iPhone não deixa falar depois.
    const parts = texts.flatMap((t) => chunks(t))
    let over = false
    let watch: ReturnType<typeof setInterval> | undefined
    let cap: ReturnType<typeof setTimeout> | undefined
    // Alguns aparelhos aceitam o pedido e nunca começam a falar.
    const timer = setTimeout(() => done(new Error('silent')), 4000)
    function done(error?: Error) {
      if (over) return
      over = true
      clearTimeout(timer); clearTimeout(cap); clearInterval(watch)
      if (stopCurrent === stop) { stopCurrent = null; alive = [] }
      if (error) { synth().cancel(); reject(error) } else resolve()
    }
    const stop = () => done()
    stopCurrent = stop
    const started = () => {
      clearTimeout(timer)
      // O iPhone às vezes não avisa o fim e ainda diz que está falando.
      cap ??= setTimeout(() => { done(); synth().cancel() }, maxSpeech(parts.join(' ').length, rate))
      // Há navegadores que não avisam o fim. Se a fila esvaziou, acabou.
      let idle = 0
      watch ??= setInterval(() => { idle = synth().speaking === false && synth().pending === false ? idle + 1 : 0; if (idle > 1) done() }, 500)
    }
    alive = parts.map((part, i) => {
      const u = new SpeechSynthesisUtterance(part)
      u.lang = voice?.lang.replace('_', '-') ?? PREFERRED[lang][0]!
      if (voice) u.voice = voice
      u.rate = rate
      u.pitch = 1
      u.onstart = started
      u.onend = () => { if (i === parts.length - 1) done() }
      u.onerror = (e) => done(e.error === 'canceled' || e.error === 'interrupted' ? undefined : new Error(e.error))
      return u
    })
    alive.forEach((u) => synth().speak(u))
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

type Line = { text: string; audioUrl?: string }
const play = (line: Line, lang: Lang, slow: boolean): Promise<void> =>
  line.audioUrl ? playFile(line.audioUrl, slow).catch(() => speakParts([line.text], lang, slow)) : speakParts([line.text], lang, slow)

/**
 * Toca o arquivo do item, se houver; senão (ou se ele falhar), usa a voz do aparelho.
 * Resolve quando termina ou é interrompido. Rejeita se não der para tocar.
 */
export function say(text: string, lang: Lang, slow = false, audioUrl?: string): Promise<void> {
  hush()
  return play({ text, audioUrl }, lang, slow)
}

/** Várias falas em sequência ("Ouvir tudo"). Qualquer hush() encerra a sequência inteira. */
export async function sayAll(lines: Line[], lang: Lang, slow = false): Promise<void> {
  hush()
  if (!lines.some((l) => l.audioUrl)) return speakParts(lines.map((l) => l.text), lang, slow)
  const mine = generation
  for (const line of lines) {
    if (generation !== mine) return
    await play(line, lang, slow)
  }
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
