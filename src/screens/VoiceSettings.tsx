import { useSyncExternalStore } from 'react'
import { Listen } from '../components/ui'
import { LANGS, type Lang } from '../content/schema'
import { canSpeak, subscribeVoices, voiceFor, voices, voicesLoading, voicesVersion } from '../speech'
import { isNovelty, rankVoices } from '../speech/voices'
import { useStore } from '../store'

/** Frases curtas: o teste tem de acabar em poucos segundos. */
const SAMPLE: Record<Lang, string> = { en: 'Hello, how are you?', es: 'Hola, ¿qué tal?', it: 'Ciao, come stai?', fr: 'Bonjour, ça va ?', pt: 'Olá, tudo bem?' }

/** Qual voz o aparelho usa em cada curso, com teste e troca. */
export function VoiceSettings() {
  const { t, settings, setSettings } = useStore()
  useSyncExternalStore(subscribeVoices, voicesVersion)
  if (!canSpeak()) return null
  const loading = voicesLoading()
  const listed = voices().length > 0
  return (
    <section className="border-b-2 border-line py-5">
      <h2 className="font-bold">{t('voiceTitle')}</h2>
      <p className="text-base text-muted">{t('voiceHint')}</p>
      <ul className="divide-y divide-line">
        {LANGS.map((lang) => {
          const chosen = voiceFor(lang)
          const options = rankVoices(voices(), lang, navigator.onLine).filter((v) => !isNovelty(v))
          const name = t(`lang_${lang}`)
          return (
            <li key={lang} className="grid gap-2 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="min-w-40 flex-1 break-words"><strong className="inline-block first-letter:uppercase">{name}</strong><br /><span className="text-base text-muted">{chosen ? `${chosen.name} (${chosen.lang.replace('_', '-')})` : t(loading ? 'voiceLoading' : listed ? 'voiceNone' : 'voiceUnknown')}</span></p>
                {/* Sem voz para testar, o botão sai; durante o carregamento só fica invisível, para a tela não pular. */}
                {(chosen || loading || !listed) && <span className={loading ? 'invisible' : ''}><Listen big label={t('voiceTest')} context={name} text={SAMPLE[lang]} lang={lang} /></span>}
              </div>
              {options.length > 1 && (
                <select id={`voz-${lang}`} aria-label={t('voicePick', { lang: name })} value={chosen?.voiceURI ?? ''} onChange={(e) => setSettings({ voices: { ...settings.voices, [lang]: e.target.value } })} className="min-h-12 w-full min-w-0 rounded-xl border-2 border-line bg-surface px-3 text-base text-ink">
                  {options.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{`${v.name} (${v.lang.replace('_', '-')})`}</option>)}
                </select>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
