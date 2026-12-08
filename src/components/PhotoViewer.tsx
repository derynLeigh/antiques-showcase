import { Description, Dialog, DialogTitle } from '@headlessui/react'
import Image from 'next/image'

import type { Piece } from '@/lib/piece'

// A piece's photo shown large, in a dialog over the page. Open while index
// points at one of the photos; onClose is called when the visitor closes it.
// The dialog is named by the photo's place, such as "Photo 2 of 4", with
// "Photo" for screen readers only, and described by its caption.
export function PhotoViewer({
  photos,
  index,
  onClose,
}: {
  photos: Piece['images']
  index: number | undefined
  onClose: () => void
}) {
  const photo = index === undefined ? undefined : photos[index]

  return (
    <Dialog open={photo !== undefined} onClose={onClose}>
      {photo && index !== undefined && (
        <>
          <DialogTitle>
            <span className="sr-only">Photo</span> {index + 1} of{' '}
            {photos.length}
          </DialogTitle>
          <Image src={photo.src} alt={photo.alt} />
          <Description>{photo.caption}</Description>
        </>
      )}
    </Dialog>
  )
}
