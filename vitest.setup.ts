import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no ResizeObserver, though every browser the site supports has
// one. This one never reports a change, so components that watch their size
// can render. Tests that need a size to change fake their own.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom doesn't scroll, so it has no scrollIntoView either. This one does
// nothing, so components that bring an element into view can run. Tests that
// need to see it called spy on it.
Element.prototype.scrollIntoView ??= function () {}

afterEach(() => {
  cleanup()
})
