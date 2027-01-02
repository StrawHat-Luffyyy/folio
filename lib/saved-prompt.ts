/**
 * The prompt someone typed before they had an account. It lives in localStorage
 * so it is still there after social login, or when an email link opens a new tab.
 */
const key = "folio:prompt";

/** In characters. A long resume fits. */
export const MAX_PROMPT = 20_000;
export const tooLong = `That’s too long. Keep it under ${MAX_PROMPT.toLocaleString("en")} characters.`;

/** Returns false when the browser blocks storage. Never throws. */
export function savePrompt(prompt: string): boolean {
  try {
    localStorage.setItem(key, prompt);
    return true;
  } catch {
    return false;
  }
}

export function readSavedPrompt(): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Call once this prompt has been used, so it doesn't come back. One written since then stays. */
export function clearSavedPrompt(used: string) {
  try {
    if (localStorage.getItem(key) === used) localStorage.removeItem(key);
  } catch {
    // Nothing was saved if storage is blocked.
  }
}
