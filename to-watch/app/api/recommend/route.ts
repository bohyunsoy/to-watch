import { candidates, live, select, validInput, type Input } from '../../../lib/server'
export const maxDuration = 60
export async function POST(request: Request) {
  let input: Input
  try {
    input = await request.json()
    if (!validInput(input)) throw Error()
  } catch {
    return Response.json({ error: '감상 목표와 OTT를 확인해주세요.' }, { status: 400 })
  }
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      const send = (data: object) => controller.enqueue(encoder.encode(JSON.stringify(data) + '\n'))
      try {
        send({ stage: 0 })
        const pool = await candidates(input, () => send({ stage: 1 }))
        send({ stage: 2 })
        const movies = await select(pool, input, request.signal)
        send({ movies, demo: !live() })
      } catch (error) {
        send({ error: error instanceof Error ? error.message : '영화 목록을 불러오지 못했어요.' })
      } finally {
        controller.close()
      }
    },
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  })
}
