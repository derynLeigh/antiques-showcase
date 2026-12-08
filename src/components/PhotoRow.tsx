import Image from 'next/image'

import type { Piece } from '@/lib/piece'

// A piece's photos, in the curator's order. The first is the main photo,
// usually the largest thing on screen when the page opens, so it loads
// straight away, ahead of other images. The rest load as they're scrolled to.
// sizes matches the article's width (max-w-2xl, 42rem), so a phone downloads a
// phone-sized copy.
export function PhotoRow({ photos }: { photos: Piece['images'] }) {
  return (
    <div>
      {/* A section with a name is a region landmark. tabIndex lets keyboard
          users reach it to scroll it with the arrow keys. */}
      <section aria-label="Photos" tabIndex={0} className="mt-8 space-y-8">
        {photos.map((photo, index) => (
          <figure key={photo.src.src}>
            <Image
              src={photo.src}
              alt={photo.alt}
              sizes="(min-width: 768px) 42rem, 100vw"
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
      <button type="button">Previous photos</button>
      <button type="button">Next photos</button>
    </div>
  )
}
