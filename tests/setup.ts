import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
afterEach(cleanup)
Element.prototype.scrollIntoView = () => {}
window.scrollTo = () => {}
