'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { PhotoViewer } from '@/components/PhotoViewer'
import type { Piece } from '@/lib/piece'

// A piece's photos, in the curator's order. The first is the main photo,
// usually the largest thing on screen when the page opens, so it loads
// straight away, ahead of other images. The rest load as they're scrolled to.
// Every photo is the same height: 16rem on a phone, so the next photo peeks
// in beside it, 20rem from 640px and 28rem from 1024px. So each is as wide as
// its shape makes it at that height. sizes gives the browser that width, so it
// downloads a copy no larger than needed.
export function PhotoRow({ photos }: { photos: Piece['images'] }) {
  const row = useRef<HTMLElement>(null)
  const previousButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  // Where the row is scrolled to. It starts at the start.
  const [ends, setEnds] = useState({ atStart: true, atEnd: false })
  // Whether the photos are wider together than the row, so there's somewhere
  // to scroll to. Taken to be so until the row is measured, as it is on most
  // screens.
  const [overflows, setOverflows] = useState(true)
  // Which photo is open in the enlarged view, if any.
  const [opened, setOpened] = useState<number>()

  // Measured when the row first appears, then again whenever it changes size,
  // as when a phone is turned sideways.
  useEffect(() => {
    const element = row.current
    if (!element) return
    // A browser doesn't always report a scroll when the row changes size, so
    // where it ends is worked out again here too.
    const measure = () => {
      setOverflows(element.scrollWidth > element.clientWidth)
      updateEnds()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // Stops watching once the row is taken off the page.
    return () => observer.disconnect()
  }, [])

  // A whole visible width at a time: 1 for on, -1 for back.
  function scrollRow(direction: 1 | -1) {
    const element = row.current
    if (element) element.scrollBy({ left: direction * element.clientWidth })
  }

  // Within a pixel of the end counts as the end: on screens with more than one
  // device pixel to a CSS pixel, a row scrolled all the way can stop a
  // fraction of a pixel short.
  function updateEnds() {
    const element = row.current
    if (!element) return
    const atStart = element.scrollLeft <= 0
    const atEnd =
      element.scrollLeft + element.clientWidth >= element.scrollWidth - 1
    // Reaching an end switches off the button that leads further, which
    // would drop focus if it had it, so focus moves to the other button and
    // the visitor can carry on back. One press can go from end to end, so
    // the other button is switched on first, or it couldn't take focus.
    const focused = document.activeElement
    const other =
      atStart && focused === previousButton.current
        ? nextButton.current
        : atEnd && focused === nextButton.current
          ? previousButton.current
          : null
    if (!other) return setEnds({ atStart, atEnd })
    flushSync(() => setEnds({ atStart, atEnd }))
    other.focus()
  }

  return (
    <div>
      {/* A section with a name is a region landmark. Each photo is a
          button, so keyboard users move along the row with Tab. The row
          scrolls sideways, stopping with a photo's left edge at its start,
          and glides rather than jumps unless the visitor has asked for less
          motion. A swipe past either end doesn't carry on into the browser's
          back or forward gesture. The row scrolls, so it would clip anything
          drawn outside it: 4px of padding, taken back by a negative margin,
          leaves room for the photos' focus outlines. Those, teal-700 on white
          and teal-400 on zinc-900, have 5.4:1 and 9.5:1 contrast. */}
      <section
        ref={row}
        aria-label="Photos"
        onScroll={updateEnds}
        className="-m-1 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto overscroll-x-contain p-1 motion-safe:scroll-smooth"
      >
        {photos.map((photo, index) => (
          <figure
            key={photo.src.src}
            className="flex shrink-0 snap-start flex-col"
          >
            <button
              type="button"
              onClick={() => setOpened(index)}
              // Only the edge of the next photo peeks in, and a browser
              // doesn't scroll the row to show the rest of a photo Tab
              // reaches. This moves the row no further than it must, and the
              // page not at all.
              onFocus={(event) =>
                event.currentTarget.scrollIntoView({
                  block: 'nearest',
                  inline: 'nearest',
                })
              }
              className="cursor-zoom-in rounded-2xl outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                sizes={`(min-width: 1024px) calc(28rem * ${photo.src.width} / ${photo.src.height}), (min-width: 640px) calc(20rem * ${photo.src.width} / ${photo.src.height}), calc(16rem * ${photo.src.width} / ${photo.src.height})`}
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : 'auto'}
                className="h-64 w-auto max-w-none rounded-2xl bg-zinc-100 sm:h-80 lg:h-112 dark:bg-zinc-800"
              />
            </button>
            {/* Left out when there's no caption, rather than left empty. w-0
                with min-w-full wraps it to the photo's width, rather than
                letting a long caption widen the photo's place in the row. */}
            {photo.caption && (
              <figcaption className="mt-3 w-0 min-w-full text-sm text-zinc-600 dark:text-zinc-400">
                {photo.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </section>
      {/* When every photo fits there's nothing to scroll to. The text,
          zinc-700 on white and zinc-300 on zinc-900, has 10.5:1 and 12.0:1
          contrast. The edge, zinc-500, has 4.8:1 on white and 3.7:1 on
          zinc-900. A switched-off button is faded, which is allowed to fall
          below those. */}
      {overflows && (
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            ref={previousButton}
            disabled={ends.atStart}
            onClick={() => scrollRow(-1)}
            className={buttonStyles}
          >
            <ChevronIcon className="h-4 w-4 rotate-180" />
            Previous photos
          </button>
          <button
            type="button"
            ref={nextButton}
            disabled={ends.atEnd}
            onClick={() => scrollRow(1)}
            className={buttonStyles}
          >
            Next photos
            <ChevronIcon className="h-4 w-4" />
          </button>
        </div>
      )}
      <PhotoViewer
        photos={photos}
        index={opened}
        onShow={setOpened}
        onClose={() => setOpened(undefined)}
      />
    </div>
  )
}

const buttonStyles =
  'inline-flex items-center gap-1.5 rounded-full border border-zinc-500 px-3 py-1.5 text-sm font-medium text-zinc-700 outline-offset-2 transition hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-40 disabled:hover:bg-transparent dark:text-zinc-300 dark:hover:bg-zinc-800 dark:focus-visible:outline-teal-400'

// A small arrow pointing right. Decorative: each button's text says where it
// goes.
function ChevronIcon(props: React.ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" {...props}>
      <path
        d="M6.75 5.75 9.25 8l-2.5 2.25"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke="currentColor"
      />
    </svg>
  )
}
