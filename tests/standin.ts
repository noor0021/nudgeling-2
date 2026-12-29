import { createServer, type IncomingMessage, type Server } from 'node:http'

/**
 * A stand-in for Claude and for Groq, so that the whole way from the button to the answer can be
 * tested without a key and without costs. What it does depends on a word in the question.
 */
export type Asked = { headers: IncomingMessage['headers']; body: Record<string, any>; words: string }
export const asked: Asked[] = []

const SORT = {
  care: false,
  tasks: [
    { title: 'History essay', step: 'Open a document and type the title', note: 'About the harbour', due: '2026-12-31' },
    { title: 'Call mum', step: 'Find her name in your phone', note: '', due: '' },
    { title: 'Tidy the room', step: 'Put one shirt in the basket', note: '', due: '' },
  ],
  thoughts: ['I never answered Sam'],
  say: 'A few things at once. One of them is nearly a start.',
}
const STEPS = { care: false, steps: ['Put the book on the desk', 'Open it anywhere', 'Read one line aloud', 'Mark the next line'] }
const STUCK = { care: false, why: 'scared', say: 'It matters to you, and that makes the first line feel dangerous.', step: 'Write one bad sentence on purpose', then: ['Write a second one', 'Circle a word you like'] }

const message = (text: string, stop = 'end_turn') => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: text ? [{ type: 'text', text }] : [], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 },
})

/** The same in the form of Groq. */
const choice = (content: string, stop = 'stop') => ({ id: 'chatcmpl-test', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: stop }], usage: { prompt_tokens: 10, completion_tokens: 10 } })

export function standIn(port = 0): Promise<{ server: Server; url: string }> {
  const server = createServer(async (req, res) => {
    let raw = ''
    try {
      for await (const part of req) raw += part
    } catch {
      return void res.destroy()
    }
    const body = raw ? JSON.parse(raw) : {}
    const groq = req.url?.endsWith('/chat/completions') === true
    const content = body.messages?.at(-1)?.content ?? []
    const words = typeof content === 'string' ? content : content.map((b: { type: string; text?: string }) => b.text ?? `[${b.type}]`).join('\n')
    asked.push({ headers: req.headers, body, words })
    const send = (status: number, answer: unknown, head = {}) => {
      res.writeHead(status, { 'content-type': 'application/json', 'request-id': 'req_test', ...head })
      res.end(JSON.stringify(answer))
    }
    const trouble = (status: number, type: string) => send(status, { type: 'error', error: { type, message: 'a test' } }, { 'x-should-retry': 'false' })
    const fields = JSON.stringify(body.output_config?.format?.schema ?? body.response_format?.json_schema?.schema ?? body.messages?.[0]?.content ?? '')
    const answer = JSON.stringify(fields.includes('tasks') ? SORT : fields.includes('steps') ? STEPS : STUCK)
    const reply = (text: string, stop?: string) => send(200, groq ? choice(text, stop) : message(text, stop))

    if (words.includes('test-slow')) await new Promise((done) => setTimeout(done, 2500))
    if (words.includes('test-declined')) return reply('', groq ? 'content_filter' : 'refusal')
    if (words.includes('test-cut')) return reply(answer.slice(0, 40), groq ? 'length' : 'max_tokens')
    if (words.includes('test-shape')) return groq ? trouble(400, 'invalid_request_error') : reply(answer.slice(0, 40), 'schema_enforcement_failed')
    if (words.includes('test-nonsense')) return reply('Sure! Here is your list:')
    if (words.includes('test-empty')) return reply(JSON.stringify({ care: false, tasks: [], thoughts: [], say: '' }))
    if (words.includes('test-busy')) return trouble(429, 'rate_limit_error')
    if (words.includes('test-broken')) return trouble(500, 'api_error')
    if (words.includes('test-key')) return trouble(401, 'authentication_error')
    if (words.includes('test-care')) return reply(JSON.stringify({ care: true, tasks: [], thoughts: [], say: '' }))
    return reply(answer)
  })
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}` })))
}

// Run by itself, it serves the browser tests.
if (process.argv[1]?.endsWith('standin.ts')) void standIn(Number(process.env.PORT ?? 5190)).then(({ url }) => console.log(`stand-in for the AI on ${url}`))
