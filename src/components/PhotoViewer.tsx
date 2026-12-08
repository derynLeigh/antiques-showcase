import { Description, Dialog, DialogTitle } from '@headlessui/react'
import Image from 'next/image'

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

  return (
    <Dialog
      open={photo !== undefined}
      onClose={onClose}
      onKeyDown={(event) => {
        if (index === undefined) return
        if (event.key === 'ArrowLeft' && index > 0) onShow(index - 1)
        if (event.key === 'ArrowRight' && index < photos.length - 1)
          onShow(index + 1)
      }}
    >
      {photo && index !== undefined && (
        <>
          <DialogTitle>
            <span className="sr-only">Photo</span> {index + 1} of{' '}
            {photos.length}
          </DialogTitle>
          {/* As large as fits: up to three-quarters of the screen's height,
              and no wider than the screen less 1rem each side. sizes gives
              the browser that width, so it downloads a large enough copy. */}
          <Image
            src={photo.src}
            alt={photo.alt}
            sizes={`min(100vw - 2rem, 75vh * ${photo.src.width} / ${photo.src.height})`}
          />
          <button type="button" onClick={onClose}>
            Close
          </button>
          <Description>{photo.caption}</Description>
          {/* With one photo there's nowhere to move to. They stop at the
              first and last photos rather than wrapping round. */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onShow(index - 1)}
              >
                Previous photo
              </button>
              <button
                type="button"
                disabled={index === photos.length - 1}
                onClick={() => onShow(index + 1)}
              >
                Next photo
              </button>
            </>
          )}
        </>
      )}
    </Dialog>
  )
}
