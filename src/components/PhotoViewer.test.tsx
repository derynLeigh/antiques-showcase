import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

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
    render(
      <PhotoViewer
        photos={photos}
        index={1}
        onShow={() => {}}
        onClose={() => {}}
      />,
    )

    expect(
      screen.getByRole('dialog', { name: 'Photo 2 of 3' }),
    ).toBeInTheDocument()
  })

  // Moving to another photo leaves focus on Previous photo or Next photo, and
  // a screen reader doesn't reliably read out a dialog's changed name. So the
  // title the name comes from is a polite live region, read out whole when it
  // changes: "Photo 3 of 3", not just "3". A title has no role to find it by,
  // so it's found through the dialog's aria-labelledby.
  it('reads out the new place when it moves to another photo', () => {
    render(
      <PhotoViewer
        photos={photos}
        index={1}
        onShow={() => {}}
        onClose={() => {}}
      />,
    )

    const title = document.getElementById(
      screen.getByRole('dialog').getAttribute('aria-labelledby') ?? '',
    )

    expect(title).toHaveAttribute('aria-live', 'polite')
    expect(title).toHaveAttribute('aria-atomic', 'true')
  })

  // The photo is shown as large as fits: up to three-quarters of the screen's
  // height, leaving room for its place, caption and buttons, and no wider than
  // the screen less 1rem each side. sizes tells the browser that width before
  // the photo loads, so it downloads a copy large enough and no larger.
  it('sizes the photo to fit the screen, from its shape', () => {
    const landscape: Piece['images'] = [
      {
        src: { src: '/connie-side.jpg', width: 400, height: 300 },
        alt: 'Silver four-engined airliner model on a stand, from the side',
      },
    ]

    render(
      <PhotoViewer
        photos={landscape}
        index={0}
        onShow={() => {}}
        onClose={() => {}}
      />,
    )

    expect(screen.getByRole('img', { name: landscape[0].alt })).toHaveAttribute(
      'sizes',
      'min(100vw - 2rem, 75vh * 400 / 300)',
    )
  })

  // The caption is shown, and is the dialog's description, so screen readers
  // read it after the name.
  describe('with a caption', () => {
    it('shows the caption as its description', () => {
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
        'The triple tail was the Constellation’s signature.',
      )
    })
  })

  // The viewer doesn't decide which photo is open: it asks for the one to
  // show, with onShow, and whatever opened it shows that one.
  describe('between the first and last photos', () => {
    it('asks for the next photo with Next photo', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Next photo' }))

      expect(onShow).toHaveBeenCalledExactlyOnceWith(2)
    })

    it('asks for the previous photo with Previous photo', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Previous photo' }))

      expect(onShow).toHaveBeenCalledExactlyOnceWith(0)
    })

    it('asks for the next photo with the right arrow key', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.keyboard('{ArrowRight}')

      expect(onShow).toHaveBeenCalledExactlyOnceWith(2)
    })

    it('asks for the previous photo with the left arrow key', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.keyboard('{ArrowLeft}')

      expect(onShow).toHaveBeenCalledExactlyOnceWith(0)
    })
  })

  // A button that switches itself off would drop focus out of the dialog's
  // controls, leaving a keyboard user nowhere. So when the button pressed
  // reaches the end, focus moves to the other one, and the visitor can carry
  // on the other way. The viewer is told the new photo by whatever opened
  // it, so each test re-renders with the photo the button asked for.
  describe('when a button reaches the end', () => {
    it('moves focus to Previous photo once Next photo reaches the last photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      await user.click(screen.getByRole('button', { name: 'Next photo' }))

      rerender(
        <PhotoViewer
          photos={photos}
          index={2}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(
        screen.getByRole('button', { name: 'Previous photo' }),
      ).toHaveFocus()
    })

    it('moves focus to Next photo once Previous photo reaches the first photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      await user.click(screen.getByRole('button', { name: 'Previous photo' }))

      rerender(
        <PhotoViewer
          photos={photos}
          index={0}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('button', { name: 'Next photo' })).toHaveFocus()
    })

    // Short of the end, the button pressed stays on, so focus stays with it.
    // Four photos, starting in the middle, so the other button is on too and
    // focus could wrongly move to it.
    describe('short of the end', () => {
      const fourPhotos: Piece['images'] = [
        ...photos,
        {
          src: { src: '/connie-box.jpg', width: 100, height: 100 },
          alt: 'The model’s original shop display box',
        },
      ]

      it('leaves focus on Next photo', async () => {
        const user = userEvent.setup()
        const { rerender } = render(
          <PhotoViewer
            photos={fourPhotos}
            index={1}
            onShow={() => {}}
            onClose={() => {}}
          />,
        )
        await user.click(screen.getByRole('button', { name: 'Next photo' }))

        rerender(
          <PhotoViewer
            photos={fourPhotos}
            index={2}
            onShow={() => {}}
            onClose={() => {}}
          />,
        )

        expect(screen.getByRole('button', { name: 'Next photo' })).toHaveFocus()
      })

      it('leaves focus on Previous photo', async () => {
        const user = userEvent.setup()
        const { rerender } = render(
          <PhotoViewer
            photos={fourPhotos}
            index={2}
            onShow={() => {}}
            onClose={() => {}}
          />,
        )
        await user.click(screen.getByRole('button', { name: 'Previous photo' }))

        rerender(
          <PhotoViewer
            photos={fourPhotos}
            index={1}
            onShow={() => {}}
            onClose={() => {}}
          />,
        )

        expect(
          screen.getByRole('button', { name: 'Previous photo' }),
        ).toHaveFocus()
      })
    })

    // With two photos, one press goes from one end to the other, so the
    // other button is still switched off when the press is handled. Focus
    // can only move to it once it's back on. The photo shown is kept in
    // state, as the row keeps it, so the viewer redraws as it would on the
    // page.
    describe('with only two photos', () => {
      const twoPhotos = photos.slice(0, 2)

      function TwoPhotoViewer({ start }: { start: number }) {
        const [index, setIndex] = useState(start)
        return (
          <PhotoViewer
            photos={twoPhotos}
            index={index}
            onShow={setIndex}
            onClose={() => {}}
          />
        )
      }

      it('moves focus to Previous photo once Next photo reaches the last photo', async () => {
        const user = userEvent.setup()
        render(<TwoPhotoViewer start={0} />)

        await user.click(screen.getByRole('button', { name: 'Next photo' }))

        expect(
          screen.getByRole('button', { name: 'Previous photo' }),
        ).toHaveFocus()
      })

      it('moves focus to Next photo once Previous photo reaches the first photo', async () => {
        const user = userEvent.setup()
        render(<TwoPhotoViewer start={1} />)

        await user.click(screen.getByRole('button', { name: 'Previous photo' }))

        expect(screen.getByRole('button', { name: 'Next photo' })).toHaveFocus()
      })
    })
  })

  // The arrow keys move through the photos wherever focus is in the dialog.
  // If it's on the button that switches off at the end, it moves to the other
  // one, as when the button is pressed. Focus is put on the button directly,
  // since pressing it would itself move focus at the end.
  describe('when an arrow key reaches the end', () => {
    it('moves focus from Next photo to Previous photo at the last photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      act(() => screen.getByRole('button', { name: 'Next photo' }).focus())
      await user.keyboard('{ArrowRight}')

      rerender(
        <PhotoViewer
          photos={photos}
          index={2}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(
        screen.getByRole('button', { name: 'Previous photo' }),
      ).toHaveFocus()
    })

    it('moves focus from Previous photo to Next photo at the first photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      act(() => screen.getByRole('button', { name: 'Previous photo' }).focus())
      await user.keyboard('{ArrowLeft}')

      rerender(
        <PhotoViewer
          photos={photos}
          index={0}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('button', { name: 'Next photo' })).toHaveFocus()
    })

    // Focus on neither button isn't dropped, so it stays where it is, at
    // either end.
    it('leaves focus on Close at the last photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      act(() => screen.getByRole('button', { name: 'Close' }).focus())
      await user.keyboard('{ArrowRight}')

      rerender(
        <PhotoViewer
          photos={photos}
          index={2}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    })

    it('leaves focus on Close at the first photo', async () => {
      const user = userEvent.setup()
      const { rerender } = render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )
      act(() => screen.getByRole('button', { name: 'Close' }).focus())
      await user.keyboard('{ArrowLeft}')

      rerender(
        <PhotoViewer
          photos={photos}
          index={0}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    })
  })

  // It stops at the ends rather than wrapping round, as the row does.
  describe('on the first photo', () => {
    it('switches off Previous photo, leaving Next photo on', () => {
      render(
        <PhotoViewer
          photos={photos}
          index={0}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(
        screen.getByRole('button', { name: 'Previous photo' }),
      ).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Next photo' })).toBeEnabled()
    })

    it('does nothing with the left arrow key', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={0}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.keyboard('{ArrowLeft}')

      expect(onShow).not.toHaveBeenCalled()
    })
  })

  describe('on the last photo', () => {
    it('switches off Next photo, leaving Previous photo on', () => {
      render(
        <PhotoViewer
          photos={photos}
          index={2}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(screen.getByRole('button', { name: 'Next photo' })).toBeDisabled()
      expect(
        screen.getByRole('button', { name: 'Previous photo' }),
      ).toBeEnabled()
    })

    it('does nothing with the right arrow key', async () => {
      const user = userEvent.setup()
      const onShow = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={2}
          onShow={onShow}
          onClose={() => {}}
        />,
      )

      await user.keyboard('{ArrowRight}')

      expect(onShow).not.toHaveBeenCalled()
    })
  })

  // With one photo there's nowhere to move to.
  describe('with one photo', () => {
    it('shows no Previous photo or Next photo buttons', () => {
      render(
        <PhotoViewer
          photos={photos.slice(0, 1)}
          index={0}
          onShow={() => {}}
          onClose={() => {}}
        />,
      )

      expect(
        screen.queryByRole('button', { name: 'Previous photo' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Next photo' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('when closed', () => {
    it('asks to close with the Close button', async () => {
      const user = userEvent.setup()
      const onClose = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={onClose}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(onClose).toHaveBeenCalledOnce()
    })

    it('asks to close with Esc', async () => {
      const user = userEvent.setup()
      const onClose = vi.fn()
      render(
        <PhotoViewer
          photos={photos}
          index={1}
          onShow={() => {}}
          onClose={onClose}
        />,
      )

      await user.keyboard('{Escape}')

      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})
