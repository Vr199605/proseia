import { useState } from 'react'
import { Button, Notice } from '../components/ui'
import { canRecognize, canSpeak } from '../speech'
import { lessonTotal } from '../content'
import { go } from '../router'
import { useStore } from '../store'
import type { Settings } from '../storage/db'
import { VoiceSettings } from './VoiceSettings'
import { UiLangPicker } from './Welcome'

function Toggle({ id, label, hint, on, onChange, disabled }: { id: string; label: string; hint: string; on: boolean; onChange(v: boolean): void; disabled: boolean }) {
  return (
    <label htmlFor={id} className="flex min-h-14 items-center gap-4 py-2">
      <span className="flex-1"><strong>{label}</strong><br /><span className="text-base text-muted">{hint}</span></span>
      <input id={id} type="checkbox" role="switch" checked={on && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
        className="relative h-8 w-14 shrink-0 appearance-none rounded-full border-2 border-ink bg-surface transition-colors before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-ink before:transition-transform checked:bg-main checked:before:translate-x-6 checked:before:bg-on-main disabled:border-line disabled:before:bg-line" />
    </label>
  )
}

export function SettingsScreen() {
  const { t, settings, setSettings, erase, native } = useStore()
  const [step, setStep] = useState<'idle' | 'ask' | 'done'>('idle')
  const themes: [Settings['theme'], string][] = [['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]]
  const box = 'border-b-2 border-line py-5'
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="font-print text-3xl">{t('settingsTitle')}</h1>
      <section className={box}><h2 className="mb-1 font-bold">{t('uiLang')}</h2><UiLangPicker /></section>
      <fieldset className={box}>
        <legend className="float-left mb-1 w-full font-bold">{t('theme')}</legend>
        <div className="clear-both flex flex-wrap gap-x-6">{themes.map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-2"><input id={`tema-${v}`} type="radio" name="tema" checked={settings.theme === v} onChange={() => setSettings({ theme: v })} className="size-5 accent-[var(--ink)]" />{l}</label>)}</div>
      </fieldset>
      <section className={box}>
        <Toggle id="ouvir" label={t('audioOn')} hint={t(canSpeak() ? 'audioHint' : 'noAudio')} on={settings.audio} disabled={!canSpeak()} onChange={(audio) => setSettings({ audio })} />
        <Toggle id="falar" label={t('micOn')} hint={t(canRecognize() ? 'micHint' : 'noMic')} on={settings.mic} disabled={!canRecognize()} onChange={(mic) => setSettings({ mic })} />
      </section>
      <VoiceSettings />
      {settings.course === 'pt' && <fieldset className={box}><legend className="float-left mb-1 w-full font-bold">{t('explainSetting')}</legend><div className="clear-both flex flex-wrap gap-x-6">{([['en', 'English'], ['es', 'Español']] as const).map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-2"><input id={`explica-${v}`} type="radio" name="explica" checked={settings.explain === v} onChange={() => setSettings({ explain: v })} className="size-5 accent-[var(--ink)]" />{l}</label>)}</div>{native !== settings.explain && <div className="clear-both pt-2"><Notice>{t('explainLocked', { lang: native === 'es' ? 'Español' : 'English' })}</Notice></div>}</fieldset>}
      {settings.course && lessonTotal(settings.course) > 6 && <section className={`grid gap-3 ${box}`}><h2 className="font-bold">{t('placeName')}</h2><p>{t('placeRedoHint')}</p><Button look="soft" className="justify-self-start" onClick={() => go('nivelamento')}>{t('placeRedo')}</Button></section>}
      <section className="grid gap-3 py-5">
        <h2 className="font-bold">{t('dataTitle')}</h2><p>{t('dataText')}</p>
        {step === 'ask'
          ? <div className="grid gap-3 rounded-xl bg-bad-bg p-4" role="alertdialog" aria-label={t('erase')}><p>{t('eraseConfirm')}</p><div className="flex flex-wrap gap-2"><Button look="danger" onClick={() => { erase(); setStep('done') }}>{t('eraseYes')}</Button><Button look="soft" autoFocus onClick={() => setStep('idle')}>{t('cancel')}</Button></div></div>
          : <Button look="soft" className="justify-self-start" onClick={() => setStep('ask')}>{t('erase')}</Button>}
        {step === 'done' && <Notice>{t('erased')}</Notice>}
      </section>
    </div>
  )
}
