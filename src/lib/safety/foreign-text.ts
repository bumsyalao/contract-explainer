/**
 * Only the English text of a contract is analysed. Text in another script is held back: each run
 * is replaced by a placeholder before anything is sent to the model. Pure, so it runs in the
 * browser and on the server.
 *
 * Why: in a test PDF, Arabic came out of extraction as shaped letter forms in reversed visual
 * order, so the detectors cannot find Arabic names and a typed Arabic name matches nothing. It
 * cannot be redacted, so it is not sent. Translations add nothing to an analysis of the English.
 *
 * Limits, stated plainly:
 *  - This goes by script. Arabic, Hebrew, Cyrillic, Greek, Chinese, Japanese, Korean, Hindi, Thai
 *    and the other non-Latin scripts are held back. A language written in the Latin alphabet
 *    (French, Spanish, German, Turkish and so on) is NOT recognised and is sent as it is.
 *  - If a contract says another language version prevails, an analysis of the English alone may
 *    not match what governs. The interface says so.
 */

export const FOREIGN_PLACEHOLDER = "[non-English text not sent]";

// Named so the interface can say which languages were held back.
const SCRIPTS: { name: string; test: RegExp }[] = [
  { name: "Arabic", test: /[\p{Script=Arabic}٠-٩۰-۹]/u },
  { name: "Hebrew", test: /\p{Script=Hebrew}/u },
  { name: "Cyrillic", test: /\p{Script=Cyrillic}/u },
  { name: "Greek", test: /\p{Script=Greek}/u },
  { name: "Chinese", test: /\p{Script=Han}/u },
  { name: "Japanese", test: /[\p{Script=Hiragana}\p{Script=Katakana}]/u },
  { name: "Korean", test: /\p{Script=Hangul}/u },
  { name: "Hindi and related scripts", test: /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}]/u },
  { name: "Tamil, Telugu and related scripts", test: /[\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u },
  { name: "Thai and related scripts", test: /[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u },
  { name: "Armenian or Georgian", test: /[\p{Script=Armenian}\p{Script=Georgian}]/u },
  { name: "Ethiopic, Syriac or Thaana", test: /[\p{Script=Ethiopic}\p{Script=Syriac}\p{Script=Thaana}]/u },
];

const FOREIGN_CHAR = new RegExp(`(?:${SCRIPTS.map((s) => s.test.source).join("|")})`, "u");
const FOREIGN_CHARS = new RegExp(FOREIGN_CHAR.source, "gu");
// Marks that carry no text of their own: bidi controls, zero-width characters, the Arabic tatweel.
const INVISIBLE = /^[​-‏‪-‮⁦-⁩﻿ـ]+$/;
const PUNCTUATION_ONLY = /^[\p{P}\p{S}]+$/u;
// Punctuation and combining marks with at least one mark, such as a full stop plus a vowel sign.
const MARK_TOKEN = /^(?=.*\p{M})[\p{P}\p{S}\p{M}]+$/u;

export type Span = { start: number; end: number };

const GREEK_CHAR = /\p{Script=Greek}/u;

/**
 * One whitespace-free word. Greek needs two letters or more, because single Greek letters turn up
 * as symbols in English contracts (a 50 ohm part, an alpha test) and are not another language.
 */
function isForeignWord(word: string): boolean {
  if (!FOREIGN_CHAR.test(word)) return false;
  const letters = [...word];
  const greek = letters.filter((c) => GREEK_CHAR.test(c)).length;
  const others = letters.filter((c) => FOREIGN_CHAR.test(c) && !GREEK_CHAR.test(c)).length;
  return others > 0 || greek >= 2;
}

/** True when the text contains a word in a non-Latin script. */
export function containsForeignScript(text: string): boolean {
  return text.split(/\s+/).some((w) => w !== "" && isForeignWord(w));
}

/** How many characters of the text are from a non-Latin script. */
export function countForeign(text: string): number {
  return (text.match(FOREIGN_CHARS) ?? []).length;
}

/** The names of the scripts found in the text, such as ["Arabic", "Cyrillic"]. */
export function scriptsIn(text: string): string[] {
  return SCRIPTS.filter((s) => s.test.test(text)).map((s) => s.name);
}

/**
 * Runs of non-Latin text in `text`, as spans of the ORIGINAL text. A run is one or more words that
 * contain such a character, joined across spaces, line breaks and bare punctuation. A Latin word
 * between two foreign words (an email address, a company name) ends the run, so the detectors
 * still see it.
 */
export function findForeignRuns(text: string): Span[] {
  const runs: Span[] = [];
  let current: Span | null = null;
  // A stray combining mark (PDF extraction can leave one on its own) next to a run belongs to it.
  let strayMark: Span | null = null;
  for (const m of text.matchAll(/\S+/g)) {
    const word = m[0];
    const start = m.index;
    const end = start + word.length;
    const markOnly = MARK_TOKEN.test(word);
    if (isForeignWord(word)) {
      if (current) current.end = end;
      else current = { start: strayMark ? strayMark.start : start, end };
      strayMark = null;
    } else if (current && markOnly) {
      current.end = end; // marks are part of the foreign text, so they go with it
    } else if (current && (PUNCTUATION_ONLY.test(word) || INVISIBLE.test(word))) {
      // Bridges the gap, but is only kept if more foreign text follows.
    } else if (current) {
      runs.push(current);
      current = null;
      strayMark = markOnly ? { start, end } : null;
    } else {
      strayMark = markOnly ? { start, end } : null;
    }
  }
  if (current) runs.push(current);
  return runs;
}

/** The text with every non-Latin run replaced by the placeholder. */
export function holdBackForeign(text: string): { text: string; count: number } {
  const runs = findForeignRuns(text);
  if (runs.length === 0) return { text, count: 0 };
  let out = "";
  let cursor = 0;
  for (const r of runs) {
    out += text.slice(cursor, r.start) + FOREIGN_PLACEHOLDER;
    cursor = r.end;
  }
  return { text: out + text.slice(cursor), count: runs.length };
}

/** True when nothing is left to ask about once the foreign text is set aside (no Latin letters remain). */
export function isOnlyForeign(text: string): boolean {
  const held = holdBackForeign(text);
  return held.count > 0 && !/\p{Script=Latin}/u.test(held.text.split(FOREIGN_PLACEHOLDER).join(" "));
}
