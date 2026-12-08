'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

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
  // Where the row is scrolled to. It starts at the start.
  const [ends, setEnds] = useState({ atStart: true, atEnd: false })
  // Whether the photos are wider together than the row, so there's somewhere
  // to scroll to. Taken to be so until the row is measured, as it is on most
  // screens.
  const [overflows, setOverflows] = useState(true)

  // Measured when the row first appears, then again whenever it changes size,
  // as when a phone is turned sideways.
  useEffect(() => {
    const element = row.current
    if (!element) return
    const measure = () =>
      setOverflows(element.scrollWidth > element.clientWidth)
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
    setEnds({
      atStart: element.scrollLeft <= 0,
      atEnd:
        element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
    })
  }

  return (
    <div>
      {/* A section with a name is a region landmark. tabIndex lets keyboard
          users reach it to scroll it with the arrow keys. */}
      <section
        ref={row}
        aria-label="Photos"
        tabIndex={0}
        onScroll={updateEnds}
        className="mt-8 space-y-8"
      >
        {photos.map((photo, index) => (
          <figure key={photo.src.src}>
            <Image
              src={photo.src}
              alt={photo.alt}
              sizes={`(min-width: 1024px) calc(28rem * ${photo.src.width} / ${photo.src.height}), (min-width: 640px) calc(20rem * ${photo.src.width} / ${photo.src.height}), calc(16rem * ${photo.src.width} / ${photo.src.height})`}
              loading={index === 0 ? 'eager' : 'lazy'}
              fetchPriority={index === 0 ? 'high' : 'auto'}
              className="h-auto w-full rounded-2xl bg-zinc-100 dark:bg-zinc-800"
            />
            {/* Left out when there's no caption, rather than left empty. */}
            {photo.caption && (
              <figcaption className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                {photo.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </section>
      {/* When every photo fits there's nothing to scroll to. */}
      {overflows && (
        <>
          <button
            type="button"
            disabled={ends.atStart}
            onClick={() => scrollRow(-1)}
          >
            Previous photos
          </button>
          <button
            type="button"
            disabled={ends.atEnd}
            onClick={() => scrollRow(1)}
          >
            Next photos
          </button>
        </>
      )}
    </div>
  )
}
