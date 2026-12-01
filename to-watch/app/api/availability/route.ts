import { adapter, live } from '../../../lib/server'
export const maxDuration = 60
export async function POST(request: Request) {
  try {
    const { ids, region } = (await request.json()) as { ids: number[]; region: string }
    if (
      !live() ||
      !Array.isArray(ids) ||
      ids.length > 50 ||
      ids.some((id) => !Number.isSafeInteger(id) || id <= 0) ||
      !/^[A-Z]{2}$/.test(region)
    )
      return Response.json({ error: '시청 정보를 확인할 수 없어요.' }, { status: 400 })
    const movies = []
    for (let i = 0; i < ids.length; i += 12)
      movies.push(
        ...(await Promise.all(ids.slice(i, i + 12).map((id) => adapter.details(id, region)))),
      )
    return Response.json({ movies })
  } catch {
    return Response.json({ error: '시청 정보를 불러오지 못했어요.' }, { status: 502 })
  }
}
