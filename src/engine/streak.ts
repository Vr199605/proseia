/** Dias no formato AAAA-MM-DD, sempre no fuso do aluno. */
export const DAYS_OFF_PER_WEEK = 2

export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`)
export const addDay = (day: string, n = 1) => new Date(toUtc(day) + n * 86_400_000).toISOString().slice(0, 10)
/** Segunda-feira da semana do dia. */
const weekOf = (day: string) => addDay(day, -((new Date(toUtc(day)).getUTCDay() + 6) % 7))

export interface Streak {
  /** Dias estudados na sequência atual. Folga não soma, mas também não zera. */
  days: number
  studiedToday: boolean
  /** Folgas que ainda podem ser usadas nesta semana (segunda a domingo). */
  daysOffLeft: number
}

export function computeStreak(practiced: string[], today: string): Streak {
  const set = new Set(practiced.filter((d) => d <= today))
  const studiedToday = set.has(today)
  const first = [...set].sort()[0]
  let days = 0
  let off = 0
  let week = ''
  if (first) {
    // Hoje só entra na conta se já houve estudo: o dia ainda não acabou.
    for (let d = first; d <= today; d = addDay(d)) {
      if (weekOf(d) !== week) { week = weekOf(d); off = 0 }
      if (set.has(d)) { if (days === 0) off = 0; days++ }
      else if (d !== today && days > 0 && ++off > DAYS_OFF_PER_WEEK) { days = 0; off = 0 }
    }
  }
  return { days, studiedToday, daysOffLeft: DAYS_OFF_PER_WEEK - (days ? off : 0) }
}
