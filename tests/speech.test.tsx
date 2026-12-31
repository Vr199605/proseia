import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chooseVoice, chunks, rankVoices, type Voice } from '../src/speech/voices'
import { hush, RATE, say } from '../src/speech'
import { exerciseSchema, unitObject } from '../src/content/schema'
import unit from '../content/en/a1/unidade-1.json'

const v = (name: string, lang: string, localService = true): Voice => ({ name, lang, localService, voiceURI: name })

describe('escolha da voz', () => {
  it('segue a ordem dos locales de cada curso', () => {
    const all = [v('B', 'en-GB'), v('A', 'en-US'), v('F', 'fr-CA'), v('G', 'fr-FR'), v('P', 'pt-PT'), v('Q', 'pt_BR'), v('E', 'es-US'), v('M', 'es-MX')]
    expect(chooseVoice(all, 'en')?.name).toBe('A')
    expect(chooseVoice(all, 'fr')?.name).toBe('G')
    expect(chooseVoice(all, 'pt')?.name).toBe('Q')
    expect(chooseVoice(all, 'es')?.name).toBe('M')
    expect(chooseVoice(all, 'it')).toBeUndefined()
  })
  it('no mesmo grupo, prefere natural/premium e depois a instalada', () => {
    expect(chooseVoice([v('Comum', 'en-US'), v('Aria Online (Natural)', 'en-US', false)], 'en')?.name).toBe('Aria Online (Natural)')
    expect(chooseVoice([v('Nuvem', 'it-IT', false), v('Local', 'it-IT')], 'it')?.name).toBe('Local')
    expect(chooseVoice([v('Aria Natural', 'en-US', false), v('Comum', 'en-US')], 'en', undefined, false)?.name).toBe('Comum')
  })
  it('um locale da lista ganha de um natural fora dela; vozes de brincadeira ficam por último', () => {
    expect(chooseVoice([v('Neerja Natural', 'en-IN'), v('Daniel', 'en-GB')], 'en')?.name).toBe('Daniel')
    expect(chooseVoice([v('Zarvox', 'en-US'), v('Grandma (English (US))', 'en-US'), v('Samantha', 'en-US')], 'en')?.name).toBe('Samantha')
    expect(chooseVoice([v('Karen', 'en-AU')], 'en')?.name).toBe('Karen')
  })
  it('respeita a escolha salva enquanto a voz existir', () => {
    const all = [v('A', 'en-US'), v('B', 'en-GB')]
    expect(chooseVoice(all, 'en', 'B')?.name).toBe('B')
    expect(chooseVoice(all, 'en', 'sumiu')?.name).toBe('A')
    expect(rankVoices(all, 'en').map((x) => x.name)).toEqual(['A', 'B'])
  })
  it('quebra textos longos sem perder palavras', () => {
    const long = `${'Uma frase comprida, com pausas, que continua. '.repeat(8)}${'palavra '.repeat(60)}`
    const parts = chunks(long)
    expect(parts.length).toBeGreaterThan(2)
    expect(parts.every((p) => p.length <= 160)).toBe(true)
    expect(parts.join(' ')).toBe(long.trim().replace(/\s+/g, ' '))
    expect(chunks('Oi.')).toEqual(['Oi.'])
  })
})

interface Utter { text: string; rate: number; pitch: number; voice?: Voice; lang: string; onstart?(): void; onend?(): void; onerror?(e: { error: string }): void }
let spoken: Utter[] = []
let cancels = 0
function fakeSpeech(list: Voice[]) {
  spoken = []; cancels = 0
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
  vi.stubGlobal('speechSynthesis', { getVoices: () => list, speak: (u: Utter) => spoken.push(u), cancel: () => { cancels++ }, speaking: true, pending: false, addEventListener() {} })
}

describe('reprodução', () => {
  beforeEach(() => fakeSpeech([v('Samantha', 'en-US')]))
  afterEach(() => { cleanup(); hush(); vi.unstubAllGlobals() })

  it('normal a 0,95 e devagar a 0,7, tom 1 e voz nativa', () => {
    void say('Hello', 'en'); void say('Hello', 'en', true)
    expect(spoken.map((u) => [u.rate, u.pitch, u.voice?.name, u.lang])).toEqual([[RATE.normal, 1, 'Samantha', 'en-US'], [RATE.slow, 1, 'Samantha', 'en-US']])
    expect(RATE).toEqual({ normal: 0.95, slow: 0.7 })
  })
  it('uma fala nova encerra a anterior', async () => {
    let first = false
    void say('um', 'en').then(() => { first = true })
    void say('dois', 'en')
    await Promise.resolve(); await Promise.resolve()
    expect(first).toBe(true)
    expect(cancels).toBeGreaterThan(0)
  })
  it('com audioUrl toca o arquivo e não chama a voz; se o arquivo falhar, usa a voz', async () => {
    const played: string[] = []
    let fail = false
    vi.stubGlobal('Audio', class {
      onended?: () => void; onerror?: () => void; playbackRate = 1; defaultPlaybackRate = 1; preservesPitch = false
      constructor(public src: string) {}
      pause() {}
      play() { if (fail) return Promise.reject(new Error('404')); played.push(`${this.src}@${this.playbackRate}`); queueMicrotask(() => this.onended?.()); return Promise.resolve() }
    })
    await say('Hello', 'en', false, '/a.mp3'); await say('Hello', 'en', true, '/a.mp3')
    expect(played).toEqual(['/a.mp3@1', '/a.mp3@0.75'])
    expect(spoken).toHaveLength(0)
    fail = true
    void say('Hello', 'en', false, '/falta.mp3')
    await new Promise((r) => setTimeout(r, 0))
    expect(spoken.map((u) => u.text)).toEqual(['Hello'])
  })
  it('o conteúdo aceita audioUrl opcional', () => {
    const copy = structuredClone(unit) as any
    expect(unitObject.safeParse(copy).success).toBe(true)
    copy.dialogue.lines[0].audioUrl = '/audio/d1.mp3'; copy.vocabulary[0].audioUrl = '/audio/v.mp3'; copy.grammar[0].examples[0].audioUrl = '/audio/e.mp3'
    expect(unitObject.safeParse(copy).success).toBe(true)
    expect(exerciseSchema.safeParse({ ...copy.lessons[0].exercises[0], audioUrl: '/audio/x.mp3' }).success).toBe(true)
    copy.dialogue.lines[0].audioUrl = ''
    expect(unitObject.safeParse(copy).success).toBe(false)
  })
  it('sem voz em francês, avisa', async () => {
    const { voiceMissing } = await import('../src/speech')
    expect(await voiceMissing('fr')).toBe(true)
    expect(await voiceMissing('en')).toBe(false)
  })
})

describe('defeitos do reteste', () => {
  afterEach(() => { hush(); vi.useRealTimers(); vi.unstubAllGlobals() })
  it('voz repetida com o mesmo nome e locale aparece uma vez, e a preferência salva continua valendo', () => {
    const dup = [{ ...v('Samantha', 'en-US'), voiceURI: 'a' }, { ...v('Samantha', 'en-US'), voiceURI: 'b' }, v('Daniel', 'en-GB')]
    expect(rankVoices(dup, 'en').map((x) => x.name)).toEqual(['Samantha', 'Daniel'])
    expect(chooseVoice(dup, 'en', 'b')?.name).toBe('Samantha')
  })
  it('enquanto a lista não chega, está carregando; uma resposta vazia depois não apaga a lista', async () => {
    vi.useFakeTimers()
    let list: Voice[] = []
    let changed = () => {}
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    vi.stubGlobal('speechSynthesis', { getVoices: () => list, cancel() {}, speak() {}, addEventListener: (_: string, f: () => void) => { changed = f } })
    const { voices, voicesLoading } = await import('../src/speech')
    expect(voices()).toHaveLength(0)
    expect(voicesLoading()).toBe(true)
    list = [v('Samantha', 'en-US')]
    vi.advanceTimersByTime(300)
    expect(voicesLoading()).toBe(false)
    expect(voices()).toHaveLength(1)
    list = []; changed()
    expect(voices()).toHaveLength(1)
  })
  it('sem aviso de fim do navegador, a fala é encerrada pelo teto de tempo', async () => {
    vi.useFakeTimers()
    fakeSpeech([v('Samantha', 'en-US')])
    const { maxSpeech } = await import('../src/speech')
    let done = false
    void say('Hello, how are you?', 'en').then(() => { done = true })
    spoken[0]!.onstart!()
    await vi.advanceTimersByTimeAsync(maxSpeech(19, RATE.normal) + 100)
    expect(done).toBe(true)
    expect(maxSpeech(19, RATE.normal)).toBeLessThan(6000)
  })
})
