/**
 * The only logging in the AI path. Takes four scalars by design: never a request body, prompt,
 * entry, item, display name or provider response.
 */
export function logAiError(route: string, provider: string, status: number, errClass: string, attempt = 1): void {
  console.error(`logAiError route=${route} provider=${provider} status=${status} class=${errClass} attempt=${attempt}`);
}
