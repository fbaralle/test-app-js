const SENSITIVE_PATTERNS = [
  /SECRET/i,
  /KEY/i,
  /TOKEN/i,
  /PASSWORD/i,
  /CREDENTIAL/i,
  /AUTH/i,
  /PRIVATE/i,
  /API_KEY/i,
  /APIKEY/i,
  /ACCESS/i,
  /BEARER/i,
  /JWT/i,
  /CERT/i,
  /SSL/i,
]

function isSensitive(name) {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(name))
}

function filterEnvVarNames(names) {
  return names.filter((name) => !isSensitive(name)).sort()
}

export async function handleEnvDebug(_request, env) {
  const allEnvNames = Object.keys(env || {})
  const filteredNames = filterEnvVarNames(allEnvNames)

  return new Response(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      environment: 'backend',
      total: allEnvNames.length,
      filtered: filteredNames.length,
      hidden: allEnvNames.length - filteredNames.length,
      envVarNames: filteredNames,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  )
}
