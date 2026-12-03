import type { Env } from '../env';

export const PROVIDER_TIMEOUT_MS = 8_000;
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODELS = { groq: 'openai/gpt-oss-20b', 'workers-ai': '@cf/meta/llama-3.1-8b-instruct' } as const;

export type ProviderName = keyof typeof DEFAULT_MODELS;

export interface JsonCall {
  system: string;
  user: string;
  /** JSON Schema for the output object (strict-mode compatible: all fields required, no extra keys). */
  schema: { name: string; schema: Record<string, unknown> };
  maxTokens: number;
  temperature: number;
  /** Groq: strict json_schema (true) or JSON-object mode (false). Live testing: strict suits the calavera,
   * but returned json_validate_failed for the drill. aiValidate.ts checks the output either way. */
  strict: boolean;
}

export interface Provider {
  name: ProviderName;
  /** Returns the parsed JSON object, or throws ProviderTimeout / ProviderError. */
  json(call: JsonCall, timeoutMs?: number): Promise<unknown>;
}

export class ProviderTimeout extends Error {}
export class ProviderError extends Error {
  /** Provider error code only (e.g. "json_validate_failed"), reduced to [a-z_]. Never message or output text. */
  constructor(
    public status: number,
    public code = '',
  ) {
    super(`provider status ${status}`);
  }
}

/** Read only `error.code` from a provider error body; everything else (which can echo output) is discarded. */
async function errorCode(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
  const code = body?.error?.code;
  return typeof code === 'string' ? code.toLowerCase().replace(/[^a-z_]/g, '').slice(0, 40) : '';
}

/** `AI_PROVIDER` picks the provider (default Groq). Null when it is not configured, e.g. in local dev. */
export function selectProvider(env: Env): Provider | null {
  const which: ProviderName = env.AI_PROVIDER === 'workers-ai' ? 'workers-ai' : 'groq';
  const model = env.AI_MODEL || DEFAULT_MODELS[which];
  if (which === 'groq') return env.GROQ_API_KEY ? groq(env.GROQ_API_KEY, model) : null;
  return env.AI ? workersAi(env.AI, model) : null;
}

function parseJson(x: unknown): unknown {
  if (typeof x !== 'string') return x;
  try {
    return JSON.parse(x);
  } catch {
    throw new ProviderError(200);
  }
}

function groq(apiKey: string, model: string): Provider {
  return {
    name: 'groq',
    async json(call, timeoutMs = PROVIDER_TIMEOUT_MS) {
      const reasoning = model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {};
      let res: Response;
      try {
        res = await fetch(GROQ_URL, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: call.system },
              { role: 'user', content: call.user },
            ],
            response_format: call.strict
              ? { type: 'json_schema', json_schema: { name: call.schema.name, strict: true, schema: call.schema.schema } }
              : { type: 'json_object' },
            temperature: call.temperature,
            max_completion_tokens: call.maxTokens,
            ...reasoning,
          }),
          signal: AbortSignal.timeout(Math.min(timeoutMs, PROVIDER_TIMEOUT_MS)),
        });
      } catch (e) {
        if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw new ProviderTimeout();
        throw new ProviderError(0);
      }
      if (!res.ok) throw new ProviderError(res.status, await errorCode(res));
      const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null;
      return parseJson(body?.choices?.[0]?.message?.content);
    },
  };
}

function workersAi(ai: Ai, model: string): Provider {
  return {
    name: 'workers-ai',
    async json(call, timeoutMs = PROVIDER_TIMEOUT_MS) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ProviderTimeout()), Math.min(timeoutMs, PROVIDER_TIMEOUT_MS));
      });
      try {
        const run = (ai.run as (m: string, i: unknown) => Promise<unknown>)(model, {
          messages: [
            { role: 'system', content: call.system },
            { role: 'user', content: call.user },
          ],
          response_format: { type: 'json_schema', json_schema: call.schema.schema },
          max_tokens: call.maxTokens,
          temperature: call.temperature,
        });
        const out = (await Promise.race([run, timeout])) as { response?: unknown } | null;
        return parseJson(out?.response);
      } catch (e) {
        if (e instanceof ProviderTimeout || e instanceof ProviderError) throw e;
        throw new ProviderError(0);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
