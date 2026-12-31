import { useState } from 'react'
import { Cover, Icon } from '../components/Icons'
import { Tito } from '../components/Tito'
import type { Lesson, Unit } from '../content/schema'
import { blockingLevel, hasPassed, isUnitOpen, unitExamId } from '../engine/exam'
import { isLessonOpen, nextLessonIndex } from '../engine/progress'
import { ExamCard } from './Exam'
import { computeStreak, localDay } from '../engine/streak'
import { go } from '../router'
import { useToday } from '../useToday'
import { useStore, useUnitName } from '../store'

export function StreakBar() {
  const { t, days } = useStore()
  const todayKey = useToday()
  const now = new Date(`${todayKey}T12:00`)
  const s = computeStreak(days, todayKey)
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const letters = t('weekdays').split(' ')
  return (
    <section>
      <p className="font-bold">{s.days === 0 ? t('streakNone') : s.days === 1 ? t('streak1') : t('streakN', { n: s.days })}</p>
      <ol className="mt-2 flex justify-between border-t-3 border-string">
        {letters.map((l, i) => {
          const d = new Date(monday); d.setDate(monday.getDate() + i)
          const on = days.includes(localDay(d))
          const today = localDay(d) === localDay(now)
          return (
            <li key={i} className={`-mt-1 grid h-11 w-9 place-items-center rounded-b-sm border-2 text-base ${on ? 'border-print bg-manga font-bold text-print' : 'border-line bg-surface text-muted'} ${today && !on ? 'border-ink text-ink' : ''}`}>
              <span aria-hidden="true">{l}</span><span className="sr-only">{d.toLocaleDateString(document.documentElement.lang, { weekday: 'long' })}: {t(on ? 'studied' : 'notStudied')}</span>
            </li>
          )
        })}
      </ol>
      {s.days > 0 && <p className="mt-2 text-base text-muted">{t(`daysOff${s.daysOffLeft}` as 'daysOff0')}</p>}
    </section>
  )
}

const PAPERS = ['bg-manga [--cut:var(--color-manga)]', 'bg-rosa [--cut:var(--color-rosa)]', 'bg-ceu [--cut:var(--color-ceu)]', 'bg-folha [--cut:var(--color-folha)]', 'bg-caju [--cut:var(--color-caju)]', 'bg-lilas [--cut:var(--color-lilas)]']

/** Cada lição é um folheto preso no barbante, como nas feiras de cordel. */
function Booklet({ unit, lesson, index, isNext, unitOpen }: { unit: Unit; lesson: Lesson; index: number; isNext: boolean; unitOpen: boolean }) {
  const { t, progress, active, exams, units } = useStore()
  const level = typeof units === 'string' ? null : blockingLevel(unit, units, exams)
  const open = unitOpen && isLessonOpen(unit, index, progress)
  const rec = progress[lesson.id]
  const going = active?.lessonId === lesson.id ? active.session : null
  const status = going ? t('resume', { a: going.position + 1, b: going.queue.length }) : rec ? (rec.best === null ? t('noScore') : t('best', { n: rec.best })) : isNext ? t('startLesson') : open ? t('startLesson') : unitOpen ? t('locked', { n: index }) : level ? t('lockedLevel', { l: level.toUpperCase() }) : t('lockedUnit')
  return (
    <li className="relative">
      {/* O trecho do barbante deste folheto. Lado a lado, os trechos formam uma linha só. */}
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" className="absolute -inset-x-2 top-0 h-3 w-[calc(100%+1rem)]"><path d="M0 1 Q50 19 100 1" fill="none" stroke="var(--string)" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg>
      <div className={`relative h-full pt-4 ${isNext ? 'sway' : ''}`}>
      <span aria-hidden="true" className="absolute top-0 left-1/2 z-10 h-8 w-2.5 -translate-x-1/2 rounded-sm border-2 border-print bg-string" />
      <button type="button" disabled={!open} onClick={() => go(`licao-${lesson.id}`)}
        className={`flex h-full w-full flex-col rounded-sm border-2 p-3 pt-5 text-left ${open ? `border-print text-print hover:-translate-y-0.5 ${PAPERS[index]}` : 'border-line bg-surface text-muted [--cut:var(--surface)]'} transition-transform`}>
        <span className="text-base">{lesson.kind === 'review' ? t('review') : t('lesson', { n: index + 1 })}</span>
        <span className="font-print text-xl leading-tight">{lesson.title}</span>
        <Cover icon={lesson.icon} className="mx-auto my-3 w-20" />
        <span className="text-base leading-snug">{lesson.goal}</span>
        <span className={`mt-auto flex items-center gap-1.5 pt-3 text-base leading-tight font-bold ${isNext || going ? 'w-fit' : ''}`}>
          {!open && <Icon name="lock" size={18} />}{open && rec && !going && <Icon name="check" size={18} />}
          {open && (isNext || going) ? <span className="rounded-lg bg-print px-3 py-1.5 text-white">{status}</span> : status}
        </span>
      </button>
      </div>
    </li>
  )
}

function UnitBlock({ unit, units, open, onToggle }: { unit: Unit; units: Unit[]; open: boolean; onToggle(): void }) {
  const { t, progress, exams, examList, mastered } = useStore()
  const unitOpen = isUnitOpen(unit, units, progress, exams, mastered)
  const next = unitOpen ? nextLessonIndex(unit, progress) : -2
  const done = unit.lessons.filter((l) => progress[l.id]).length
  const exam = examList.find((e) => e.id === unitExamId(unit))
  const passed = exam && hasPassed(exam.id, exams)
  return (
    <section>
      <h2>
        <button type="button" aria-expanded={open} aria-controls={`corpo-${unit.id}`} onClick={onToggle} className={`flex w-full items-center gap-3 py-2 text-left ${unitOpen ? '' : 'text-muted'}`}>
          <span className="flex-1">
            <span className="block text-base font-normal text-muted">{t('unit', { n: unit.number })}{unitOpen && `, ${t('unitProgress', { a: done, b: unit.lessons.length })}`}</span>
            <span className={`block font-print leading-tight ${open ? 'text-3xl' : 'text-2xl'}`}>{unit.title}</span>
          </span>
          {!unitOpen ? <Icon name="lock" /> : passed ? <span className="grid size-9 place-items-center rounded-full bg-manga text-print"><Icon name="check" /></span> : null}
          <span aria-hidden="true" className={`text-3xl leading-none transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
        </button>
      </h2>
      {open && (
        <div id={`corpo-${unit.id}`} className="pb-8">
          <p className="max-w-prose">{unit.objective}</p>
          <ol className="relative mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3">
            {unit.lessons.map((l, i) => <Booklet key={l.id} unit={unit} lesson={l} index={i} isNext={i === next} unitOpen={unitOpen} />)}
          </ol>
          {next === -1 && <div className="mt-8 flex items-center gap-4"><Tito mood="open" className="w-28 text-ink [--cut:var(--ground)]" /><p className="flex-1">{t('unitDone')}</p></div>}
          {exam && <div className="mt-8"><ExamCard exam={exam} /></div>}
          <button type="button" onClick={() => go(`dialogo-${unit.id}`)} className="mt-4 flex w-full items-center gap-4 rounded-2xl rounded-bl-sm bg-ceu p-4 text-left text-print">
            <span className="flex-1"><span className="block font-print text-xl">{t('dialogue')}</span>{unit.dialogue.title}. {t('readDialogue')}</span><Icon name="sound" size={32} />
          </button>
        </div>
      )}
    </section>
  )
}

/** A unidade em que o aluno está: a primeira aberta com lição por fazer. */
export function useCurrentUnit(units: Unit[]): Unit {
  const { progress, exams, mastered, active } = useStore()
  const going = active && units.find((u) => u.lessons.some((l) => l.id === active.lessonId))
  const open = units.filter((u) => isUnitOpen(u, units, progress, exams, mastered))
  return going || (open.find((u, i) => i >= mastered && nextLessonIndex(u, progress) >= 0) ?? open.at(-1) ?? units[0]!)
}

/** Atalho para a lição da vez, sem precisar descer até a unidade. */
function ContinueCard({ unit }: { unit: Unit }) {
  const { t, progress, active, mastered } = useStore()
  const started = Boolean(active) || mastered > 0 || Object.keys(progress).some((id) => id.startsWith(`${unit.lang}-`))
  const names = useUnitName()
  const going = active ? unit.lessons.find((l) => l.id === active.lessonId) : undefined
  const lesson = going ?? unit.lessons[nextLessonIndex(unit, progress)]
  if (!lesson) return null
  return (
    <button type="button" onClick={() => go(`licao-${lesson.id}`)} className="flex w-full flex-wrap items-center gap-4 rounded-sm border-2 border-print bg-manga p-4 text-left text-print [--cut:var(--color-manga)]">
      <Cover icon={lesson.icon} className="w-14 shrink-0" />
      <span className="min-w-36 flex-1"><span className="block">{names.unit(unit)}, {lesson.kind === 'review' ? t('review').toLowerCase() : t('lesson', { n: unit.lessons.indexOf(lesson) + 1 }).toLowerCase()}</span><span className="block font-print text-xl leading-tight">{lesson.title}</span></span>
      <span className="ml-auto rounded-lg bg-print px-3 py-2 font-bold text-white">{going || started ? t('nextShort') : t('startLesson')}</span>
    </button>
  )
}

export function TrailScreen({ units }: { units: Unit[] }) {
  const { t, examList } = useStore()
  const current = useCurrentUnit(units)
  const [open, setOpen] = useState<string | null>(current.id)
  const levels = [...new Set(units.map((u) => u.level))]
  return (
    <div className="mx-auto grid max-w-3xl gap-8 px-4 py-6">
      <div className="grid gap-5"><StreakBar />{units.length > 1 && <ContinueCard unit={current} />}</div>
      {levels.map((level) => {
        const exam = examList.find((e) => e.kind === 'level' && e.level === level)
        return (
          <div key={level}>
            <h1 className="text-lg font-bold">{t(`lang_${current.lang}`).replace(/^./, (c) => c.toUpperCase())} {level.toUpperCase()}</h1>
            <p className="mb-4 max-w-prose text-muted">{t(`canDo_${level}`)}</p>
            <div className="divide-y-2 divide-line border-y-2 border-line">
              {units.filter((u) => u.level === level).map((u) => <UnitBlock key={u.id} unit={u} units={units} open={open === u.id} onToggle={() => setOpen(open === u.id ? null : u.id)} />)}
            </div>
            {exam && <div className="mt-6"><ExamCard exam={exam} /></div>}
          </div>
        )
      })}
    </div>
  )
}
