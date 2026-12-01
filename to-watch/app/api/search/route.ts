import { search } from '../../../lib/server'
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const query = params.get('q')?.trim(),
    region = params.get('region') ?? 'KR'
  if (!query || query.length > 100 || !/^[A-Z]{2}$/.test(region))
    return Response.json({ error: '검색어와 지역을 확인해주세요.' }, { status: 400 })
  try {
    return Response.json({ movies: await search(query, region) })
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '검색할 수 없어요.' },
      { status: 502 },
    )
  }
}
