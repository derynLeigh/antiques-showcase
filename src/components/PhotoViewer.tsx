import { Dialog } from '@headlessui/react'
import Image from 'next/image'

import type { Piece } from '@/lib/piece'

// A piece's photo shown large, in a dialog over the page. Open while index
// points at one of the photos; onClose is called when the visitor closes it.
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
      {photo && <Image src={photo.src} alt={photo.alt} />}
    </Dialog>
  )
}
