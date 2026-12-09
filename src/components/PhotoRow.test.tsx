import { act, fireEvent, render, screen, within } from '@testing-library/react'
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
// scroll event. resizeRowTo changes the width the row shows, as turning a
// phone sideways does, and reports it to whatever is observing the row's size,
// as a browser's ResizeObserver would. watchedElements lists the elements whose
// size is still being watched. The fakes are removed when the test ends.
function fakeRowLayout({ visibleWidth = 600, fullWidth = 1800 } = {}) {
  let shownWidth = visibleWidth
  let scrolledTo = 0
  const scrollBy = vi.fn()
  // Each element being watched, with the observer watching it.
  let watching: {
    observer: ResizeObserver
    target: Element
    callback: ResizeObserverCallback
  }[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        watching.push({ observer: this, target, callback: this.callback })
      }
      unobserve(target: Element) {
        watching = watching.filter(
          (watch) => watch.observer !== this || watch.target !== target,
        )
      }
      disconnect() {
        watching = watching.filter((watch) => watch.observer !== this)
      }
    },
  )
  const spies = [
    vi
      .spyOn(Element.prototype, 'clientWidth', 'get')
      .mockImplementation(() => shownWidth),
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
    vi.unstubAllGlobals()
  })

  return {
    scrollBy,
    scrollRowTo(left: number) {
      scrolledTo = left
      fireEvent.scroll(screen.getByRole('region', { name: 'Photos' }))
    },
    resizeRowTo(width: number) {
      shownWidth = width
      act(() =>
        watching.forEach(({ observer, callback }) => callback([], observer)),
      )
    },
    watchedElements() {
      return watching.map(({ target }) => target)
    },
  }
}

describe('PhotoRow', () => {
  // Screen readers announce the row by its name.
  it('is a named area, Photos', () => {
    render(<PhotoRow photos={photos} />)

    expect(screen.getByRole('region', { name: 'Photos' })).toBeInTheDocument()
  })

  // Each photo opens an enlarged view, so each is a button, named by what the
  // photo shows. Tab moves from photo to photo, and a focused photo scrolls
  // into view, so keyboard users move along the row that way.
  it('makes each photo a button, named by its alt text, that Tab moves through', async () => {
    const user = userEvent.setup()
    render(<PhotoRow photos={photos} />)

    await user.tab()
    const first = document.activeElement
    await user.tab()

    expect(first).toHaveRole('button')
    expect(first).toHaveAccessibleName(photos[0].alt)
    expect(document.activeElement).toHaveRole('button')
    expect(document.activeElement).toHaveAccessibleName(photos[1].alt)
  })

  // The first photo is the main one, the first thing a visitor sees, so it
  // loads straight away, ahead of the page's other images. The rest wait
  // until they're scrolled near, so opening the page doesn't download them
  // all.
  it('loads the first photo straight away and the rest as they near view', () => {
    render(<PhotoRow photos={photos} />)

    const [first, ...rest] = screen.getAllByRole('img')
    expect(first).toHaveAttribute('loading', 'eager')
    expect(first).toHaveAttribute('fetchpriority', 'high')
    rest.forEach((photo) => {
      expect(photo).toHaveAttribute('loading', 'lazy')
      expect(photo).not.toHaveAttribute('fetchpriority', 'high')
    })
  })

  // Every photo in the row is the same height, so each is as wide as its
  // shape makes it at that height: 16rem on a phone, so the next photo peeks
  // in beside it, 20rem from 640px and 28rem from 1024px. sizes tells the
  // browser that width before the photo loads, so it downloads a copy no
  // larger than it needs.
  it("gives each photo its width at the row's height, from its shape", () => {
    const landscapeAndPortrait: Piece['images'] = [
      {
        src: { src: '/connie-side.jpg', width: 400, height: 300 },
        alt: 'Silver four-engined airliner model on a stand, from the side',
      },
      {
        src: { src: '/connie-tail.jpg', width: 300, height: 400 },
        alt: "Close-up of the model airliner's triple tail fins",
      },
    ]

    render(<PhotoRow photos={landscapeAndPortrait} />)

    expect(
      screen.getByRole('img', {
        name: 'Silver four-engined airliner model on a stand, from the side',
      }),
    ).toHaveAttribute(
      'sizes',
      '(min-width: 1024px) calc(28rem * 400 / 300), (min-width: 640px) calc(20rem * 400 / 300), calc(16rem * 400 / 300)',
    )
    expect(
      screen.getByRole('img', {
        name: "Close-up of the model airliner's triple tail fins",
      }),
    ).toHaveAttribute(
      'sizes',
      '(min-width: 1024px) calc(28rem * 300 / 400), (min-width: 640px) calc(20rem * 300 / 400), calc(16rem * 300 / 400)',
    )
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

  // A button that switches itself off would drop focus, leaving a keyboard
  // user nowhere. So when the button pressed brings the row to its end, focus
  // moves to the other one, and the visitor can carry on back. The row only
  // knows it's at an end once it has scrolled there, so each test moves the
  // row after pressing the button, as the browser would.
  describe('when a button brings the row to its end', () => {
    it('moves focus to Previous photos once Next photos reaches the end', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)
      await user.click(screen.getByRole('button', { name: 'Next photos' }))

      scrollRowTo(1200)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toHaveFocus()
    })

    it('moves focus to Next photos once Previous photos reaches the start', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)
      await user.click(screen.getByRole('button', { name: 'Previous photos' }))

      scrollRowTo(0)

      expect(screen.getByRole('button', { name: 'Next photos' })).toHaveFocus()
    })

    // On a wide screen, one press can scroll a short row from one end to the
    // other, so the other button is still switched off when the row gets
    // there. Focus can only move to it once it's back on.
    describe('in one press', () => {
      it('moves focus to Previous photos once Next photos reaches the end', async () => {
        const user = userEvent.setup()
        const { scrollRowTo } = fakeRowLayout({ fullWidth: 1200 })
        render(<PhotoRow photos={photos} />)
        await user.click(screen.getByRole('button', { name: 'Next photos' }))

        scrollRowTo(600)

        expect(
          screen.getByRole('button', { name: 'Previous photos' }),
        ).toHaveFocus()
      })

      it('moves focus to Next photos once Previous photos reaches the start', async () => {
        const user = userEvent.setup()
        const { scrollRowTo } = fakeRowLayout({ fullWidth: 1200 })
        render(<PhotoRow photos={photos} />)
        scrollRowTo(600)
        await user.click(
          screen.getByRole('button', { name: 'Previous photos' }),
        )

        scrollRowTo(0)

        expect(
          screen.getByRole('button', { name: 'Next photos' }),
        ).toHaveFocus()
      })
    })
  })

  // Focus only moves to rescue it from a button that has just switched off.
  // Scrolling the row by touch or trackpad, or short of an end, leaves it
  // where it is. Each test starts part way along, so both buttons are on and
  // focus could wrongly move to either.
  describe('when the row reaches an end some other way', () => {
    it('leaves focus on a photo when the row is scrolled to the end by hand', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)
      await user.tab()

      scrollRowTo(1200)

      expect(screen.getByRole('button', { name: photos[0].alt })).toHaveFocus()
    })

    it('leaves focus on a photo when the row is scrolled back to the start by hand', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout()
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)
      await user.tab()

      scrollRowTo(0)

      expect(screen.getByRole('button', { name: photos[0].alt })).toHaveFocus()
    })
  })

  // Short of an end, the button pressed stays on, so focus stays with it. A
  // row four screens wide leaves room to move without reaching either end.
  describe('when a button moves the row short of an end', () => {
    it('leaves focus on Next photos', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout({ fullWidth: 2400 })
      render(<PhotoRow photos={photos} />)
      scrollRowTo(600)
      await user.click(screen.getByRole('button', { name: 'Next photos' }))

      scrollRowTo(1200)

      expect(screen.getByRole('button', { name: 'Next photos' })).toHaveFocus()
    })

    it('leaves focus on Previous photos', async () => {
      const user = userEvent.setup()
      const { scrollRowTo } = fakeRowLayout({ fullWidth: 2400 })
      render(<PhotoRow photos={photos} />)
      scrollRowTo(1200)
      await user.click(screen.getByRole('button', { name: 'Previous photos' }))

      scrollRowTo(600)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toHaveFocus()
    })
  })

  // Whether there's anywhere to scroll to depends on the photos' width, not
  // how many there are: even a single photo, such as a panorama on a phone,
  // can be wider than the row.
  describe('when the photos are wider than the row', () => {
    it('shows the Previous photos and Next photos buttons', () => {
      fakeRowLayout({ visibleWidth: 600, fullWidth: 1200 })

      render(<PhotoRow photos={photos.slice(0, 1)} />)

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

  // Turning a phone sideways, or making a window wider or narrower, changes
  // how much of the row shows, and so whether every photo fits.
  describe('when the row changes size', () => {
    it('shows the buttons once the photos no longer fit', () => {
      const { resizeRowTo } = fakeRowLayout({
        visibleWidth: 1800,
        fullWidth: 1800,
      })
      render(<PhotoRow photos={photos} />)

      resizeRowTo(600)

      expect(
        screen.getByRole('button', { name: 'Previous photos' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Next photos' }),
      ).toBeInTheDocument()
    })

    it('hides the buttons once every photo fits', () => {
      const { resizeRowTo } = fakeRowLayout({
        visibleWidth: 600,
        fullWidth: 1800,
      })
      render(<PhotoRow photos={photos} />)

      resizeRowTo(1800)

      expect(
        screen.queryByRole('button', { name: 'Previous photos' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Next photos' }),
      ).not.toBeInTheDocument()
    })

    // A browser doesn't always report a scroll when a row changes size. A row
    // scrolled to the end that then narrows has more to show beyond it, so
    // Next photos must come back on without waiting for a scroll.
    it('switches Next photos back on once narrowing leaves more to see', () => {
      const { scrollRowTo, resizeRowTo } = fakeRowLayout({
        visibleWidth: 600,
        fullWidth: 1800,
      })
      render(<PhotoRow photos={photos} />)
      scrollRowTo(1200)

      resizeRowTo(450)

      expect(screen.getByRole('button', { name: 'Next photos' })).toBeEnabled()
    })
  })

  // Only the edge of the next photo peeks in, and a browser doesn't scroll a
  // row to show the rest of a photo that Tab reaches. So the photo asks to be
  // brought fully into view, moving the row no further than it must and the
  // page not at all. jsdom has no scrollIntoView, so vitest.setup.ts adds one
  // that does nothing, and a spy records which element asked, and how.
  it('brings a photo fully into view when Tab reaches it', async () => {
    const user = userEvent.setup()
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    onTestFinished(() => scrollIntoView.mockRestore())
    render(<PhotoRow photos={photos} />)
    await user.tab()

    await user.tab()

    expect(scrollIntoView).toHaveBeenLastCalledWith({
      block: 'nearest',
      inline: 'nearest',
    })
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(
      screen.getByRole('button', { name: photos[1].alt }),
    )
  })

  // A large copy of a photo is only downloaded once it's opened, so the
  // piece page stays light. Until then, the only images are the row's own
  // copies, one for each photo. Hidden images count too: a browser downloads
  // an image even when it's hidden.
  it('has only the row’s copy of each photo until one is opened', () => {
    render(<PhotoRow photos={photos} />)

    expect(screen.getAllByRole('img', { hidden: true })).toHaveLength(
      photos.length,
    )
  })

  // Pressing a photo opens it large, in a dialog over the page. The row's own
  // copy of the photo is still there behind it, so the test looks inside the
  // dialog.
  describe('when a photo is pressed', () => {
    it('opens a dialog showing that photo', async () => {
      const user = userEvent.setup()
      render(<PhotoRow photos={photos} />)

      await user.click(screen.getByRole('button', { name: photos[1].alt }))

      expect(
        within(screen.getByRole('dialog')).getByRole('img', {
          name: photos[1].alt,
        }),
      ).toBeInTheDocument()
    })

    // The row shows whichever photo the enlarged view asks for.
    it('moves on to the next photo with Next photo', async () => {
      const user = userEvent.setup()
      render(<PhotoRow photos={photos} />)
      await user.click(screen.getByRole('button', { name: photos[0].alt }))

      await user.click(screen.getByRole('button', { name: 'Next photo' }))

      expect(
        within(screen.getByRole('dialog')).getByRole('img', {
          name: photos[1].alt,
        }),
      ).toBeInTheDocument()
    })

    // Closing puts a keyboard user back where they were in the row, on the
    // photo that opened the enlarged view, even after moving to another
    // photo inside it.
    it('closes with Close, returning focus to the photo that opened it', async () => {
      const user = userEvent.setup()
      render(<PhotoRow photos={photos} />)
      const opener = screen.getByRole('button', { name: photos[1].alt })
      await user.click(opener)
      await user.click(screen.getByRole('button', { name: 'Next photo' }))

      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(opener).toHaveFocus()
    })

    it('closes with Esc, returning focus to the photo that opened it', async () => {
      const user = userEvent.setup()
      render(<PhotoRow photos={photos} />)
      const opener = screen.getByRole('button', { name: photos[1].alt })
      await user.click(opener)

      await user.keyboard('{Escape}')

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(opener).toHaveFocus()
    })

    // A keyboard user presses Enter on the photo Tab has reached.
    it('opens it with Enter too', async () => {
      const user = userEvent.setup()
      render(<PhotoRow photos={photos} />)
      await user.tab()

      await user.keyboard('{Enter}')

      expect(
        within(screen.getByRole('dialog')).getByRole('img', {
          name: photos[0].alt,
        }),
      ).toBeInTheDocument()
    })
  })

  // Once the row has gone there's nothing to measure, so the page stops
  // watching for it to change size, rather than holding on to it.
  describe('when taken off the page', () => {
    it('stops watching its size', () => {
      const { watchedElements } = fakeRowLayout()
      const { unmount } = render(<PhotoRow photos={photos} />)

      unmount()

      expect(watchedElements()).toHaveLength(0)
    })
  })
})
