import nextMDX from '@next/mdx'

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ['js', 'jsx', 'ts', 'tsx', 'mdx'],
  // The pages that read pieces find them by listing the piece folders on disk
  // (see src/lib/pieces/mdx-source.ts). A page rendered on demand on Vercel
  // has only the files in its trace, so each piece's index.mdx goes in. The
  // key matches /collection and every page below it.
  outputFileTracingIncludes: {
    '/collection': ['./src/content/pieces/*/index.mdx'],
  },
}

const withMDX = nextMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: ['remark-gfm'],
    rehypePlugins: ['@mapbox/rehype-prism'],
  },
})

export default withMDX(nextConfig)
