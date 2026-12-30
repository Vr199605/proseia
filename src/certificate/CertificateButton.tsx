import { useState } from 'react'
import { Tito } from '../components/Tito'
import { Button, Notice } from '../components/ui'
import { EXAM_SKILLS, percent, totalScore, type ExamRecord } from '../engine/exam'
import { useStore } from '../store'
import { buildCertificate } from './pdf'
import { saveFile } from './save'

const titoSvg = async () => (await import('react-dom/server')).renderToStaticMarkup(<Tito mood="open" />)
  .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1150" height="800" color="#231a3d" ')
  .replaceAll('var(--cut)', '#ffc933')

export function CertificateButton({ record }: { record: ExamRecord }) {
  const { t, settings, certName, setCertName } = useStore()
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const name = certName.normalize('NFC').trim()
  // As fontes do PDF cobrem o alfabeto latino. Fora dele, o nome sairia em branco.
  const printable = /^[\u0020-\u024f\u1e00-\u1eff\u2019]*$/.test(name)
  const make = async () => {
    setState('busy')
    try {
      const pct = (s: { correct: number; total: number } | null) => (s ? `${percent(s)}%` : t('notRated'))
      const language = t(`lang_${record.lang}`)
      const blob = await buildCertificate({
        title: t('certTitle', { level: record.level.toUpperCase() }), presentedTo: t('certTo'), name,
        body: t('certBody', { lang: language, level: record.level.toUpperCase() }),
        scores: [{ label: t('total'), value: pct(totalScore(record)) }, ...EXAM_SKILLS.map((s) => ({ label: t(`skill_${s}`), value: pct(record.bySkill[s]) }))],
        date: new Date(record.finishedAt).toLocaleDateString(settings.ui === 'pt' ? 'pt-BR' : settings.ui, { dateStyle: 'long' }),
        disclaimer: t('certDisclaimer'),
      }, await titoSvg())
      const saved = await saveFile(`proseia-${record.lang}-${record.level}.pdf`, blob)
      setState(saved ? 'done' : 'idle')
    } catch (e) {
      console.error(e)
      setState('error')
    }
  }
  return (
    <form className="grid gap-3 rounded-2xl border-2 border-line p-4" onSubmit={(e) => { e.preventDefault(); if (name && printable) void make() }}>
      <h2 className="font-print text-xl">{t('certHeading')}</h2>
      <label htmlFor={`nome-${record.id}`} className="grid gap-1">{t('certName')}
        <input id={`nome-${record.id}`} value={certName} maxLength={60} autoComplete="name" onChange={(e) => setCertName(e.target.value)} className="min-h-12 rounded-xl border-2 border-line bg-surface px-4 text-lg focus:border-ink" />
      </label>
      {!printable && <Notice tone="bad">{t('certChars')}</Notice>}
      <Button type="submit" disabled={!name || !printable || state === 'busy'}>{t(state === 'busy' ? 'certBusy' : 'certDownload')}</Button>
      {state === 'done' && <Notice>{t('certDone')}</Notice>}
      {state === 'error' && <Notice tone="bad">{t('certError')}</Notice>}
      <p className="text-base text-muted">{t('certDisclaimer')}</p>
    </form>
  )
}
