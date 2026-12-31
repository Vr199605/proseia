import victor from '../assets/victor.jpg'
import { Tito } from '../components/Tito'
import { courses, coverage, lessonTotal } from '../content'
import type { Lang } from '../content/schema'
import { go } from '../router'
import { useStore } from '../store'
import { TryIt } from './TryIt'
import { TrustSection } from './Trust'
import type { UiLang } from '../i18n/strings'

export function UiLangPicker({ titled }: { titled?: boolean }) {
  const { t, settings, setSettings } = useStore()
  const names: Record<UiLang, string> = { pt: 'Português', en: 'English', es: 'Español' }
  return (
    <div role="group" aria-label={t('uiLang')} className="flex flex-wrap items-center gap-1">
      {titled && <span className="w-full text-base font-bold sm:w-auto sm:pr-2">{t('uiLang')}</span>}
      {(Object.keys(names) as UiLang[]).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={settings.ui === l} onClick={() => setSettings({ ui: l })} className={`min-h-11 rounded-lg border-2 px-3 text-base ${settings.ui === l ? 'border-current font-bold' : 'border-transparent underline-offset-4 hover:underline'}`}>{names[l]}</button>
      ))}
    </div>
  )
}

const FACTS = [['b1t', 'b1', 'bg-ceu'], ['b2t', 'b2', 'bg-rosa'], ['b3t', 'b3', 'bg-folha'], ['b5t', 'b5', 'bg-caju'], ['b6t', 'b6', 'bg-agua'], ['b4t', 'b4', 'bg-lilas'], ['b7t', 'b7', 'bg-manga']] as const

/** Um botão por curso com conteúdo. Leva à trilha ou, na primeira vez, à tela de escolha do curso. */
export function CourseList() {
  const { t, progress, placed, settings, setSettings, hasActive } = useStore()
  const pick = (c: Lang) => {
    const isNew = placed[c] === undefined && !hasActive(c) && !Object.keys(progress).some((id) => id.startsWith(`${c}-`))
    setSettings({ course: c })
    go(isNew && (c === 'pt' || lessonTotal(c) > 6) ? 'comecar' : 'trilha')
  }
  return (
    <ul className="grid gap-2">
      {courses.map((c) => {
        const done = Object.keys(progress).filter((id) => id.startsWith(`${c}-`)).length
        const has = coverage(c)
        const started = done > 0 || hasActive(c) || placed[c] !== undefined
        const levels = has.units === 1 ? t('oneUnit') : has.first === has.last ? t('oneLevel', { a: has.first.toUpperCase() }) : t('range', { a: has.first.toUpperCase(), b: has.last.toUpperCase() })
        return (
          <li key={c}>
            <button type="button" aria-current={settings.course === c && done > 0 ? 'true' : undefined} onClick={() => pick(c)} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-print px-5 py-2 text-left text-white hover:opacity-90">
              <span className="flex-1 text-lg leading-tight font-bold first-letter:uppercase">{t(`lang_${c}`)}<span className="block text-base font-normal">{c === 'pt' ? `${t('forForeigners')}, ${levels}` : levels}</span></span>
              <span className="text-right text-base leading-tight text-manga">{started ? <><span className="block font-bold">{t('nextShort')}</span>{done > 0 && t('courseProgress', { a: done, b: lessonTotal(c) })}</> : t('courseNew')}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function CoursesScreen() {
  const { t } = useStore()
  return <div className="mx-auto max-w-xl px-4 py-6"><h1 className="mb-4 font-print text-3xl">{t('coursesTitle')}</h1><CourseList /><p className="mt-4 text-muted">{t('explainedInPt')}</p></div>
}

export function WelcomeScreen() {
  const { t } = useStore()
  return (
    <main className="min-h-dvh text-print">
      <section className="bg-manga [--cut:var(--color-manga)]">
        <div className="mx-auto max-w-5xl px-5 pt-3 pb-10">
          <UiLangPicker titled />
          <div className="grid items-center gap-x-8 pt-4 md:grid-cols-2 md:pt-12">
            <div className="md:order-2"><Tito mood="open" className="unroll mx-auto w-28 sm:w-64 md:w-full" /></div>
            <div>
              <h1 className="font-print text-[clamp(3.6rem,19vw,7rem)] leading-[.95]">Proseia</h1>
              <p className="mt-2 font-print text-2xl">{t('tagline')}</p>
              <p className="mt-3 max-w-sm text-lg">{t('pitch')}</p>
              <h2 className="mt-4 font-print text-2xl md:mt-6">{t('whichCourse')}</h2>
              <div className="mt-3 max-w-md"><CourseList /></div>
              <p className="mt-3 max-w-md">{t('explainedInPt')}</p>
              <button type="button" onClick={() => document.getElementById('experimente')?.scrollIntoView()} className="mt-2 min-h-11 font-bold underline underline-offset-4">{t('tryTitle')}</button>
            </div>
          </div>
        </div>
      </section>
      <TryIt />
      <section className="bg-print px-5 py-10 text-white">
        <div className="mx-auto max-w-3xl"><h2 className="font-print text-3xl text-manga">{t('missionTitle')}</h2><p className="mt-2 text-xl leading-relaxed">{t('mission')}</p></div>
      </section>
      <section className="grid sm:grid-cols-2 lg:grid-cols-3">
        {FACTS.map(([h, p, bg]) => <div key={h} className={`${bg} px-5 py-8 last:sm:col-span-full`}><h2 className="font-print text-2xl">{t(h)}</h2><p className="mt-1 max-w-[34ch] text-lg">{t(p)}</p></div>)}
      </section>
      <section className="bg-white px-5 py-10">
        <div className="mx-auto grid max-w-3xl justify-items-center gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <img src={victor} alt={t('photoAlt')} width={400} height={400} className="size-44 rounded-full border-4 border-print object-cover" />
          <div><h2 className="font-print text-3xl">{t('aboutTitle')}</h2><p className="mt-2 text-lg leading-relaxed">{t('about')}</p></div>
        </div>
      </section>
      <TrustSection />
      <footer className="bg-print px-5 py-6 text-center text-white">{t('devBy')}</footer>
    </main>
  )
}
