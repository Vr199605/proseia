import { useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import type { Lang } from '../content/schema'
import { canSpeak, say } from '../speech'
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

/** Botão de áudio. Some quando o navegador não tem voz. */
export function Listen({ text, lang, slow, label, onFail, big }: { text: string; lang: Lang; slow?: boolean; label?: string; onFail?: () => void; big?: boolean }) {
  const { t } = useStore()
  const [failed, setFailed] = useState(false)
  if (!canSpeak()) return null
  const name = label ?? (slow ? t('slow') : t('listen'))
  const play = () => { setFailed(false); say(text, lang, slow).catch(() => (onFail ? onFail() : setFailed(true))) }
  if (big)
    return <button type="button" onClick={play} className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 border-ink bg-surface px-5 font-bold hover:bg-pick"><Icon name={slow ? 'slow' : 'sound'} size={28} />{name}</button>
  return (
    <button type="button" onClick={play} aria-label={`${name}: ${text}`} className={`inline-grid size-11 shrink-0 place-items-center rounded-full hover:bg-pick hover:text-ink ${failed ? 'text-bad' : ''}`}>
      <Icon name="sound" />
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
