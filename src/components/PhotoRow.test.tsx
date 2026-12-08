import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { PhotoRow } from '@/components/PhotoRow'
import type { Piece } from '@/lib/piece'

// Three photos of a model airliner, in the curator's order.
const photos: Piece['images'] = [
  {
    src: { src: '/connie-side.jpg', width: 100, height: 100 },
    alt: 'Silver four-engined airliner model on a stand, from the side',
  },
  {
    src: { src: '/connie-tail.jpg', width: 100, height: 100 },
    alt: "Close-up of the model airliner's triple tail fins",
  },
  {
    src: { src: '/connie-stand.jpg', width: 100, height: 100 },
    alt: "The chrome stand, with the maker's plate on its base",
  },
]

// jsdom doesn't lay out or scroll the page, so the row is given a visible
// width, and its scrollBy is replaced to record how far it's asked to scroll.
function fakeScrolling(row: HTMLElement, { visibleWidth = 600 } = {}) {
  const scrollBy = vi.fn()
  Object.defineProperty(row, 'clientWidth', { value: visibleWidth })
  Object.defineProperty(row, 'scrollBy', { value: scrollBy })
  return scrollBy
}

describe('PhotoRow', () => {
  // The row scrolls sideways. Keyboard users need to reach it to scroll it
  // with the arrow keys, and screen readers announce it by its name. The
  // photos become buttons, each its own Tab stop, in BOB-57.
  it('is a named area, Photos, that Tab reaches', async () => {
    const user = userEvent.setup()
    render(<PhotoRow photos={photos} />)

    await user.tab()

    expect(document.activeElement).toHaveRole('region')
    expect(document.activeElement).toHaveAccessibleName('Photos')
  })

  // A whole screen's width at a time, so the photo half seen at the edge comes
  // fully into view.
  it('scrolls on by the width it shows with Next photos', async () => {
    const user = userEvent.setup()
    render(<PhotoRow photos={photos} />)
    const scrollBy = fakeScrolling(
      screen.getByRole('region', { name: 'Photos' }),
    )

    await user.click(screen.getByRole('button', { name: 'Next photos' }))

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: 600 })
  })

  // A different width from the Next test's, so the distance is shown to come
  // from the row's own width rather than a fixed number.
  it('scrolls back by the width it shows with Previous photos', async () => {
    const user = userEvent.setup()
    render(<PhotoRow photos={photos} />)
    const scrollBy = fakeScrolling(
      screen.getByRole('region', { name: 'Photos' }),
      { visibleWidth: 450 },
    )

    await user.click(screen.getByRole('button', { name: 'Previous photos' }))

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: -450 })
  })

  // With nothing to scroll to, the buttons would do nothing.
  describe('with one photo', () => {
    it('shows no Previous photos or Next photos buttons', () => {
      render(<PhotoRow photos={photos.slice(0, 1)} />)

      expect(
        screen.queryByRole('button', { name: 'Previous photos' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Next photos' }),
      ).not.toBeInTheDocument()
    })
  })

  // Two is the fewest photos with somewhere to scroll to.
  describe('with two photos', () => {
    it('shows the Previous photos and Next photos buttons', () => {
      render(<PhotoRow photos={photos.slice(0, 2)} />)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Next photos' }),
      ).toBeInTheDocument()
    })
  })
})
