import type { Lesson } from '../content/schema'

const cut = { fill: 'none', stroke: 'var(--cut)', strokeWidth: 3, strokeLinecap: 'round' as const }
/** Gravuras das capas dos folhetos. */
const COVERS: Record<Lesson['icon'], React.ReactNode> = {
  sun: <><path d="M40 6l5 13 12-8-2 14 14-1-9 11 14 5-14 5 9 11-14-1 2 14-12-8-5 13-5-13-12 8 2-14-14 1 9-11-14-5 14-5-9-11 14 1-2-14 12 8z" fill="currentColor" /><circle cx="40" cy="40" r="15" fill="var(--cut)" /><circle cx="35" cy="38" r="2" fill="currentColor" /><circle cx="45" cy="38" r="2" fill="currentColor" /><path d="M34 44q6 5 12 0" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" /></>,
  mirror: <><path d="M4 72c0-15 6-23 17-23s17 8 17 23zM42 72c0-15 6-23 17-23s17 8 17 23z" fill="currentColor" /><circle cx="21" cy="32" r="14" fill="currentColor" /><circle cx="59" cy="32" r="14" fill="currentColor" /><path d="M28 9h30v14H46l-6 7v-7H28z" fill="currentColor" stroke="var(--cut)" strokeWidth="3" /><path d="M34 16h2M42 16h2M50 16h2" {...cut} /><path d="M17 36q4 4 9 1M54 37q5 3 9-1M13 60v12M29 60v12M51 60v12M67 60v12" {...cut} /></>,
  globe: <><circle cx="40" cy="38" r="29" fill="currentColor" /><path d="M12 38h56M40 9c-13 16-13 42 0 58M40 9c13 16 13 42 0 58M17 22q23 11 46 0M17 54q23-11 46 0" {...cut} /><path d="M24 72h32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></>,
  tools: <><path d="M18 74V34h9v40zM10 14h26v18H10zM36 18h7v9h-7z" fill="currentColor" /><path d="M48 74V36c-5-2-7-7-7-14 0-8 5-14 11-14s11 6 11 14c0 7-2 12-7 14v38z" fill="currentColor" /><path d="M15 20h14M15 26h9M52 16v10M52 42v24M22.500 42v24" {...cut} /></>,
  key: <><path d="M26 10a17 17 0 1 0 7 32l6 6v8h8v8h8v8h14V60L43 34a17 17 0 0 0-17-24z" fill="currentColor" /><circle cx="24" cy="25" r="6" fill="var(--cut)" /><path d="M41 41l20 20M12 30q2 6 7 8" {...cut} /></>,
  house: <><path d="M40 8L6 38h9v32h50V38h9z" fill="currentColor" /><path d="M33 70V50h14v20" fill="var(--cut)" /><path d="M24 40h8M48 40h8" {...cut} /></>,
  camera: <><path d="M6 22h16l6-10h24l6 10h16v46H6z" fill="currentColor" /><circle cx="40" cy="44" r="15" fill="var(--cut)" /><circle cx="40" cy="44" r="9" fill="currentColor" /><path d="M62 30h5" {...cut} /></>,
  bag: <><path d="M12 28h56l5 44H7z" fill="currentColor" /><path d="M26 34V20a14 14 0 0 1 28 0v14" fill="none" stroke="currentColor" strokeWidth="6" /><path d="M26 34v4M54 34v4M20 58h40" {...cut} /></>,
  face: <><path d="M12 44C8 16 24 6 40 6s32 10 28 38l-6 8H18z" fill="currentColor" /><path d="M20 38c12 0 20-4 24-10 4 6 10 10 16 10v8a20 24 0 0 1-40 0z" fill="var(--cut)" stroke="currentColor" strokeWidth="3" /><path d="M31 46h1M48 46h1M33 58q7 5 14 0" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></>,
  clock: <><circle cx="40" cy="40" r="33" fill="currentColor" /><path d="M40 20v20l13 9M40 12v1M40 67v1M12 40h1M67 40h1" {...cut} strokeWidth={4} /></>,
  calendar: <><path d="M8 16h64v56H8z" fill="currentColor" /><path d="M22 8v14M58 8v14" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /><path d="M8 30h64M20 42h8M36 42h8M52 42h8M20 56h8M36 56h8" {...cut} /></>,
  moon: <><path d="M52 8a34 34 0 1 0 20 46A30 30 0 0 1 52 8z" fill="currentColor" /><path d="M64 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor" /><path d="M22 44q4 5 9 1" {...cut} /></>,
  cup: <><path d="M12 30h44v26a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14z" fill="currentColor" /><path d="M56 36h6a8 8 0 0 1 0 18h-7" fill="none" stroke="currentColor" strokeWidth="6" /><path d="M26 8q-5 7 0 14M40 8q-5 7 0 14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /><path d="M20 38v16" {...cut} /></>,
  heart: <><path d="M40 72C14 52 6 40 6 27A17 17 0 0 1 40 20a17 17 0 0 1 34 7c0 13-8 25-34 45z" fill="currentColor" /><path d="M16 28q1-8 8-9" {...cut} /></>,
  plate: <><circle cx="40" cy="42" r="23" fill="currentColor" /><circle cx="40" cy="42" r="13" {...cut} /><path d="M7 12v14q0 6 5 6v38M17 12v14q0 6-5 6M12 12v14M70 70V12q-8 6-6 28h6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></>,
  coin: <><circle cx="30" cy="44" r="25" fill="currentColor" /><circle cx="54" cy="32" r="22" fill="currentColor" stroke="var(--cut)" strokeWidth="3" /><path d="M54 20v24M60 25q-12-4-12 2t6 5 6 5-12 2" {...cut} /></>,
  building: <><path d="M10 72V14h34v58zM48 72V32h24v40z" fill="currentColor" /><path d="M18 24h5M31 24h5M18 36h5M31 36h5M18 48h5M31 48h5M56 42h8M56 52h8M27 72V60" {...cut} /></>,
  pin: <><path d="M40 74C24 54 14 42 14 30a26 26 0 0 1 52 0c0 12-10 24-26 44z" fill="currentColor" /><circle cx="40" cy="30" r="10" fill="var(--cut)" /></>,
  arrows: <><path d="M36 74V20h8v54z" fill="currentColor" /><path d="M8 26l12-12h48v24H20z" fill="currentColor" /><path d="M12 44h48l10 9-10 9H12z" fill="currentColor" /><path d="M28 26h30M22 53h30" {...cut} /></>,
  bus: <><path d="M8 14h64v48H8z" fill="currentColor" /><circle cx="24" cy="64" r="8" fill="currentColor" /><circle cx="56" cy="64" r="8" fill="currentColor" /><path d="M15 22h14v14H15zM34 22h14v14H34zM53 22h12v14H53z" fill="var(--cut)" /><path d="M14 48h10M56 48h10" {...cut} /></>,
  ball: <><circle cx="40" cy="40" r="32" fill="currentColor" /><path d="M40 26l13 9-5 15H32l-5-15zM40 26V9M53 35l17-6M48 50l11 15M32 50L21 65M27 35l-17-6" {...cut} /></>,
  shirt: <><path d="M28 10L6 24l8 16 8-4v36h36V36l8 4 8-16-22-14q-12 10-24 0z" fill="currentColor" /><path d="M40 28v1M40 40v1M40 52v1M28 62h24" {...cut} /></>,
  cloud: <><path d="M20 50a14 14 0 0 1 0-28 20 20 0 0 1 38-2 15 15 0 0 1 2 30z" fill="currentColor" /><path d="M24 58l-4 12M40 58l-4 12M56 58l-4 12" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><path d="M20 38h22" {...cut} /></>,
  cross: <><path d="M28 8h24v20h20v24H52v20H28V52H8V28h20z" fill="currentColor" /><path d="M40 20v40M20 40h40" {...cut} /></>,
  pill: <><path d="M14 66a17 17 0 0 1 0-24l28-28a17 17 0 0 1 24 24L38 66a17 17 0 0 1-24 0z" fill="currentColor" /><path d="M28 28l24 24M50 18q6-1 9 3" {...cut} /></>,
  phone: <><path d="M22 6h36v68H22z" fill="currentColor" /><path d="M28 14h24v44H28z" fill="var(--cut)" /><path d="M34 26h12M34 34h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><path d="M38 66h4" {...cut} /></>,
  road: <><path d="M30 8h20l22 64H8z" fill="currentColor" /><path d="M40 16v8M40 34v10M40 54v12" {...cut} strokeWidth={5} /></>,
  suitcase: <><path d="M28 22V10h24v12h-6v-6H34v6z" fill="currentColor" /><path d="M8 22h64v46H8z" fill="currentColor" /><path d="M20 26v38M60 26v38M27 36h26M27 45h16M27 54h21" {...cut} /></>,
}
export const Cover = ({ icon, className }: { icon: Lesson['icon']; className?: string }) => <svg viewBox="0 0 80 80" className={className} aria-hidden="true">{COVERS[icon]}</svg>

const LINE = {
  trail: 'M3 6q9 6 18 0M6 8v11h5V9M14 9v7h5V8',
  words: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h4',
  notebook: 'M6 3h12v18H6zM3 8h5M3 12h5M3 16h5M12 9l4 4M16 9l-4 4',
  exam: 'M6 3h9l4 4v14H6zM9 12l2 2 4-4M9 18h6',
  grammar: 'M4 19L10 5l6 14M6.500 14h7M18 9v10M15.500 12h5',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5',
  sound: 'M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M18.500 6.500q4 5.500 0 11',
  slow: 'M4 9v6h4l5 4V5L8 9zM17 12h4',
  stop: 'M7 7h10v10H7z',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  close: 'M6 6l12 12M18 6L6 18', check: 'M5 13l5 5L20 7', back: 'M14 5l-7 7 7 7', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
}
export type IconName = keyof typeof LINE
export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={LINE[name]} /></svg>
)
