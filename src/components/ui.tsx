import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import type { Lang } from '../content/schema'
import { canSpeak, hush, notify, say, sayAll, voiceMissing } from '../speech'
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

/** Uma palavra curta acaba antes de o dedo sair do botão: o estado "tocando" fica visível por este tempo. */
const MIN_PLAYING = 900
/** Encerra na hora o "tocando" que só está sendo mantido visível, quando outro botão começa. */
let dropLinger: (() => void) | null = null
let latest = 0

/** Botão de áudio. Enquanto toca, vira um botão de parar. Sem voz e sem arquivo, explica em vez de sumir calado. */
export function Listen({ text, lang, slow, label, onFail, big, auto, audioUrl, context, lines }: { text: string; lang: Lang; slow?: boolean; label?: string; onFail?: () => void; big?: boolean; auto?: boolean; audioUrl?: string; context?: string; lines?: { text: string; audioUrl?: string }[] }) {
  const { t } = useStore()
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  /** Só o pedido mais recente deste botão pode mexer no estado. */
  const run = useRef(0)
  const busy = useRef(false)
  const available = canSpeak() || !!audioUrl
  const off = () => { setPlaying(false); busy.current = false }
  const play = () => {
    const mine = ++run.current
    dropLinger?.(); dropLinger = null
    setFailed(false); setPlaying(true); busy.current = true
    const started = Date.now()
    const order = ++latest
    const end = () => {
      if (run.current !== mine) return
      busy.current = false
      const rest = MIN_PLAYING - (Date.now() - started)
      // Se outro botão já começou, este volta ao normal na hora: nunca dois "tocando".
      if (rest <= 0 || order !== latest) return setPlaying(false)
      const timer = setTimeout(() => { if (run.current === mine) off() }, rest)
      dropLinger = () => { clearTimeout(timer); off() }
    }
    if (!audioUrl) void voiceMissing(lang).then((missing) => { if (missing && run.current === mine) notify({ kind: 'voice', lang }) })
    ;(lines ? sayAll(lines, lang, slow) : say(text, lang, slow, audioUrl)).then(end, () => {
      if (run.current !== mine) return
      off()
      if (onFail) onFail(); else { setFailed(true); notify({ kind: 'failed' }) }
    })
  }
  useEffect(() => {
    if (auto && available) play()
    return () => { run.current++; if (busy.current) { busy.current = false; hush() } setPlaying(false) }
  }, [text, lang, audioUrl]) // eslint-disable-line
  // Só o arquivo desta tela é baixado com antecedência.
  useEffect(() => { if (audioUrl) { const file = new Audio(); file.preload = 'auto'; file.src = audioUrl } }, [audioUrl])
  useEffect(() => { if (!available) notify({ kind: 'unsupported' }) }, [available])
  const name = label ?? (slow ? t('slow') : t('listen'))
  if (!available)
    return big ? <button type="button" disabled title={t('noSpeech')} className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 border-line px-5 font-bold text-muted"><Icon name="sound" size={28} />{name}</button> : null
  // Com a fala já encerrada (estado só mantido visível), tocar de novo repete.
  const toggle = () => { if (!busy.current) return play(); run.current++; off(); hush() }
  const icon = playing ? 'stop' : slow ? 'slow' : 'sound'
  if (big)
    // Os dois textos ocupam a mesma célula: o botão não muda de tamanho nem empurra o vizinho.
    return (
      <button type="button" onClick={toggle} aria-pressed={playing} aria-label={`${playing ? t('playing') : name}${context ? `: ${context}` : ''}`} className={`inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 px-5 font-bold ${playing ? 'border-print bg-manga text-print' : 'border-ink bg-surface hover:bg-pick'}`}>
        <Icon name={icon} size={28} />
        <span className="grid justify-items-center"><span className={`col-start-1 row-start-1 ${playing ? 'invisible' : ''}`}>{name}</span><span className={`col-start-1 row-start-1 ${playing ? '' : 'invisible'}`}>{t('stop')}</span></span>
      </button>
    )
  return (
    <button type="button" onClick={toggle} aria-pressed={playing} aria-label={`${playing ? t('stop') : name}: ${context ?? text}`} className={`inline-grid size-11 shrink-0 place-items-center rounded-full ${playing ? 'bg-manga text-print ring-2 ring-print' : `hover:bg-pick hover:text-ink ${failed ? 'text-bad' : ''}`}`}>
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
