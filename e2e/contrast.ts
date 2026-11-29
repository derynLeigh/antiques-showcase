import { type Locator } from '@playwright/test'

// The contrast between an element's text and what's behind it, as WCAG
// measures it: 4.5 or more is needed for normal-sized text.
//
// The browser does the colour work. It finds every element painted at the
// middle of this one, from the element down, which takes in what's behind it
// without being its parent (such as the layout's fixed white panel behind the
// header). It paints their background colours onto a one-pixel canvas,
// bottom first, so see-through backgrounds (such as the nav's 90% white)
// blend as they do on screen. Then it paints the text colour on top. Reading
// the pixel each time gives plain RGB, whatever format the CSS uses
// (Tailwind's colours are oklch). Images, blur and anything set to ignore the
// pointer aren't counted.
export async function contrastWithBackground(element: Locator) {
  const { text, background } = await element.evaluate((target) => {
    const box = target.getBoundingClientRect()
    const stack = document.elementsFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    )
    const below = stack.indexOf(target)
    if (below === -1) {
      throw new Error(
        "The element isn't at its own middle: it's off screen, or ignores the pointer",
      )
    }

    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error("The browser can't draw on a canvas")
    const paint = (colour: string) => {
      context.fillStyle = colour
      context.fillRect(0, 0, 1, 1)
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }

    // elementsFromPoint lists the topmost first.
    const backgrounds = stack
      .slice(below)
      .reverse()
      .map((node) => getComputedStyle(node).backgroundColor)
    let background = paint('white') // the browser's own page colour
    for (const colour of backgrounds) background = paint(colour)
    return { text: paint(getComputedStyle(target).color), background }
  })

  const [lighter, darker] = [luminance(text), luminance(background)].sort(
    (a, b) => b - a,
  )
  return (lighter + 0.05) / (darker + 0.05)
}

// WCAG's relative luminance of an sRGB colour, from 0 (black) to 1 (white).
function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
