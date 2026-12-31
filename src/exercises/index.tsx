import { useEffect, useMemo, useRef, useState } from 'react'
import { Listen, Notice } from '../components/ui'
import { Icon } from '../components/Icons'
import type { Exercise, ExerciseOf, ExerciseType } from '../content/schema'
import { countWords, SPEECH_PASS } from '../engine/grade'
import { shuffle } from '../engine/shuffle'
import { similarity } from '../engine/text'
import type { Key } from '../i18n/strings'
import { hush, record, say, type MicProblem, type Recording } from '../speech'
import { REACT } from '../i18n/cheers'
import { useStore } from '../store'
import { asText, Bubble, Options, textOf, TypeBox, useYou, type ExProps } from './parts'

type P<T extends ExerciseType> = ExProps<ExerciseOf<T>>
const Prompt = ({ children, lang }: { children: React.ReactNode; lang?: string }) => <p lang={lang} className="text-2xl leading-snug font-semibold text-balance">{children}</p>
const useItems = (ex: { answer: string; wrong: { text: string }[] }) => useMemo(() => [ex.answer, ...ex.wrong.map((w) => w.text)], [ex])

function Choice({ ex, value, onChange, ...p }: P<'choice'>) {
  return <><Prompt>{ex.question}</Prompt><Options {...p} lang={undefined} items={useItems(ex)} answer={ex.answer} label={ex.question} value={textOf(value)} onChange={(v) => onChange(asText(v))} /></>
}

/** Reencontra as peças de uma resposta já dada, ao voltar para a questão numa prova. */
function placedFrom(tokens: string[], text: string): number[] {
  const free = tokens.map((_, i) => i)
  return text.split(' ').flatMap((w) => { const at = free.findIndex((i) => tokens[i] === w); return at < 0 ? [] : free.splice(at, 1) })
}

function Build({ ex, lang, seed, locked, value, onChange }: P<'build'>) {
  const { t } = useStore()
  const bank = useMemo(() => shuffle(ex.tokens.map((word, id) => ({ word, id })), seed), [ex, seed])
  const [placed, setPlaced] = useState<number[]>(() => placedFrom(ex.tokens, textOf(value)))
  const set = (ids: number[]) => { setPlaced(ids); onChange(asText(ids.map((i) => ex.tokens[i]).join(' '))) }
  const piece = 'min-h-12 rounded-lg border-2 px-3.5 py-1.5 text-lg'
  return (
    <>
      <Prompt>{ex.native}</Prompt>
      <div role="group" aria-label={t('yourSentence')} lang={lang} className="flex min-h-18 flex-wrap items-center gap-2 border-b-3 border-string pb-3">
        {placed.length === 0 && <p className="text-muted" lang="">{t('tapWords')}</p>}
        {placed.map((id) => <button key={id} type="button" disabled={locked} aria-label={t('remove', { w: ex.tokens[id]! })} onClick={() => set(placed.filter((x) => x !== id))} className={`${piece} rise border-print bg-manga text-print`}>{ex.tokens[id]}</button>)}
      </div>
      <div role="group" aria-label={t('words')} lang={lang} className="flex flex-wrap gap-2">
        {bank.map(({ word, id }) => {
          const used = placed.includes(id)
          return <button key={id} data-word type="button" disabled={locked || used} onClick={() => set([...placed, id])} className={`${piece} ${used ? 'border-dashed border-line text-transparent' : 'border-line bg-surface hover:border-ink'}`}>{word}</button>
        })}
      </div>
    </>
  )
}

function Translate({ ex, lang, value, onChange, locked, exam }: P<'translate'>) {
  const { native } = useStore()
  const source = ex.to === 'native' ? lang : undefined
  return (
    <>
      <div className="flex items-start gap-2"><Prompt lang={source}>{ex.source}</Prompt>{ex.to === 'native' && !exam && <Listen text={ex.source} lang={lang} />}</div>
      <TypeBox value={textOf(value)} onChange={(v) => onChange(asText(v))} locked={locked} lang={ex.to === 'target' ? lang : native} />
    </>
  )
}

function Gap({ ex, lang, seed, locked, value, onChange }: P<'gap'>) {
  const { t } = useStore()
  const [before, after] = ex.sentence.split('___')
  const filled = textOf(value)
  return (
    <>
      <div><Prompt lang={lang}>{before}<span className="inline-block min-w-16 border-b-3 border-string px-1 text-center">{filled || '\u00a0'}</span>{/['’]$/.test(filled) ? after?.trimStart() : after}</Prompt><p className="mt-2 text-muted">{ex.native}</p></div>
      {ex.options
        ? <Options items={ex.options} answer={ex.accepted[0]!} seed={seed} locked={locked} value={filled} onChange={(v) => onChange(asText(v))} label={t('i_gap')} lang={lang} />
        : <TypeBox value={filled} onChange={(v) => onChange(asText(v))} locked={locked} lang={lang} />}
    </>
  )
}

function Match({ ex, lang, seed, locked, value, onChange, onSubmit }: P<'match'>) {
  const left = useMemo(() => shuffle(ex.pairs.map((p) => p.a), seed), [ex, seed])
  const right = useMemo(() => shuffle(ex.pairs.map((p) => p.b), seed + 'b'), [ex, seed])
  const [picked, setPicked] = useState<{ side: 'a' | 'b'; text: string } | null>(null)
  // Corrigida depois de recarregar: os pares já aparecem todos ligados.
  const ui = useStore().settings.ui
  const [done, setDone] = useState<string[]>(() => (locked ? ex.pairs.map((p) => p.a) : []))
  const [bad, setBad] = useState<string | null>(null)
  const mistakes = useRef(value?.kind === 'match' ? value.mistakes : 0)
  const pick = (side: 'a' | 'b', text: string) => {
    setBad(null)
    if (!picked || picked.side === side) return setPicked(picked?.text === text && picked.side === side ? null : { side, text })
    const [a, b] = side === 'a' ? [text, picked.text] : [picked.text, text]
    setPicked(null)
    if (!ex.pairs.some((p) => p.a === a && p.b === b)) { mistakes.current++; onChange({ kind: 'match', mistakes: mistakes.current }); return setBad(`${a}|${b}`) }
    const now = [...done, a]
    setDone(now)
    if (now.length === ex.pairs.length) onSubmit({ kind: 'match', mistakes: mistakes.current })
  }
  const col = (side: 'a' | 'b', items: string[]) => (
    <div className="grid auto-rows-fr grid-cols-1 gap-2.5" lang={side === 'a' ? lang : undefined}>
      {items.map((text) => {
        const matched = done.some((a) => ex.pairs.some((p) => p.a === a && p[side] === text))
        const on = picked?.side === side && picked.text === text
        const wrong = bad?.split('|')[side === 'a' ? 0 : 1] === text
        return (
          <button key={text} type="button" disabled={matched || locked} aria-pressed={on} onClick={() => pick(side, text)}
            className={`min-h-14 min-w-0 rounded-xl border-2 px-2 py-2 text-lg leading-tight break-words hyphens-auto transition-colors ${matched ? 'border-good bg-good-bg text-good' : wrong ? 'border-bad bg-bad-bg' : on ? 'border-pick-line bg-pick' : 'border-line bg-surface hover:border-ink'}`}>{text}</button>
        )
      })}
    </div>
  )
  return <><div className="grid grid-cols-2 gap-2.5">{col('a', left)}{col('b', right)}</div><p role="status" className="min-h-6 text-bad">{bad && REACT[ui].pairWrong}</p></>
}

function Audio({ text, lang, onAudioFail }: { text: string; lang: P<'listen'>['lang']; onAudioFail(): void }) {
  useEffect(() => {
    let live = true
    say(text, lang).catch(() => { if (live) onAudioFail() })
    return () => { live = false; hush() }
  }, [text, lang]) // eslint-disable-line
  return <div className="flex flex-wrap gap-2.5"><Listen big text={text} lang={lang} onFail={onAudioFail} /><Listen big slow text={text} lang={lang} onFail={onAudioFail} /></div>
}

function Dictation({ ex, lang, value, onChange, locked, onAudioFail }: P<'dictation'>) {
  return <><Audio text={ex.audio} lang={lang} onAudioFail={onAudioFail} /><TypeBox value={textOf(value)} onChange={(v) => onChange(asText(v))} locked={locked} lang={lang} /></>
}
function ListenChoice({ ex, value, onChange, onAudioFail, ...p }: P<'listen'>) {
  return <><Audio text={ex.audio} lang={p.lang} onAudioFail={onAudioFail} /><Prompt>{ex.question}</Prompt><Options {...p} lang={undefined} items={useItems(ex)} answer={ex.answer} label={ex.question} value={textOf(value)} onChange={(v) => onChange(asText(v))} /></>
}

const MIC: Record<MicProblem, Key> = { denied: 'micDenied', silent: 'micSilent', fail: 'micFail' }
function Speak({ ex, lang, locked, value, onChange, onSubmit, exam }: P<'speak'>) {
  const { t } = useStore()
  const rec = useRef<Recording | null>(null)
  const [state, setState] = useState<{ on: boolean; heard?: string; problem?: MicProblem }>({ on: false, heard: value?.kind === 'speech' ? value.transcript : undefined })
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false; rec.current?.abort() } }, [])
  const start = async () => {
    setState({ on: true })
    rec.current = record(lang)
    const r = await rec.current.result
    if (!live.current) return
    if (!r.ok) return setState({ on: false, problem: r.problem })
    const heard = [...r.options].sort((a, b) => similarity(b, ex.text, lang) - similarity(a, ex.text, lang))[0] ?? ''
    setState({ on: false, heard })
    const answer = { kind: 'speech', transcript: heard } as const
    if (!exam && similarity(heard, ex.text, lang) >= SPEECH_PASS) onSubmit(answer)
    else onChange(heard ? answer : null)
  }
  return (
    <>
      <div><div className="flex items-start gap-2"><Prompt lang={lang}>{ex.text}</Prompt>{!exam && <Listen text={ex.text} lang={lang} />}</div><p className="mt-1 text-muted">{ex.native}</p></div>
      {!locked && <button type="button" aria-pressed={state.on} onClick={() => (state.on ? rec.current?.stop() : void start())} className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl border-2 border-print text-xl font-bold text-print ${state.on ? 'bg-rosa' : 'bg-ceu'}`}><Icon name="mic" size={32} />{state.on ? t('stop') : t('record')}</button>}
      <div role="status" className="min-h-7">
        {state.on && t('recording')}
        {state.heard && <p>{t('heard', { t: state.heard })} {!locked && t(exam ? 'heardExam' : 'again')}</p>}
        {state.problem && <Notice tone="bad">{t(MIC[state.problem])}</Notice>}
      </div>
    </>
  )
}

function Reading({ ex, value, onChange, ...p }: P<'reading'>) {
  return (
    <>
      <article className="rounded-sm border-2 border-print bg-ceu p-4 text-print"><h2 className="font-print text-lg">{ex.title}</h2><p lang={p.lang} className="mt-1 text-xl">{ex.text}</p></article>
      <Prompt>{ex.question}</Prompt>
      <Options {...p} lang={undefined} items={useItems(ex)} answer={ex.answer} label={ex.question} value={textOf(value)} onChange={(v) => onChange(asText(v))} />
    </>
  )
}

function Dialogue({ ex, value, onChange, ...p }: P<'dialogue'>) {
  const you = useYou()
  return (
    <>
      <p className="text-lg">{ex.situation}</p>
      <div className="grid gap-2">
        {ex.lines.map((l, i) => <Bubble key={i} {...l} lang={p.lang} mine={l.who === you}><Listen text={l.text} lang={p.lang} /></Bubble>)}
        {p.locked && ex.followUp && <><Bubble who={you} text={ex.answer} mine lang={p.lang} /><Bubble {...ex.followUp} lang={p.lang} /></>}
      </div>
      <Options {...p} items={useItems(ex)} answer={ex.answer} label={ex.situation} value={textOf(value)} onChange={(v) => onChange(asText(v))} />
    </>
  )
}

function Fix({ ex, lang, value, onChange, locked }: P<'fix'>) {
  return (
    <>
      <div><Prompt lang={lang}><span className="underline decoration-bad decoration-wavy decoration-2 underline-offset-8">{ex.wrongSentence}</span></Prompt><p className="mt-3 text-muted">{ex.native}</p></div>
      <TypeBox value={textOf(value)} onChange={(v) => onChange(asText(v))} locked={locked} lang={lang} />
    </>
  )
}

function Write({ ex, lang, value, onChange, locked }: P<'write'>) {
  const { t } = useStore()
  const text = value?.kind === 'write' ? value.text : ''
  const n = countWords(text)
  return (
    <>
      <Prompt>{ex.task}</Prompt>
      <TypeBox big value={text} locked={locked} lang={lang} onChange={(v) => onChange(v ? { kind: 'write', text: v, checked: 0 } : null)} />
      <p className="text-muted">{t('words_n', { n, min: ex.minWords })}</p>
      {locked && (
        <>
          <p className="text-muted">{t('writeNote')}</p>
          <fieldset><legend className="font-bold">{t('checklist')}</legend>{ex.checklist.map((c) => <label key={c} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-[var(--ink)]" />{c}</label>)}</fieldset>
          <section><h2 className="font-bold">{t('model')}</h2><p lang={lang}>{ex.model}</p></section>
        </>
      )}
    </>
  )
}

const VIEWS: { [T in ExerciseType]: (p: P<T>) => React.ReactNode } = {
  choice: Choice, build: Build, translate: Translate, gap: Gap, match: Match, dictation: Dictation, listen: ListenChoice,
  speak: Speak, reading: Reading, dialogue: Dialogue, fix: Fix, write: Write,
}
export function ExerciseView(props: ExProps<Exercise>) {
  const View = VIEWS[props.ex.type] as (p: ExProps<Exercise>) => React.ReactNode
  return <View {...props} />
}

export const needsAudio = (ex: Exercise) => ex.type === 'dictation' || ex.type === 'listen'
export const needsMic = (ex: Exercise) => ex.type === 'speak'
export const instructionKey = (ex: Exercise): Key => (ex.type === 'translate' ? (ex.to === 'target' ? 'i_toTarget' : 'i_toNative') : `i_${ex.type}`)
