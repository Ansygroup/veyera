// Thin client for the Veyera backend (server/). Off by default: the app
// still reads from localStorage. Flip USE_BACKEND to true and replace the
// store calls with these helpers to move to a real backend.

export const API_BASE = "http://127.0.0.1:8787";
export const USE_BACKEND = false;

export async function apiGet<T>(path: string): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`);
  if (!r.ok) throw new Error(`GET ${path} failed: ${r.status}`);
  return r.json();
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(headers ?? {}) },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`POST ${path} failed: ${r.status}`);
  return r.json();
}

export async function apiDelete(path: string, headers?: Record<string, string>): Promise<void> {
  const r = await fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers: headers ?? {},
  });
  if (!r.ok) throw new Error(`DELETE ${path} failed: ${r.status}`);
}

export async function apiChat(
  message: string,
  context: unknown,
): Promise<string | null> {
  try {
    const r = (await apiPost<{ reply?: string }>("/api/chat", { message, context })) as any;
    return typeof r?.reply === "string" ? r.reply : null;
  } catch {
    return null;
  }
}
