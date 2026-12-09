import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react'
import Image from 'next/image'
import { useRef } from 'react'
import { flushSync } from 'react-dom'

import type { Piece } from '@/lib/piece'

// A piece's photo shown large, in a dialog over the page. Open while index
// points at one of the photos. onShow is called with the photo to show
// instead, and onClose when the visitor closes it.
// The dialog is named by the photo's place, such as "Photo 2 of 4", with
// "Photo" for screen readers only, and described by its caption.
export function PhotoViewer({
  photos,
  index,
  onShow,
  onClose,
}: {
  photos: Piece['images']
  index: number | undefined
  onShow: (index: number) => void
  onClose: () => void
}) {
  const photo = index === undefined ? undefined : photos[index]
  const previousButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)

  // Asks for another photo. Reaching the first or last photo switches off
  // the button that leads further, which would drop focus if it had it, so
  // focus moves to the other button and the visitor can carry on back.
  function show(other: number) {
    // One press can go from end to end, so the other button is switched on
    // before focus moves to it.
    const focused = document.activeElement
    flushSync(() => onShow(other))
    if (other === 0 && focused === previousButton.current)
      nextButton.current?.focus()
    if (other === photos.length - 1 && focused === nextButton.current)
      previousButton.current?.focus()
  }

  return (
    <Dialog
      open={photo !== undefined}
      onClose={onClose}
      onKeyDown={(event) => {
        if (index === undefined) return
        if (event.key === 'ArrowLeft' && index > 0) show(index - 1)
        if (event.key === 'ArrowRight' && index < photos.length - 1)
          show(index + 1)
      }}
      className="relative z-50"
    >
      {/* The page is dimmed behind the photo, in light and dark mode alike:
          zinc-950 at 90%, which over the white panel makes rgb(34, 34, 36)
          and over zinc-900 makes rgb(11, 11, 13). Contrast is given for each,
          lighter first. */}
      <DialogBackdrop className="fixed inset-0 bg-zinc-950/90" />
      {/* The view scrolls when it's taller than the screen, as on a phone on
          its side, since the page behind is locked. The inner box is at least
          the screen's height, so the panel is centred when it fits. */}
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          {/* Clicking anywhere outside the panel closes the view. */}
          {photo && index !== undefined && (
            <DialogPanel className="flex flex-col items-center gap-3">
              {/* The place, zinc-300: 10.8:1 and 13.3:1. Moving to another
                photo leaves focus on its button, and screen readers don't
                reliably read out a dialog's changed name, so the place is read
                out whole when it changes. */}
              <div className="flex w-full items-center justify-between gap-4">
                <DialogTitle
                  aria-live="polite"
                  aria-atomic="true"
                  className="text-sm text-zinc-300"
                >
                  <span className="sr-only">Photo</span> {index + 1} of{' '}
                  {photos.length}
                </DialogTitle>
                <button
                  type="button"
                  onClick={onClose}
                  className={buttonStyles}
                >
                  Close
                </button>
              </div>
              {/* As large as fits: up to three-quarters of the screen's height,
                and no wider than the screen less 1rem each side. sizes gives
                the browser that width, so it downloads a large enough copy.
                Uncropped: the width follows from the height, or the other way
                round, by the photo's shape. */}
              <Image
                src={photo.src}
                alt={photo.alt}
                sizes={`min(100vw - 2rem, 75vh * ${photo.src.width} / ${photo.src.height})`}
                className="h-auto max-h-[75vh] w-auto max-w-full rounded-xl"
              />
              {/* The caption, zinc-300: 10.8:1 and 13.3:1. */}
              <Description className="max-w-prose text-center text-sm text-zinc-300">
                {photo.caption}
              </Description>
              {/* With one photo there's nowhere to move to. They stop at the
                first and last photos rather than wrapping round. */}
              {photos.length > 1 && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={index === 0}
                    ref={previousButton}
                    onClick={() => show(index - 1)}
                    className={buttonStyles}
                  >
                    Previous photo
                  </button>
                  <button
                    type="button"
                    disabled={index === photos.length - 1}
                    ref={nextButton}
                    onClick={() => show(index + 1)}
                    className={buttonStyles}
                  >
                    Next photo
                  </button>
                </div>
              )}
            </DialogPanel>
          )}
        </div>
      </div>
    </Dialog>
  )
}

// Text zinc-100: 14.5:1 and 17.9:1. Edges zinc-400: 6.1:1 and 7.5:1. Focus
// outline teal-400: 8.6:1 and 10.6:1. A switched-off button is faded, which is
// allowed to fall below these.
const buttonStyles =
  'rounded-full border border-zinc-400 px-3 py-1.5 text-sm font-medium text-zinc-100 outline-offset-2 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-400 disabled:opacity-40 disabled:hover:bg-transparent'
