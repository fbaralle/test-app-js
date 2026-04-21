const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  })

export async function handleExport(request, env) {
  const url = new URL(request.url)
  const method = request.method

  if (method === 'GET') {
    const exportId = url.searchParams.get('id')

    if (!exportId) {
      try {
        const list = await env.WEBFLOW_CLOUD_MEDIA.list({ prefix: 'exports/', limit: 10 })
        const exports = list.objects.map((obj) => ({
          key: obj.key,
          size: obj.size,
          uploaded: obj.uploaded.toISOString(),
        }))
        return json({ exports })
      } catch (e) {
        return json(
          { error: e instanceof Error ? e.message : 'R2 error' },
          { status: 500 }
        )
      }
    }

    try {
      const object = await env.WEBFLOW_CLOUD_MEDIA.get(`exports/${exportId}`)
      if (!object) return json({ error: 'Export not found' }, { status: 404 })

      const data = await object.text()
      return json({
        id: exportId,
        data: JSON.parse(data),
        metadata: {
          size: object.size,
          uploaded: object.uploaded.toISOString(),
        },
      })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'R2 error' },
        { status: 500 }
      )
    }
  }

  if (method === 'POST') {
    try {
      const body = await request.json()
      const exportId = `export-${Date.now()}`
      const exportData = {
        id: exportId,
        createdAt: new Date().toISOString(),
        data: body,
      }

      await env.WEBFLOW_CLOUD_MEDIA.put(
        `exports/${exportId}`,
        JSON.stringify(exportData),
        { httpMetadata: { contentType: 'application/json' } }
      )

      return json({
        success: true,
        id: exportId,
        url: `/api/export?id=${exportId}`,
      })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'R2 error' },
        { status: 500 }
      )
    }
  }

  return json({ error: 'Method not allowed' }, { status: 405 })
}
