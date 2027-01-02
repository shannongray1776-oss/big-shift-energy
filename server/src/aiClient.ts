export interface JsonSchemaSpec {
  name: string
  schema: Record<string, unknown>
}

export interface AiClientConfig {
  provider: string
  apiKey: string
  model: string
  baseUrl?: string
}

export function readAiConfig(): AiClientConfig {
  return {
    provider: (process.env.AI_PROVIDER || '').trim().toLowerCase(),
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || '').trim(),
    baseUrl: (process.env.AI_BASE_URL || '').trim() || undefined,
  }
}

export function aiConfigured(config = readAiConfig()): boolean {
  return Boolean(config.provider && config.provider !== 'none' && config.apiKey && config.model)
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(`AI request failed (${response.status})`)
  }
  return response.json()
}

function extractJsonObject(value: unknown): unknown {
  if (value && typeof value === 'object') return value
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1))
    return null
  }
}

export async function completeJson(prompt: string, spec: JsonSchemaSpec, config = readAiConfig()): Promise<unknown> {
  if (!aiConfigured(config)) throw new Error('AI provider is not configured.')
  if (config.provider === 'anthropic') {
    const base = config.baseUrl || 'https://api.anthropic.com'
    const payload = (await postJson(
      `${base.replace(/\/$/, '')}/v1/messages`,
      {
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      {
        model: config.model,
        max_tokens: 400,
        temperature: 0,
        system:
          'Extract staffing confirmation fields from agency email. Return only JSON that matches the requested schema. Ignore resident or patient details.',
        messages: [{ role: 'user', content: `${prompt}\n\nJSON schema:\n${JSON.stringify(spec.schema)}` }],
      },
    )) as { content?: Array<{ type?: string; text?: string }> }
    const text = payload.content?.find((item) => item.type === 'text')?.text
    return extractJsonObject(text)
  }

  const base = config.baseUrl || 'https://api.openai.com/v1'
  const payload = (await postJson(
    `${base.replace(/\/$/, '')}/chat/completions`,
    { Authorization: `Bearer ${config.apiKey}` },
    {
      model: config.model,
      temperature: 0,
      response_format: {
        type: 'json_schema',
        json_schema: { name: spec.name, strict: true, schema: spec.schema },
      },
      messages: [
        {
          role: 'system',
          content:
            'Extract staffing confirmation fields from agency email. Return only JSON. Ignore resident or patient details.',
        },
        { role: 'user', content: prompt },
      ],
    },
  )) as { choices?: Array<{ message?: { content?: string } }> }
  return extractJsonObject(payload.choices?.[0]?.message?.content)
}
