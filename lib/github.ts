const githubAddress =
  /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|@)?([a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38})(?:[/?#].*)?$/i;

/** The username in "maya", "@maya" or "https://github.com/maya", or null. */
export function parseGithubUsername(input: string): string | null {
  return input.trim().match(githubAddress)?.[1] ?? null;
}

/** Adds a GitHub line to the prompt, or updates the one already there. */
export function addGithubToPrompt(prompt: string, username: string): string {
  const line = `GitHub: github.com/${username}`;
  const existing = /^GitHub: github\.com\/\S*$/m;
  if (existing.test(prompt)) return prompt.replace(existing, line);
  return prompt.trim() ? `${prompt.trimEnd()}\n${line}` : line;
}
