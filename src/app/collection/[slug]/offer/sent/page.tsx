export const dynamicParams = true

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return []
}

// Where an offer that checks out goes once it's sent.
export default async function OfferSentPage(_props: {
  params: Promise<{ slug: string }>
}) {
  return null
}
