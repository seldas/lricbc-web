type Failure = { status: 'error' | 'signed_out' | 'wrong_key' | 'rate_limited' | 'unavailable' | 'invalid' | 'not_found'; song?: number };

/** Always resolves; a network or server fault comes back as { status: 'error' }. */
export async function sendJson<T = object>(method: string, url: string, body?: unknown): Promise<({ status: 'ok' } & T) | Failure> {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return await response.json();
  } catch {
    return { status: 'error' };
  }
}
