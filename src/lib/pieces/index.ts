import { cache } from 'react'

import { order } from '@/content/pieces/order'
import { createMdxPieceSource } from '@/lib/pieces/mdx-source'
import { createPieceRepository } from '@/lib/pieces/repository'

// What pages import. Pieces live in src/content/pieces/<slug>/index.mdx, with
// their photos beside them. Swapping to a CMS later means changing only the
// source here.
const source = createMdxPieceSource({
  folder: 'src/content/pieces',
  importPiece: (slug) => import(`../../content/pieces/${slug}/index.mdx`),
  order,
})

// In a production build, pieces can't change after the build, so the first
// checked result is reused: by the pages built ahead of time, and by any page
// rendered on demand afterwards, such as the confirmation page after an offer
// is sent. On Vercel, that page's function lists the pieces from the files
// next.config.mjs adds to its trace.
const repository = createPieceRepository(source, {
  reuse: process.env.NODE_ENV === 'production',
})

// In next dev, each call reads and checks every piece, so an edited piece shows
// up on the next page load. cache() shares one result per page render, so
// generateMetadata and the page read the pieces once between them.
export const getAllPieces = cache(repository.getAllPieces)
export const getPiece = cache(repository.getPiece)
export const getRecentlyAdded = cache(repository.getRecentlyAdded)
export const getFeatured = cache(repository.getFeatured)
