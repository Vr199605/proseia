import { useSyncExternalStore } from 'react'

const read = () => window.location.hash.slice(1)
const subscribe = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(subscribe, read)
export function go(route: string) {
  window.location.hash = route
  window.scrollTo(0, 0)
}
