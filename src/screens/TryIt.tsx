import { useState } from 'react'
import { Listen } from '../components/ui'
import type { UiLang } from '../i18n/strings'
import { CHEERS } from '../i18n/cheers'
import { useStore } from '../store'

/** Um exercício de amostra para a capa. Quem lê em português treina inglês; os outros, português. */
const DEMO: Record<UiLang, { lang: string; before: string; after: string; options: [string, string]; right: string; why: string; example: string; audioUrl?: string }> = {
  pt: { lang: 'en', before: 'She', after: 'coffee every day.', options: ['drink', 'drinks'], right: 'drinks', why: 'No presente, com he, she e it, o verbo ganha um s.', example: 'He works here.' },
  en: { lang: 'pt-BR', before: 'Eu', after: 'brasileiro.', options: ['estou', 'sou'], right: 'sou', why: 'Use “ser” for where you are from. “Estar” is for a state or a place at a given moment.', example: 'Ela é do Canadá.' },
  es: { lang: 'pt-BR', before: 'Eu', after: 'leite.', options: ['gosto', 'gosto de'], right: 'gosto de', why: 'En portugués, “gostar” pide la preposición “de”.', example: 'Ela gosta de música.' },
}

export function TryIt() {
  const { t, settings } = useStore()
  const [pick, setPick] = useState<{ ui: UiLang; word: string } | null>(null)
  const d = DEMO[settings.ui]
  const word = pick?.ui === settings.ui ? pick.word : null
  const right = word === d.right
  return (
    <section id="experimente" className="bg-white px-5 py-10">
      <div className="mx-auto max-w-xl">
        <h2 className="font-print text-3xl">{t('tryTitle')}</h2>
        <p className="mt-1 text-lg">{t('tryHint')}</p>
        <p lang={d.lang} className="mt-4 text-2xl font-bold">{d.before} <span className="inline-block min-w-24 border-b-4 border-current text-center">{word ?? '\u00a0'}</span> {d.after}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {d.options.map((o) => <button key={o} type="button" lang={d.lang} aria-pressed={word === o} disabled={word !== null} onClick={() => setPick({ ui: settings.ui, word: o })} className={`min-h-12 rounded-xl border-3 border-print px-5 text-xl font-bold ${word === o ? 'bg-print text-white' : 'enabled:hover:bg-manga disabled:opacity-50'}`}>{o}</button>)}
        </div>
        <div role="status">
          {word !== null && (
            <div className={`mt-4 rounded-xl px-4 py-3 ${right ? 'bg-folha' : 'bg-rosa'}`}>
              <div className="flex items-center gap-2"><p className="flex-1 font-print text-2xl">{right ? CHEERS[settings.ui][0] : t('whyTitle')}</p><Listen text={`${d.before} ${d.right} ${d.after}`} lang={d.lang === 'en' ? 'en' : 'pt'} audioUrl={d.audioUrl} /><Listen slow text={`${d.before} ${d.right} ${d.after}`} lang={d.lang === 'en' ? 'en' : 'pt'} audioUrl={d.audioUrl} /></div>
              <p className="mt-1 text-lg">{d.why}</p>
              <p className="mt-1">{t('example')}: <span lang={d.lang} className="font-bold">{d.example}</span></p>
              <button type="button" onClick={() => setPick(null)} className="mt-2 min-h-11 font-bold underline underline-offset-4">{t('tryRetry')}</button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
