import { isTemplateId, type TemplateId } from "./site/templates/list";

/**
 * The prompt someone typed before they had an account, and the template they chose. They live in
 * localStorage so they are still there after social login, or when an email link opens a new tab.
 */
const promptKey = "folio:prompt";
const templateKey = "folio:template";

/** In characters. A long resume fits. */
export const MAX_PROMPT = 20_000;
export const tooLong = `That’s too long. Keep it under ${MAX_PROMPT.toLocaleString("en")} characters.`;

export const emptyPrompt = "Describe your site first. A sentence is enough.";
export const notSaved = "Your browser didn’t let us save this. Allow this site to store data, then try again.";

/** A prompt, a template or both. A template without words becomes a copy, without AI. */
export type Start = { prompt: string; template: TemplateId | null };

/** Takes the place of whatever was saved before. Returns false when the browser blocks storage or it's full. */
export function saveStart({ prompt, template }: Start): boolean {
  try {
    write(promptKey, prompt);
    write(templateKey, template);
    return true;
  } catch {
    // Half of it with half of an older one would be worse than nothing.
    forget();
    return false;
  }
}

function forget() {
  try {
    localStorage.removeItem(promptKey);
    localStorage.removeItem(templateKey);
  } catch {
    // Nothing was saved if storage is blocked.
  }
}

function write(key: string, value: string | null) {
  if (value) localStorage.setItem(key, value);
  else localStorage.removeItem(key);
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const readSavedPrompt = () => read(promptKey);
export function readSavedTemplate(): TemplateId | null {
  const id = read(templateKey);
  return isTemplateId(id) ? id : null;
}

/** Call once these have been used, so they don't come back. Ones saved since then stay. */
export function clearSavedStart({ prompt, template }: Start) {
  if ((read(promptKey) ?? "") === prompt && readSavedTemplate() === template) forget();
}
