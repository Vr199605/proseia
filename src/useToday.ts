import { useEffect, useState } from 'react'
import { localDay } from './engine/streak'

/** O dia de hoje, que muda sozinho: com o app aberto na virada, a tela acompanha. */
export function useToday(): string {
  const [day, setDay] = useState(() => localDay(new Date()))
  useEffect(() => {
    const check = () => setDay(localDay(new Date()))
    check()
    const id = setInterval(check, 15_000)
    // Aba em segundo plano atrasa o relógio: ao voltar, confere na hora.
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])
  return day
}
