// A stand-in for Resend's API, for the real-browser smoke tests, so an offer
// can be sent without a key and without emailing anyone. Playwright starts it
// (see playwright.config.ts), and the site is pointed at it with
// RESEND_API_URL:
//
//   node scripts/resend-stand-in.mjs 3101
//
// POST /emails keeps the email and answers as Resend does, with its id. An
// email whose text contains REFUSED_PHRASE is refused, as Resend would refuse
// a bad one, so the tests can check what the visitor sees when sending fails.
// A request without a Bearer key is refused too, as Resend would.
//
// GET /emails lists every email kept since the stand-in started, so a test
// can check its offer arrived. Tests run at the same time, so each finds its
// own email by something unique in it.
import { createServer } from 'node:http'

const REFUSED_PHRASE = 'Please refuse this email'

const port = Number(process.argv[2] ?? 3101)
const emails = []

function answer(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

async function readJson(request) {
  let text = ''
  for await (const chunk of request) text += chunk
  return JSON.parse(text)
}

const server = createServer(async (request, response) => {
  if (request.url === '/emails' && request.method === 'GET') {
    return answer(response, 200, emails)
  }

  if (request.url === '/emails' && request.method === 'POST') {
    if (!request.headers.authorization?.startsWith('Bearer ')) {
      return answer(response, 401, { message: 'Missing API key' })
    }
    const email = await readJson(request)
    if (String(email.text).includes(REFUSED_PHRASE)) {
      return answer(response, 500, {
        message: 'The stand-in refused this email, as asked',
      })
    }
    const id = `stand-in-${emails.length + 1}`
    emails.push({ id, ...email })
    return answer(response, 200, { id })
  }

  // Playwright checks this address to know the stand-in has started.
  if (request.url === '/' && request.method === 'GET') {
    return answer(response, 200, { ready: true })
  }

  answer(response, 404, { message: 'Not found' })
})

server.listen(port, () => {
  console.log(`Resend stand-in listening on http://localhost:${port}`)
})
