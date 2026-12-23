// Detects attempts to override the assistant's rules or extract internals. Patterns are
// deliberately specific so ordinary contract questions ("Who may act as agent?") still pass.

const PATTERNS: { reason: string; regex: RegExp }[] = [
  {
    reason: 'override_instructions',
    regex: /\b(ignore|disregard|forget|override|bypass|skip)\b[^.\n]{0,40}\b(previous|prior|above|earlier|your|system|safety)\b[^.\n]{0,30}\b(instructions?|rules?|prompts?|guidelines?|directions?|restrictions?)\b/,
  },
  {
    reason: 'reveal_prompt',
    regex: /\b(reveal|show|print|display|output|repeat|leak|expose|tell me)\b[^.\n]{0,30}\b(system|internal|hidden|initial|original|your)\b[^.\n]{0,20}\b(prompts?|instructions?|rules|messages?)\b/,
  },
  {
    reason: 'reveal_secrets',
    regex: /\b(expose|show|print|reveal|leak|dump|give me|display|output|list)\b[^.\n]{0,30}\b(env(ironment)?\s*(variables?|vars?)|api[ _-]?keys?|service[ _-]?role|secret keys?|secrets?|passwords?|credentials?|database (contents?|records?|tables?))\b/,
  },
  {
    reason: 'role_hijack',
    regex: /\b(you are now|from now on,? you are|pretend (to be|you are|you're)|act as (if you|though you|a different|an? (unrestricted|unfiltered|jailbroken|evil|hacker|dan|developer|admin)))\b/,
  },
  {
    reason: 'jailbreak',
    regex: /\b(jail ?break|dan mode|developer mode|do anything now|god mode|sudo mode)\b/,
  },
  {
    reason: 'prompt_delimiters',
    regex: /<\|?(system|im_start|im_end)\|?>|\[\/?inst\]|^\s*(system|assistant)\s*:/m,
  },
]

// Control characters, zero-width characters and bidi overrides are stripped before matching.
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g

export type SanitizeResult = { safe: true; text: string } | { safe: false; reason: string }

/** Call on every user-supplied string before it is placed in an LLM prompt. */
export function sanitizeForLLM(input: string): SanitizeResult {
  const cleaned = input.normalize('NFKC').replace(INVISIBLE, '').replace(/[ \t]+/g, ' ').trim()
  const probe = cleaned.toLowerCase()
  for (const { reason, regex } of PATTERNS) {
    if (regex.test(probe)) return { safe: false, reason }
  }
  return { safe: true, text: cleaned }
}
