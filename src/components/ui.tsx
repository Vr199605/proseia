import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import type { Lang } from '../content/schema'
import { canSpeak, hush, say } from '../speech'
import { useStore } from '../store'
import { Icon } from './Icons'
import { Tito } from './Tito'

type BtnProps = ComponentPropsWithRef<'button'> & { look?: 'main' | 'soft' | 'plain' | 'danger' }
export function Button({ look = 'main', className = '', type = 'button', ...p }: BtnProps) {
  const looks = {
    main: 'bg-main text-on-main hover:opacity-90 disabled:bg-line disabled:text-ink disabled:opacity-100',
    soft: 'border-2 border-line bg-surface text-ink hover:border-ink',
    plain: 'text-link underline underline-offset-4 hover:no-underline',
    danger: 'bg-bad text-ground hover:opacity-90',
  }
  return <button type={type} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-bold transition-[opacity,border-color] ${looks[look]} ${className}`} {...p} />
}

/** Botão de áudio. Some quando o navegador não tem voz. Enquanto toca, vira um botão de parar. */
export function Listen({ text, lang, slow, label, onFail, big, auto }: { text: string; lang: Lang; slow?: boolean; label?: string; onFail?: () => void; big?: boolean; auto?: boolean }) {
  const { t } = useStore()
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  /** Só o pedido mais recente deste botão pode mexer no estado. */
  const run = useRef(0)
  const play = () => {
    const mine = ++run.current
    setFailed(false); setPlaying(true)
    const end = () => { if (run.current === mine) setPlaying(false) }
    say(text, lang, slow).then(end, () => { if (run.current !== mine) return; end(); if (onFail) onFail(); else setFailed(true) })
  }
  useEffect(() => {
    if (auto && canSpeak()) play()
    return () => { run.current++; if (auto) hush() }
  }, [text, lang]) // eslint-disable-line
  if (!canSpeak()) return null
  const name = label ?? (slow ? t('slow') : t('listen'))
  const toggle = () => (playing ? hush() : play())
  const icon = playing ? 'stop' : slow ? 'slow' : 'sound'
  if (big)
    return <button type="button" onClick={toggle} aria-pressed={playing} className={`inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 px-5 font-bold ${playing ? 'border-print bg-manga text-print' : 'border-ink bg-surface hover:bg-pick'}`}><Icon name={icon} size={28} />{playing ? t('playing') : name}</button>
  return (
    <button type="button" onClick={toggle} aria-pressed={playing} aria-label={`${playing ? t('stop') : name}: ${text}`} className={`inline-grid size-11 shrink-0 place-items-center rounded-full ${playing ? 'bg-manga text-print' : `hover:bg-pick hover:text-ink ${failed ? 'text-bad' : ''}`}`}>
      <Icon name={icon} />
    </button>
  )
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'bad' }) {
  return <p role="status" className={`rounded-xl px-4 py-3 text-base ${tone === 'bad' ? 'bg-bad-bg text-bad' : 'bg-pick text-ink'}`}>{children}</p>
}

export function FullMessage({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="grid min-h-[60vh] place-content-center justify-items-center gap-4 px-6 text-center" role="status">
      <Tito mood="ball" className="w-24 text-ink [--cut:var(--ground)]" />
      <h1 className="font-print text-2xl">{title}</h1>
      {hint && <p className="max-w-sm text-muted">{hint}</p>}
      {action}
    </div>
  )
}
