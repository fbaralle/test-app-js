const DEFAULT_FLAGS = {
  dark_mode: true,
  show_favorites: true,
  show_exports: true,
  show_page_views: true,
  experimental_features: false,
}

const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  })

export async function handleFlags(request, env) {
  const method = request.method

  if (method === 'GET') {
    try {
      const kv = env.FLAGS
      if (!kv) {
        return json(
          { error: 'FLAGS KV binding not available', flags: DEFAULT_FLAGS },
          { status: 503 }
        )
      }

      const flags = { ...DEFAULT_FLAGS }
      for (const key of Object.keys(DEFAULT_FLAGS)) {
        const value = await kv.get(`flag:${key}`)
        if (value !== null) flags[key] = value === 'true'
      }

      return json({ flags })
    } catch (e) {
      return json(
        {
          error: e instanceof Error ? e.message : 'KV error',
          flags: DEFAULT_FLAGS,
        },
        { status: 500 }
      )
    }
  }

  if (method === 'POST') {
    try {
      const kv = env.FLAGS
      if (!kv) {
        return json(
          { error: 'FLAGS KV binding not available' },
          { status: 503 }
        )
      }

      const body = await request.json()
      const { flag, value } = body

      if (!flag || typeof value !== 'boolean') {
        return json(
          { error: 'flag (string) and value (boolean) are required' },
          { status: 400 }
        )
      }

      if (!(flag in DEFAULT_FLAGS)) {
        return json({ error: `Unknown flag: ${flag}` }, { status: 400 })
      }

      await kv.put(`flag:${flag}`, String(value))
      return json({ success: true, flag, value })
    } catch (e) {
      return json(
        { error: e instanceof Error ? e.message : 'KV error' },
        { status: 500 }
      )
    }
  }

  return json({ error: 'Method not allowed' }, { status: 405 })
}
