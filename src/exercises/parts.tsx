import { useEffect, useId, useMemo, useRef } from 'react'
import type { Lang } from '../content/schema'
import type { Answer } from '../engine/grade'
import { shuffle } from '../engine/shuffle'
import { useStore } from '../store'
import { Icon } from '../components/Icons'

/** Contrato comum: cada exercício só informa a resposta. Quem corrige é o motor. */
export interface ExProps<E> {
  ex: E
  lang: Lang
  seed: string
  locked: boolean
  value: Answer | null
  onChange(a: Answer | null): void
  /** Para exercícios que se concluem sozinhos (pares, fala). */
  onSubmit(a: Answer): void
  onAudioFail(): void
  /** Em prova não há dica nem pista de acerto. */
  exam?: boolean
}
/** Como a fala do aluno é assinada nos diálogos, em cada idioma de explicação. */
const YOU: Partial<Record<Lang, string>> = { pt: 'Você', en: 'You', es: 'Tú' }
export const useYou = () => YOU[useStore().native] ?? 'Você'
export const textOf = (v: Answer | null) => (v?.kind === 'text' ? v.text : '')
export const asText = (text: string): Answer | null => (text.trim() ? { kind: 'text', text } : null)

/** Botões de rádio nativos: setas escolhem, Enter confere, e as teclas 1 a 9 são atalhos. */
export function Options({ items, answer, seed, locked, value, onChange, label, lang }: { items: string[]; answer: string; seed: string; locked: boolean; value: string; onChange(v: string): void; label: string; lang?: Lang }) {
  const name = useId()
  const { t } = useStore()
  const opts = useMemo(() => shuffle(items, seed), [items, seed])
  const refs = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => {
    if (locked) return
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1
      if (e.ctrlKey || e.metaKey || e.altKey || !(i in opts)) return
      if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.target.type !== 'radio')) return
      refs.current[i]?.focus()
      onChange(opts[i]!)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [locked, opts, onChange])
  return (
    <fieldset className="grid gap-2.5" disabled={locked}>
      <legend className="sr-only">{label}</legend>
      {opts.map((o, i) => {
        const on = o === value
        const state = locked && o === answer ? 'border-good bg-good-bg' : locked && on ? 'border-bad bg-bad-bg' : on ? 'border-pick-line bg-pick' : 'border-line bg-surface hover:border-ink'
        const mark = locked && (o === answer || on) ? (o === answer ? (on ? t('markBoth') : t('markRight')) : t('markYours')) : null
        return (
          <label key={o} className={`flex min-h-13 items-center gap-3 rounded-xl border-2 px-4 py-2.5 text-lg leading-snug transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-link ${state}`}>
            <input ref={(el) => { refs.current[i] = el }} type="radio" name={name} checked={on} onChange={() => onChange(o)} aria-describedby={mark ? `${name}-${i}` : undefined} className="size-5 shrink-0 accent-[var(--ink)] outline-none" />
            <span className="min-w-0 flex-1 break-words"><span lang={lang} className="block">{o}</span>
            {mark && <span id={`${name}-${i}`} aria-hidden="true" className={`flex items-center gap-1 text-sm font-bold ${o === answer ? 'text-good' : 'text-bad'}`}><Icon name={o === answer ? 'check' : 'close'} size={18} />{mark}</span>}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

export function TypeBox({ value, onChange, locked, lang, big }: { value: string; onChange(v: string): void; locked: boolean; lang: string; big?: boolean }) {
  const { t } = useStore()
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  return (
    <textarea
      ref={ref} lang={lang} value={value} disabled={locked} rows={big ? 6 : 2} aria-label={t('yourAnswer')} placeholder={t('typeHere')}
      autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint={big ? 'enter' : 'done'}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter' && !big && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }}
      className="w-full resize-none rounded-xl border-2 border-line bg-surface px-4 py-3 text-xl placeholder:text-muted focus:border-ink disabled:opacity-100"
    />
  )
}

export function Bubble({ who, text, mine, lang, children }: { who: string; text: string; mine?: boolean; lang: Lang; children?: React.ReactNode }) {
  return (
    <div className={`max-w-[88%] ${mine ? 'ml-auto' : ''}`}>
      <p className={`px-1 text-sm text-muted ${mine ? 'text-right' : ''}`}>{who}</p>
      <div className={`flex items-center gap-1 rounded-2xl px-4 py-2 text-lg text-print ${mine ? 'rounded-br-sm bg-manga' : 'rounded-bl-sm bg-ceu'}`}><p lang={lang}>{text}</p>{children}</div>
    </div>
  )
}
