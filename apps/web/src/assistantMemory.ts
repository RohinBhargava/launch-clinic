// Only the server-issued encrypted memory token is kept in the current tab.
export function assistantMemoryKey(sessionId?: string | null, userId?: string | null, clinicId?: string | null) {
  if (!sessionId || !userId || !clinicId) return null;
  return 'launch-clinic:assistant:' + JSON.stringify([sessionId, userId, clinicId]);
}

export function openAssistantMemory(key: string | null) {
  let value: string | undefined;
  try {
    if (key) value = window.sessionStorage.getItem(key) || undefined;
  } catch {
    // Storage can be unavailable in a private or restricted browser.
  }
  return {
    get token() { return value; },
    replace(token: string | undefined) {
      value = token;
      if (!key) return;
      try {
        if (token) window.sessionStorage.setItem(key, token);
        else window.sessionStorage.removeItem(key);
      } catch {
        // Follow-ups in this mounted conversation still use the token in memory.
      }
    }
  };
}
