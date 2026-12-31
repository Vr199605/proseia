import { Component, useEffect, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './components/Icons'
import { AudioNotice } from './components/AudioNotice'
import { Button, FullMessage, Notice } from './components/ui'
import type { Key } from './i18n/strings'
import { TRUST } from './i18n/trust'
import { dictionaries } from './i18n/strings'
import { guardDoubleActions } from './guard'
import { useToday } from './useToday'
import { isUnitOpen, personalReview } from './engine/exam'
import { isLessonOpen } from './engine/progress'
import { dueIds } from './engine/review'
import { localDay } from './engine/streak'
import { go, useRoute } from './router'
import { ExamResultScreen, ExamScreen, ExamsScreen } from './screens/Exam'
import { NotebookScreen, ReviewScreen, useReviewable } from './screens/Notebook'
import { PlacementScreen, StartScreen } from './screens/Placement'
import { LessonScreen } from './screens/Lesson'
import { SettingsScreen } from './screens/Settings'
import { DialogueScreen, GrammarScreen, VocabScreen } from './screens/Study'
import { TrailScreen, useCurrentUnit } from './screens/Trail'
import { LegalScreen } from './screens/Trust'
import { CoursesScreen, WelcomeScreen } from './screens/Welcome'
import { StoreProvider, useStore } from './store'

class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    const d = dictionaries[document.documentElement.lang === 'en' ? 'en' : document.documentElement.lang === 'es' ? 'es' : 'pt']
    return this.state.failed ? <FullMessage title={d.crash} hint={d.crashHint} action={<Button onClick={() => window.location.reload()}>{d.reload}</Button>} /> : this.props.children
  }
}

function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => setOn(navigator.onLine)
    window.addEventListener('online', f); window.addEventListener('offline', f)
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f) }
  }, [])
  return on
}

const TABS: [string, Key, IconName][] = [['trilha', 'navTrail', 'trail'], ['caderno', 'navNotebook', 'notebook'], ['vocabulario', 'navVocab', 'words'], ['gramatica', 'navGrammar', 'grammar'], ['ajustes', 'navSettings', 'settings']]

function Shell({ route, children }: { route: string; children: ReactNode }) {
  const { t, persistent, cards, settings } = useStore()
  const today = useToday()
  const due = useReviewable()(dueIds(cards, today)).length
  const online = useOnline()
  const here = TABS.some(([r]) => r === route) ? route : 'trilha'
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="order-1 mx-auto flex w-full max-w-3xl items-center px-4 pt-3"><a href="#inicio" className="flex min-h-11 flex-1 items-center font-print text-2xl">Proseia</a>{settings.course && <a href="#cursos" aria-label={t('switchCourse', { lang: t(`lang_${settings.course}`) })} className="flex min-h-11 items-center gap-2 rounded-xl border-2 border-line px-3 font-bold hover:border-ink"><span className="first-letter:uppercase">{t(settings.course === 'pt' ? 'langShort_pt' : `lang_${settings.course}`)}</span><span aria-hidden="true" className="text-sm">▼</span></a>}</header>
      {(!persistent || !online) && <div className="order-1 mx-auto grid w-full max-w-3xl gap-2 px-4 pt-2">{!persistent && <Notice tone="bad">{t('memoryOnly')}</Notice>}{!online && <Notice>{t('offline')}</Notice>}</div>}
      <main className="order-2 flex-1 pb-24">{children}</main>
      <nav aria-label={t('navLabel')} className="fixed inset-x-0 bottom-0 z-20 border-t-3 border-string bg-ground">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map(([r, k, icon]) => <li key={r} className="flex-1"><a href={`#${r}`} aria-current={here === r ? 'page' : undefined} className="group grid min-h-16 place-items-center content-center gap-0.5 text-sm text-muted aria-[current]:font-bold aria-[current]:text-ink"><span className="relative rounded-full px-3.5 py-0.5 group-aria-[current]:bg-manga group-aria-[current]:text-print"><Icon name={icon} />{r === 'caderno' && due > 0 && <span className="absolute -top-1 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-xs font-bold text-ground"><span aria-hidden="true">{due > 99 ? '99+' : due}</span></span>}</span>{t(k)}{r === 'caderno' && due > 0 && <span className="sr-only">, {t('dueBadge', { n: due })}</span>}</a></li>)}
        </ul>
      </nav>
    </div>
  )
}

function Routes() {
  const route = useRoute()
  const { t, settings, units, reloadUnits, progress, exams, examList, banks, cards, mastered } = useStore()
  const lessonId = route.startsWith('licao-') ? route.slice(6) : null
  const home = !settings.course || route === 'inicio' || (route === '' && Object.keys(progress).length === 0)
  const list = Array.isArray(units) ? units : []
  const current = useCurrentUnit(list) as (typeof list)[number] | undefined
  // Título da aba por tela: "Proseia — Inglês A1", "Proseia — Gramática".
  useEffect(() => {
    const names: Record<string, Key> = { gramatica: 'navGrammar', vocabulario: 'navVocab', caderno: 'navNotebook', ajustes: 'navSettings', provas: 'examsTitle', cursos: 'coursesTitle', nivelamento: 'placeName', revisao: 'review', treino: 'review' }
    const x = TRUST[settings.ui]
    const unit = list.find((u) => u.lessons.some((l) => l.id === lessonId) || route === `dialogo-${u.id}`) ?? current
    const course = settings.course ? `${t(`lang_${settings.course}`).replace(/^./, (c) => c.toUpperCase())}${unit ? ` ${unit.level.toUpperCase()}` : ''}` : ''
    const part = route === 'privacidade' ? x.privacy : route === 'termos' ? x.terms : home ? '' : names[route] ? t(names[route]) : route.startsWith('prova-') || route.startsWith('resultado-') ? `${t('examsTitle')}, ${course}` : course
    document.title = part ? `Proseia — ${part}` : 'Proseia'
  })

  if (route === 'privacidade' || route === 'termos') return <LegalScreen page={route} />
  if (home) return <WelcomeScreen />
  // Trocar de curso não depende do conteúdo: é a saída quando ele não carrega.
  if (route === 'cursos' && typeof units === 'string') return <CoursesScreen />
  if (units === 'loading') return <FullMessage title={t('loading')} />
  if (units === 'error') return <FullMessage title={t('loadError')} hint={t('loadErrorHint')} action={<div className="grid gap-2"><Button onClick={reloadUnits}>{t('retry')}</Button><Button look="soft" onClick={() => go('cursos')}>{t('otherCourse')}</Button></div>} />

  if (lessonId) {
    for (const unit of units) {
      const i = unit.lessons.findIndex((l) => l.id === lessonId)
      // Link direto para uma lição ainda fechada cai na trilha.
      if (i >= 0 && isUnitOpen(unit, units, progress, exams, mastered) && isLessonOpen(unit, i, progress)) return <LessonScreen key={lessonId} unit={unit} lesson={unit.lessons[i]!} />
    }
  }
  const lang = settings.course!
  if (route === 'comecar') return <StartScreen />
  if (route === 'nivelamento' && units.length > 1) return <PlacementScreen units={units} />
  if (route === 'revisao') return <ReviewScreen key={route} lang={lang} ids={dueIds(cards, localDay(new Date()))} />
  if (route === 'treino') return <ReviewScreen key={route} lang={lang} ids={Object.keys(cards).sort((a, b) => cards[a]!.due.localeCompare(cards[b]!.due))} />
  if (route.startsWith('revisao-prova-')) {
    const r = exams[Number(route.slice(14))]
    if (r) return <ReviewScreen key={route} lang={lang} ids={personalReview(r, units, banks)} />
  }
  if (route.startsWith('resultado-')) {
    const i = Number(route.slice(10))
    if (exams[i]) return <ExamResultScreen record={exams[i]} index={i} />
  }
  const exam = route.startsWith('prova-') && examList.find((e) => e.id === route.slice(6))
  if (exam) return <ExamScreen key={exam.id} exam={exam} />
  const talk = route.startsWith('dialogo-') && units.find((u) => u.id === route.slice(8))
  if (talk) return <Shell route={route}><DialogueScreen unit={talk} /></Shell>

  const screens: Record<string, ReactNode> = {
    vocabulario: <VocabScreen units={units} />, gramatica: <GrammarScreen units={units} />, caderno: <NotebookScreen lang={lang} />, provas: <ExamsScreen />, cursos: <CoursesScreen />, ajustes: <SettingsScreen />,
  }
  return <Shell route={route}>{screens[route] ?? <TrailScreen units={units} />}</Shell>
}

export function App() {
  useEffect(guardDoubleActions, [])
  return <CrashGuard><StoreProvider fallback={<div className="min-h-dvh bg-manga" aria-busy="true" />}><Routes /><AudioNotice /></StoreProvider></CrashGuard>
}
