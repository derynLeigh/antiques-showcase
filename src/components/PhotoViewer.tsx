import { Dialog } from '@headlessui/react'
import Image from 'next/image'

import type { Piece } from '@/lib/piece'

// A piece's photo shown large, in a dialog over the page. Open while it has a
// photo to show; onClose is called when the visitor closes it.
export function PhotoViewer({
  photo,
  onClose,
}: {
  photo: Piece['images'][number] | undefined
  onClose: () => void
}) {
  return (
    <Dialog open={photo !== undefined} onClose={onClose}>
      {photo && <Image src={photo.src} alt={photo.alt} />}
    </Dialog>
  )
}
