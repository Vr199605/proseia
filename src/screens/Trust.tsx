import { useEffect } from 'react'
import { Button } from '../components/ui'
import { ISSUES, TRUST } from '../i18n/trust'
import { go } from '../router'
import { useStore } from '../store'

export function TrustSection() {
  const { settings } = useStore()
  const x = TRUST[settings.ui]
  const link = 'inline-flex min-h-11 items-center font-bold underline underline-offset-4'
  return (
    <section className="bg-white px-5 py-10">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-print text-3xl">{x.title}</h2>
        <div className="mt-3">{x.faq.map(([q, a]) => <details key={q} className="border-b-2 border-print/20"><summary className="min-h-12 py-3 text-lg font-bold">{q}</summary><p className="pb-4 text-lg">{a}</p></details>)}</div>
        <h3 className="mt-6 font-print text-2xl">{x.contactTitle}</h3>
        <p className="mt-1">{x.contact}</p>
        <a href={ISSUES} target="_blank" rel="noreferrer" className={link}>{x.contactLink}</a>
        <p className="mt-3 flex gap-6"><a href="#privacidade" className={link}>{x.privacy}</a><a href="#termos" className={link}>{x.terms}</a></p>
      </div>
    </section>
  )
}

/** Privacidade e termos abrem sem curso escolhido. */
export function LegalScreen({ page }: { page: 'privacidade' | 'termos' }) {
  const { t, settings } = useStore()
  const x = TRUST[settings.ui]
  useEffect(() => { window.scrollTo(0, 0) }, [page])
  return (
    <main className="mx-auto grid max-w-xl content-start gap-4 px-5 py-6">
      <Button look="soft" className="justify-self-start" onClick={() => go('inicio')}>{t('back')}</Button>
      <h1 className="font-print text-3xl">{page === 'termos' ? x.terms : x.privacy}</h1>
      {page === 'termos'
        ? <ul className="grid list-disc gap-2 pl-5">{x.termsList.map((l) => <li key={l}>{l}</li>)}</ul>
        : <><p>{t('dataText')}</p><p>{x.hosting}</p></>}
    </main>
  )
}
