import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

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

// jsdom doesn't lay out or scroll anything: every width and scroll position
// is 0, and elements have no scrollBy. So the row's layout is faked before it
// first appears: the width it shows, the width of all its photos together, and
// how far it's scrolled. scrollBy is replaced to record how far the row is
// asked to scroll, and scrollRowTo moves the row as a visitor would, firing a
// scroll event. The fakes are removed when the test ends.
function fakeRowLayout({ visibleWidth = 600, fullWidth = 1800 } = {}) {
  let scrolledTo = 0
  const scrollBy = vi.fn()
  const spies = [
    vi
      .spyOn(Element.prototype, 'clientWidth', 'get')
      .mockReturnValue(visibleWidth),
    vi
      .spyOn(Element.prototype, 'scrollWidth', 'get')
      .mockReturnValue(fullWidth),
    vi
      .spyOn(Element.prototype, 'scrollLeft', 'get')
      .mockImplementation(() => scrolledTo),
  ]
  Object.defineProperty(Element.prototype, 'scrollBy', {
    value: scrollBy,
    configurable: true,
  })
  onTestFinished(() => {
    spies.forEach((spy) => spy.mockRestore())
    Reflect.deleteProperty(Element.prototype, 'scrollBy')
  })

  return {
    scrollBy,
    scrollRowTo(left: number) {
      scrolledTo = left
      fireEvent.scroll(screen.getByRole('region', { name: 'Photos' }))
    },
  }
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
    const { scrollBy } = fakeRowLayout()
    render(<PhotoRow photos={photos} />)

    await user.click(screen.getByRole('button', { name: 'Next photos' }))

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: 600 })
  })

  // A different width from the Next test's, so the distance is shown to come
  // from the row's own width rather than a fixed number. The row starts part
  // way along, so there's somewhere to go back to.
  it('scrolls back by the width it shows with Previous photos', async () => {
    const user = userEvent.setup()
    const { scrollBy, scrollRowTo } = fakeRowLayout({ visibleWidth: 450 })
    render(<PhotoRow photos={photos} />)
    scrollRowTo(450)

    await user.click(screen.getByRole('button', { name: 'Previous photos' }))

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: -450 })
  })

  // A button that can't move the row any further is switched off, so it's
  // clear there's no more to see that way.
  describe('at the start of the row', () => {
    it('switches off Previous photos, leaving Next photos on', () => {
      fakeRowLayout()

      render(<PhotoRow photos={photos} />)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Next photos' })).toBeEnabled()
    })

    // Scrolling back by hand, not only with Previous photos.
    it('switches Previous photos off again once scrolled back to it', () => {
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)

      scrollRowTo(0)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeDisabled()
    })
  })

  describe('at the end of the row', () => {
    it('switches off Next photos, leaving Previous photos on', () => {
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)

      scrollRowTo(1200)

      expect(screen.getByRole('button', { name: 'Next photos' })).toBeDisabled()
      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeEnabled()
    })

    // On screens with more than one device pixel to a CSS pixel, a row
    // scrolled all the way can stop a fraction of a pixel short of the end.
    // A whole pixel short is the furthest that still counts.
    it('counts a row up to a pixel short of the end as at the end', () => {
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)

      scrollRowTo(1199)

      expect(screen.getByRole('button', { name: 'Next photos' })).toBeDisabled()
    })

    it("doesn't count a row more than a pixel short as at the end", () => {
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)

      scrollRowTo(1198.5)

      expect(screen.getByRole('button', { name: 'Next photos' })).toBeEnabled()
    })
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

  // Two is the fewest photos with somewhere to scroll to, when they're wider
  // together than the row.
  describe('with two photos', () => {
    it('shows the Previous photos and Next photos buttons', () => {
      fakeRowLayout({ visibleWidth: 600, fullWidth: 1200 })

      render(<PhotoRow photos={photos.slice(0, 2)} />)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Next photos' }),
      ).toBeInTheDocument()
    })
  })

  // On a wide screen a few photos can all fit side by side, leaving nothing
  // to scroll to, so the buttons would do nothing.
  describe('when every photo fits in the row', () => {
    it('shows no Previous photos or Next photos buttons', () => {
      fakeRowLayout({ visibleWidth: 1800, fullWidth: 1800 })

      render(<PhotoRow photos={photos} />)

      expect(
        screen.queryByRole('button', { name: 'Previous photos' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Next photos' }),
      ).not.toBeInTheDocument()
    })
  })
})
