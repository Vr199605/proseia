import { useMemo, useState } from 'react'
import { Button, Listen } from '../components/ui'
import { Bubble } from '../exercises/parts'
import type { Unit } from '../content/schema'
import { normalize } from '../engine/text'
import { go } from '../router'
import { useCurrentUnit } from './Trail'
import { useStore, useUnitName } from '../store'

const fold = (s: string) => normalize(s).normalize('NFD').replace(/\p{M}/gu, '')

export function VocabScreen({ units }: { units: Unit[] }) {
  const { t } = useStore()
  const current = useCurrentUnit(units)
  const names = useUnitName()
  const [q, setQ] = useState('')
  const [unitId, setUnitId] = useState(units.length > 1 ? current.id : '')
  const all = useMemo(() => units.flatMap((u) => u.vocabulary.map((v) => ({ ...v, unit: u }))), [units])
  // A busca olha o curso inteiro. Sem busca, vale a unidade escolhida.
  const found = all.filter((v) => (q || !unitId || v.unit.id === unitId) && fold(`${v.term} ${v.native}`).includes(fold(q)))
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-print text-3xl">{t('vocabTitle')}</h1>
      <input id="busca" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} placeholder={t('search')} className="mt-4 min-h-12 w-full rounded-xl border-2 border-line bg-surface px-4 text-lg placeholder:text-muted focus:border-ink" />
      {units.length > 1 && !q && <label htmlFor="unidade" className="mt-3 flex items-center gap-3">{t('chooseUnit')}<select id="unidade" value={unitId} onChange={(e) => setUnitId(e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-3 text-lg"><option value="">{t('allUnits')}</option>{units.map((u) => <option key={u.id} value={u.id}>{names.unit(u)}: {u.title}</option>)}</select></label>}
      {found.length === 0 && <div className="grid justify-items-start gap-2 py-8" role="status"><p>{t('noMatch', { q })}</p><Button look="soft" onClick={() => setQ('')}>{t('clear')}</Button></div>}
      <ul className="mt-2 divide-y divide-line">
        {found.map((v) => (
          <li key={v.unit.id + v.term} className="flex items-start gap-2 py-3">
            <Listen text={v.term} lang={v.unit.lang} audioUrl={v.audioUrl} />
            <div className="flex-1 pt-1.5"><p><strong lang={v.unit.lang} className="text-lg">{v.term}</strong> <span className="text-muted">{v.native}</span></p><div className="flex items-center gap-1"><div className="flex-1"><p lang={v.unit.lang}>{v.example.target}</p><p className="text-base text-muted">{v.example.native}</p></div><Listen text={v.example.target} lang={v.unit.lang} audioUrl={v.example.audioUrl} /></div></div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GrammarScreen({ units }: { units: Unit[] }) {
  const { t } = useStore()
  const current = useCurrentUnit(units)
  const names = useUnitName()
  const [q, setQ] = useState('')
  const [unitId, setUnitId] = useState(units.length > 1 ? current.id : '')
  // Igual à tela Palavras: a busca olha o curso inteiro; sem busca, vale a unidade escolhida.
  const found = units.flatMap((u) => {
    if (!q) return !unitId || u.id === unitId ? [{ u, grammar: u.grammar }] : []
    const grammar = u.grammar.filter((g) => fold([g.title, ...g.explanation, ...g.examples.flatMap((e) => [e.target, e.native])].join(' ')).includes(fold(q)))
    return grammar.length ? [{ u, grammar }] : []
  })
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-print text-3xl">{t('grammarTitle')}</h1>
      <input id="busca-gramatica" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('searchGrammar')} placeholder={t('searchGrammar')} className="mt-4 min-h-12 w-full rounded-xl border-2 border-line bg-surface px-4 text-lg placeholder:text-muted focus:border-ink" />
      {units.length > 1 && !q && <label htmlFor="unidade-gramatica" className="mt-3 flex items-center gap-3">{t('chooseUnit')}<select id="unidade-gramatica" value={unitId} onChange={(e) => setUnitId(e.target.value)} className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-3 text-lg"><option value="">{t('allUnits')}</option>{units.map((u) => <option key={u.id} value={u.id}>{names.unit(u)}: {u.title}</option>)}</select></label>}
      {found.length === 0 && <div className="grid justify-items-start gap-2 py-8" role="status"><p>{t('noGrammar', { q })}</p><Button look="soft" onClick={() => setQ('')}>{t('clear')}</Button></div>}
      {found.map(({ u, grammar }) => (
        <section key={u.id} className="mt-4">
          <h2 className="mt-6 text-lg font-bold">{names.unit(u)}: {u.title}</h2>
          {grammar.map((g, i) => (
            <details key={g.id} open={i === 0 && u === current} className="group border-b-2 border-line">
              <summary className="flex min-h-14 list-none items-center justify-between gap-3 py-2 font-print text-xl">{g.title}<span aria-hidden="true" className="text-3xl leading-none transition-transform group-open:rotate-45">+</span></summary>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 pb-6">
                {g.explanation.map((p) => <p key={p} className="max-w-prose">{p}</p>)}
                {g.table && (
                  <div className="min-w-0 overflow-x-auto" tabIndex={0} role="group" aria-label={g.title}><table className="w-full max-w-lg text-left">
                    <thead><tr>{g.table.head.map((h) => <th key={h} scope="col" className="border-b-2 border-ink py-1.5 pr-3">{h}</th>)}</tr></thead>
                    <tbody>{g.table.rows.map((r) => <tr key={r[0]} className="border-b border-line">{r.map((c, j) => j === 0 ? <th key={j} scope="row" className="py-2 pr-3 font-normal text-muted">{c}</th> : <td key={j} lang={u.lang} className="py-2 pr-3 font-semibold">{c}</td>)}</tr>)}</tbody>
                  </table></div>
                )}
                <ul className="grid gap-1">{g.examples.map((e) => <li key={e.target} className="flex items-center gap-1"><Listen text={e.target} lang={u.lang} audioUrl={e.audioUrl} /><p><span lang={u.lang} className="font-semibold">{e.target}</span><br /><span className="text-muted">{e.native}</span></p></li>)}</ul>
                {g.watchOut && <p className="rounded-xl bg-rosa px-4 py-3 text-print"><strong>{t('watchOut')}:</strong> {g.watchOut}</p>}
              </div>
            </details>
          ))}
        </section>
      ))}
    </div>
  )
}

export function DialogueScreen({ unit }: { unit: Unit }) {
  const { t } = useStore()
  const [show, setShow] = useState(true)
  const d = unit.dialogue
  const me = d.lines[1]?.who
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <Button look="plain" className="-ml-4" onClick={() => go('trilha')}>{t('back')}</Button>
      <h1 className="font-print text-3xl">{d.title}</h1>
      <p className="mt-1">{d.setting}</p>
      <label className="mt-3 flex min-h-11 w-fit items-center gap-3"><input id="traducao" type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-5 accent-[var(--ink)]" />{t('showTranslation')}</label>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {[false, true].map((slow) => <Listen key={String(slow)} big slow={slow} label={slow ? undefined : t('playAll')} context={d.title} text={d.lines.map((l) => l.text).join(' ')} lines={d.lines} lang={unit.lang} />)}
      </div>
      <ol className="mt-3 grid gap-3">
        {d.lines.map((l, i) => <li key={i}><Bubble who={l.who} text={l.text} mine={l.who === me} lang={unit.lang}><span className="flex shrink-0"><Listen text={l.text} lang={unit.lang} audioUrl={l.audioUrl} /><Listen slow text={l.text} lang={unit.lang} audioUrl={l.audioUrl} /></span></Bubble>{show && <p className={`max-w-[88%] px-1 pt-0.5 text-base text-muted ${l.who === me ? 'ml-auto text-right' : ''}`}>{l.native}</p>}</li>)}
      </ol>
    </div>
  )
}
