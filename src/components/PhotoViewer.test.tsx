import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PhotoViewer } from '@/components/PhotoViewer'
import type { Piece } from '@/lib/piece'

// Three photos of a model airliner, in the curator's order. Only the second
// has a caption.
const photos: Piece['images'] = [
  {
    src: { src: '/connie-side.jpg', width: 100, height: 100 },
    alt: 'Silver four-engined airliner model on a stand, from the side',
  },
  {
    src: { src: '/connie-tail.jpg', width: 100, height: 100 },
    alt: "Close-up of the model airliner's triple tail fins",
    caption: 'The triple tail was the Constellation’s signature.',
  },
  {
    src: { src: '/connie-stand.jpg', width: 100, height: 100 },
    alt: "The chrome stand, with the maker's plate on its base",
  },
]

describe('PhotoViewer', () => {
  // Screen readers announce the dialog by its name, so a visitor hears which
  // photo of how many is open. The photo itself is announced by its alt text.
  it("is a dialog named by the photo's place among the photos", () => {
    render(<PhotoViewer photos={photos} index={1} onClose={() => {}} />)

    expect(
      screen.getByRole('dialog', { name: 'Photo 2 of 3' }),
    ).toBeInTheDocument()
  })

  // The caption is shown, and is the dialog's description, so screen readers
  // read it after the name.
  describe('with a caption', () => {
    it('shows the caption as its description', () => {
      render(<PhotoViewer photos={photos} index={1} onClose={() => {}} />)

      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
        'The triple tail was the Constellation’s signature.',
      )
    })
  })
})
