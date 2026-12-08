/**
 * Anti-AI Slop Sanitizer & Quality Guardrail
 *
 * Cleans LLM-generated JLPT explanations (Indonesian & English) by removing:
 * - Sycophantic or generic filler openers ("Tentu saja!", "Great question!", "Let's dive in!")
 * - Leaked Markdown formatting (**bold**, ### headings, backticks, bullet clutter)
 * - Bloated AI buzzword clichés ("delve into", "tapestry", "sangat krusial untuk dipahami bahwa")
 * - Decorative emoji spam while preserving JLPT symbols (★, →, ・, 「」, ①-④)
 */

export interface TryOutExplanationLike {
  focusTag: string;
  questionMeaning: string;
  whyChosenWrong: string;
  whyCorrectRight: string;
  distractorNotes: string;
  studyTip: string;
}

const FILLER_OPENER_PATTERNS: readonly RegExp[] = [
  // Indonesian sycophantic & filler openers
  /^(?:halo(?:\s+pelajar|\s+semua|\s+teman-teman)?|hai(?:\s+pelajar)?|selamat\s+(?:pagi|siang|sore|malam))[!.,:\s-]+/i,
  /^(?:tentu(?:\s+saja)?|baik(?:\s+lah)?|oke|siap|bagus\s+sekali|pertanyaan\s+(?:yang\s+)?(?:sangat\s+)?(?:bagus|menarik|hebat))[!.,:\s-]+/i,
  /^(?:mari\s+kita\s+(?:bahas|bedah|pelajari|lihat)(?:\s+bersama)?|yuk\s+kita\s+(?:bahas|lihat))[!.,:\s-]+/i,
  /^(?:sebagai\s+(?:pengajar|sensei|guru)\s+jlpt[^.\n]*[.\n]\s*)/i,
  /^(?:penting\s+untuk\s+(?:diketahui|dipahami|diingat)\s+bahwa\s+)/i,
  /^(?:perlu\s+(?:diketahui|dicatat|diingat)\s+bahwa\s+)/i,
  /^(?:dalam\s+bahasa\s+jepang,\s+sangat\s+(?:penting|krusial)\s+untuk\s+memahami\s+bahwa\s+)/i,
  /^(?:pada\s+intinya|secara\s+keseluruhan|menariknya|patut\s+dicatat)[,:\s]+/i,
  // English sycophantic & filler openers (aligned with anti-ai-slop-writing banned-words)
  /^(?:certainly|sure|of\s+course|absolutely|indeed|moreover|furthermore|additionally|interestingly|notably|importantly|overall)[!.,:\s-]+/i,
  /^(?:great\s+question|excellent\s+question|good\s+question|awesome\s+question)[!.,:\s-]+/i,
  /^(?:let'?s\s+(?:dive\s+in(?:to)?|break\s+(?:this|it)\s+down|explore|take\s+a\s+look\s+at))[!.,:\s-]+/i,
  /^(?:as\s+a\s+jlpt\s+(?:teacher|sensei|instructor)[^.\n]*[.\n]\s*)/i,
  /^(?:it(?:'s|\s+is)\s+(?:important|crucial|worth|essential)\s+to\s+(?:note|remember|understand)\s+that\s+)/i,
  /^(?:at\s+its\s+core|in\s+essence|in\s+a\s+nutshell|in\s+conclusion|the\s+bottom\s+line\s+is|here'?s\s+the\s+(?:thing|deal)|without\s+further\s+ado)[,:\s]+/i,
  /^(?:it\s+goes\s+without\s+saying\s+that\s+)/i,
];

const CLICHE_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bsangat\s+krusial\s+untuk\s+dipahami\s+bahwa\b/gi, 'penting:'],
  [/\btidak\s+dapat\s+dipungkiri\s+bahwa\b/gi, ''],
  [/\bsecara\s+keseluruhan,?\s+dapat\s+disimpulkan\s+bahwa\b/gi, 'Intinya,'],
  [/\bdelve\s+deep(?:er)?\s+into\b/gi, 'examine'],
  [/\bdelve\s+into\b/gi, 'examine'],
  [/\bdelves\s+into\b/gi, 'examines'],
  [/\bunlock\s+(?:true\s+)?mastery\s+of\b/gi, 'master'],
  [/\brich\s+tapestry\s+of\b/gi, ''],
  [/\btapestry\s+of\b/gi, 'mix of'],
  [/\bgame[\s-]changer\b/gi, 'key point'],
  [/\bin\s+the\s+realm\s+of\s+japanese\s+grammar\b/gi, 'in Japanese grammar'],
  [/\bin\s+the\s+realm\s+of\b/gi, 'in'],
  [/\ba\s+testament\s+to\b/gi, 'proof of'],
  [/\butilize\b/gi, 'use'],
  [/\butilizes\b/gi, 'uses'],
  [/\butilizing\b/gi, 'using'],
  [/\bcommence\b/gi, 'start'],
  [/\bpivotal\b/gi, 'key'],
  [/\bcrucial\b/gi, 'important'],
  [/\bparamount\b/gi, 'essential'],
  [/\bseamless\b/gi, 'smooth'],
  [/\bseamlessly\b/gi, 'smoothly'],
  [/\bnuanced\b/gi, 'subtle'],
  [/\bunderscore\b/gi, 'show'],
  [/\bunderscores\b/gi, 'shows'],
  [/\bbolster\b/gi, 'support'],
  [/\bfacilitate\b/gi, 'help'],
  [/\baforementioned\b/gi, 'earlier'],
  [/\bmyriad\s+of\b/gi, 'many'],
  [/\bplethora\s+of\b/gi, 'many'],
];

// Decorative pictographs / emoji blocks (intentionally excludes U+2605 ★, U+2606 ☆, arrows, CJK, circled digits)
const DECORATIVE_EMOJI_RE =
  /[\u{1F300}-\u{1FAFF}\u{2728}\u{1F000}-\u{1F02F}]+/gu;

const MARKDOWN_HEADING_RE = /^\s{0,3}#{1,6}\s+/gm;
const MARKDOWN_BOLD_RE = /\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g;
const MARKDOWN_ITALIC_RE = /(^|[^\w*])\*([^*\n]+?)\*(?=[^\w*]|$)/g;
const MARKDOWN_CODE_RE = /`([^`\n]+?)`/g;
const EXCESS_EXCLAMATION_RE = /!{2,}/g;
const PROSE_EM_DASH_RE = /(?<=\S)\s*—\s*(?=\S)/g;
const MULTI_SPACE_RE = /[ \t]{2,}/g;

function stripMarkdownNoise(text: string): string {
  let out = text
    .replace(/\r\n/g, '\n')
    .replace(MARKDOWN_HEADING_RE, '')
    .replace(MARKDOWN_BOLD_RE, (_m, a, b) => a ?? b ?? '')
    .replace(MARKDOWN_ITALIC_RE, (_m, prefix, inner) => `${prefix}${inner}`)
    .replace(MARKDOWN_CODE_RE, '$1');

  // Remove redundant leading bullet markers only on single-line outputs
  if (!out.includes('\n')) {
    out = out.replace(/^\s*[-*•]\s+/, '');
  } else {
    out = out.replace(/^\s*[-*•]\s+/gm, '• ');
  }

  return out;
}

function stripFillerOpeners(text: string): string {
  let out = text.trim();
  // Up to 3 passes in case multiple filler phrases stack ("Tentu saja! Mari kita bahas...")
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const pattern of FILLER_OPENER_PATTERNS) {
      const next = out.replace(pattern, '');
      if (next !== out) {
        out = next.trim();
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Capitalize first Latin character if stripping an opener left a lowercase start
  if (/^[a-z]/.test(out)) {
    out = out.charAt(0).toUpperCase() + out.slice(1);
  }
  return out;
}

export function sanitizeAiSlopText(input: string, maxLen?: number): string {
  if (typeof input !== 'string') return '';
  let out = stripMarkdownNoise(input);
  out = out.replace(DECORATIVE_EMOJI_RE, '');
  out = stripFillerOpeners(out);

  for (const [pattern, replacement] of CLICHE_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  out = out
    .replace(PROSE_EM_DASH_RE, ', ')
    .replace(EXCESS_EXCLAMATION_RE, '!')
    .replace(MULTI_SPACE_RE, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+([.,;!?])/g, '$1')
    .trim();

  if (typeof maxLen === 'number' && maxLen > 0 && out.length > maxLen) {
    out = out.slice(0, maxLen).trim();
  }
  return out;
}

export function sanitizeTryOutExplanation<T extends TryOutExplanationLike>(
  explanation: T,
  fallbackFocusTag = 'Pembahasan JLPT',
): T {
  return {
    ...explanation,
    focusTag:
      sanitizeAiSlopText(explanation.focusTag, 80) || fallbackFocusTag,
    questionMeaning: sanitizeAiSlopText(explanation.questionMeaning, 600),
    whyChosenWrong: sanitizeAiSlopText(explanation.whyChosenWrong, 1000),
    whyCorrectRight: sanitizeAiSlopText(explanation.whyCorrectRight, 1200),
    distractorNotes: sanitizeAiSlopText(explanation.distractorNotes, 600),
    studyTip: sanitizeAiSlopText(explanation.studyTip, 400),
  };
}

export function detectAiSlopPatterns(input: string): string[] {
  if (typeof input !== 'string' || !input.trim()) return [];
  const findings: string[] = [];

  if (FILLER_OPENER_PATTERNS.some((re) => re.test(input.trim()))) {
    findings.push('filler_opener');
  }
  if (
    MARKDOWN_HEADING_RE.test(input) ||
    /\*\*[^*\n]+?\*\*|__[^_\n]+?__|^\s*```/m.test(input)
  ) {
    findings.push('markdown_leak');
  }
  if (DECORATIVE_EMOJI_RE.test(input)) {
    findings.push('emoji_spam');
  }
  if (
    CLICHE_REPLACEMENTS.some(([re]) => {
      re.lastIndex = 0;
      return re.test(input);
    })
  ) {
    findings.push('ai_cliche');
  }
  if (PROSE_EM_DASH_RE.test(input)) {
    findings.push('em_dash_overuse');
  }
  if (EXCESS_EXCLAMATION_RE.test(input)) {
    findings.push('excessive_exclamation');
  }

  return findings;
}
