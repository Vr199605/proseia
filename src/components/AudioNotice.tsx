import { useEffect, useState } from 'react'
import type { Key } from '../i18n/strings'
import { watchNotices, type AudioNotice as Notice } from '../speech'
import { useStore } from '../store'
import { Icon } from './Icons'

/** Aviso curto sobre o áudio. Voz ausente aparece uma vez por idioma; falha aparece sempre. */
export function AudioNotice() {
  const { t, settings, setSettings } = useStore()
  const [shown, setShown] = useState<Notice | null>(null)
  useEffect(() => watchNotices((n) => {
    if (n.kind !== 'failed') {
      const key = n.kind === 'voice' ? n.lang : n.kind
      if (settings.warned.includes(key)) return
      setSettings({ warned: [...settings.warned, key] })
    }
    setShown(n)
  }), [settings.warned, setSettings])
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => setShown(null), 9000)
    return () => clearTimeout(timer)
  }, [shown])
  const message = !shown ? '' : shown.kind === 'voice' ? t('noVoice', { lang: t(`lang_${shown.lang}` as Key) }) : t(shown.kind === 'failed' ? 'audioFail' : 'noSpeech')
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-2 z-50 mx-auto max-w-md px-3">
      {shown && <div className="pointer-events-auto flex items-start gap-2 rounded-xl border-2 border-ink bg-surface py-2 pr-1 pl-4 text-base text-ink"><p className="flex-1 py-1.5">{message}</p><button type="button" onClick={() => setShown(null)} aria-label={t('noticeClose')} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-pick"><Icon name="close" /></button></div>}
    </div>
  )
}
