import { describe, expect, it } from "vitest";
import { containsForeignScript, countForeign, findForeignRuns, FOREIGN_PLACEHOLDER, holdBackForeign, isOnlyForeign, scriptsIn } from "./foreign-text";

// Synthetic strings. The first two are what a browser-printed PDF gave back in testing:
// shaped letter forms (Presentation Forms-B) in reversed visual order.
const SHAPED = "ﻞﻘﺘﺴﻣ تﺎﻣﺪﺧ ﺪﻘﻋ";
const SHAPED_LINE = ".(ﻲﻧﺎﺜﻟف اﺮﻄﻟا) ريﻮﺼﻨﻤﻟا ﺪﻟﺎﺧ ﺪﻴﺴﻟوا (ولﻷف اﺮﻄﻟا) ذ.م.م ﺔﻴﻤﻗﺮﻟا ﺪﻨﻳرث وﻮﻧ ﺔﻛﺮﺷ ﻦﻴﺑ ﺪﻘﻌﻟا اﺬﻫ مﺮﺑُ أ";
const NORMAL = "أُبرم هذا العقد بين شركة نورث ويند الرقمية";
const DIGITS = "٧٨٤-١٩٨٥-١٢٣٤٥٦٧-١";
const OTHER: [string, string][] = [
  ["Hebrew", "הסכם שירותים"],
  ["Cyrillic", "Договор об оказании услуг"],
  ["Greek", "Συμφωνητικό παροχής υπηρεσιών"],
  ["Chinese", "服务协议"],
  ["Japanese", "サービス契約書"],
  ["Korean", "서비스 계약서"],
  ["Hindi and related scripts", "सेवा समझौता"],
  ["Thai and related scripts", "สัญญาบริการ"],
];

const slice = (text: string, s: { start: number; end: number }) => text.slice(s.start, s.end);

describe("containsForeignScript", () => {
  it("sees Arabic in any form, and Arabic-Indic digits", () => {
    for (const t of [NORMAL, SHAPED, DIGITS, "٣", "ﺪ", "۱۲"]) expect(containsForeignScript(t), t).toBe(true);
  });
  it.each(OTHER)("sees %s", (_name, text) => {
    expect(containsForeignScript(text)).toBe(true);
  });
  it("does not see English, Western digits or ordinary punctuation", () => {
    for (const t of ["Hello world", "2. FEES", "AED 24,000", "no-at-sign.example", '(the "Client")', "", "50% of the fee, USD 1,200."]) {
      expect(containsForeignScript(t), t).toBe(false);
    }
  });
  it("does not treat accented Latin letters as foreign, so French or Spanish words are NOT held back (a stated limit)", () => {
    for (const t of ["Le client paiera dans 30 jours.", "El cliente pagará en 30 días.", "Der Kunde zahlt Müller GmbH", "café naïve São Paulo İstanbul"]) {
      expect(containsForeignScript(t), t).toBe(false);
    }
  });
  it("does not trip on a single Greek letter used as a symbol, but does on a Greek word", () => {
    expect(containsForeignScript("a 5 \u00B5m tolerance, 50 \u03A9, an \u03B1-test, \u03B2eta and a \u00A9 notice")).toBe(false);
    expect(containsForeignScript("Συμφωνητικό")).toBe(true);
    expect(containsForeignScript("\u03B1\u03B2")).toBe(true);
  });
});

describe("countForeign and scriptsIn", () => {
  it("counts the characters", () => {
    expect(countForeign("ab عقد cd")).toBe(3);
    expect(countForeign("none")).toBe(0);
  });
  it("names the scripts found, so the interface can say which languages were held back", () => {
    expect(scriptsIn(`${NORMAL} ${OTHER[1][1]}`)).toEqual(["Arabic", "Cyrillic"]);
    expect(scriptsIn("English only")).toEqual([]);
  });
});

describe("findForeignRuns", () => {
  it("finds a whole Arabic line as one run, in either letter form", () => {
    for (const t of [NORMAL, SHAPED, SHAPED_LINE]) {
      const runs = findForeignRuns(t);
      expect(runs, t).toHaveLength(1);
      expect(slice(t, runs[0])).toBe(t);
    }
  });
  it("keeps English words outside the run", () => {
    const t = `FREELANCE SERVICES AGREEMENT / ${SHAPED}`;
    const runs = findForeignRuns(t);
    expect(runs).toHaveLength(1);
    expect(slice(t, runs[0])).toBe(SHAPED);
  });
  it("joins words across punctuation and line breaks", () => {
    const t = "عقد : خدمات\n- مستقل";
    expect(slice(t, findForeignRuns(t)[0])).toBe(t);
  });
  it("does not take trailing punctuation into the run", () => {
    expect(slice("عقد خدمات . 2. FEES", findForeignRuns("عقد خدمات . 2. FEES")[0])).toBe("عقد خدمات");
  });
  it("treats a Latin word between foreign words as the end of a run, so an email is still seen by the detectors", () => {
    const t = "البريد khalid.test@example.com الإلكتروني";
    expect(findForeignRuns(t).map((r) => slice(t, r))).toEqual(["البريد", "الإلكتروني"]);
  });
  it("holds back Arabic-Indic digits too, because IDs and phone numbers are written with them", () => {
    const t = `Emirates ID ${DIGITS} ok`;
    expect(findForeignRuns(t).map((r) => slice(t, r))).toEqual([DIGITS]);
  });
  it.each(OTHER)("finds a %s run inside English", (_name, text) => {
    const t = `Title: ${text} . 1. TERM.`;
    expect(findForeignRuns(t).map((r) => slice(t, r))).toEqual([text]);
  });
  it("a full stop attached to the last foreign word goes with it, which is harmless", () => {
    const t = `Title: ${OTHER[1][1]}. 1. TERM.`;
    expect(findForeignRuns(t).map((r) => slice(t, r))).toEqual([`${OTHER[1][1]}.`]);
  });
  it("returns spans that point at the original text, in order", () => {
    const t = `one ${SHAPED} two ${NORMAL} three`;
    const runs = findForeignRuns(t);
    expect(runs.map((r) => slice(t, r))).toEqual([SHAPED, NORMAL]);
    expect(runs[0].end).toBeLessThanOrEqual(runs[1].start);
  });
  it("finds nothing in English text or an empty string, and ignores invisible marks on their own", () => {
    expect(findForeignRuns("The Client will pay AED 24,000 within 75 days.")).toEqual([]);
    expect(findForeignRuns("")).toEqual([]);
    expect(findForeignRuns("hello ‏ world")).toEqual([]);
  });
});

describe("holdBackForeign", () => {
  it("replaces each run with the placeholder and keeps the English around it", () => {
    const out = holdBackForeign(`1. PARTIES. Between X and Y. ${NORMAL}\n2. FEES. Pay AED 100.`);
    expect(out.text).toBe(`1. PARTIES. Between X and Y. ${FOREIGN_PLACEHOLDER}\n2. FEES. Pay AED 100.`);
    expect(out.count).toBe(1);
  });
  it("leaves no foreign character behind, for any input", () => {
    const inputs = [NORMAL, SHAPED, SHAPED_LINE, DIGITS, `a ${SHAPED} b ${DIGITS} c`, "x عقد\n\nعقد y", "(عقد)", "‏عقد‏", ...OTHER.map(([, t]) => `Clause: ${t}.`)];
    for (const t of inputs) expect(containsForeignScript(holdBackForeign(t).text), t).toBe(false);
  });
  it("is a no-op, returning the very same string, when there is nothing to hold back", () => {
    const t = "Nothing to hold back here. Le client paiera dans 30 jours.";
    expect(holdBackForeign(t)).toEqual({ text: t, count: 0 });
  });
  it("is idempotent", () => {
    const once = holdBackForeign(`a ${NORMAL} b`).text;
    expect(holdBackForeign(once)).toEqual({ text: once, count: 0 });
  });
  it("counts several runs", () => {
    expect(holdBackForeign(`${NORMAL} and ${SHAPED}`).count).toBe(2);
  });
});

describe("stray combining marks", () => {
  // A real PDF produced a lone vowel mark (U+064B) after a full stop, which an earlier version missed.
  const MARK = "\u064B";
  it("takes a mark that comes before a foreign run", () => {
    const r = holdBackForeign(`Clause 1 .${MARK} \u0639\u0642\u062F`);
    expect(r.text).not.toContain(MARK);
    expect(r.text).toBe(`Clause 1 ${FOREIGN_PLACEHOLDER}`);
  });
  it("takes a mark that comes after a foreign run", () => {
    const r = holdBackForeign(`\u0639\u0642\u062F .${MARK} then English`);
    expect(r.text).not.toContain(MARK);
    expect(r.text).toBe(`${FOREIGN_PLACEHOLDER} then English`);
  });
  it("leaves ordinary punctuation next to English alone", () => {
    expect(holdBackForeign("Fees apply . Next").text).toBe("Fees apply . Next");
  });
});

describe("isOnlyForeign", () => {
  it("is true when a question is entirely in another language, so there is nothing English to ask", () => {
    expect(isOnlyForeign("هل توجد غرامة تأخير؟")).toBe(true);
    expect(isOnlyForeign("合同可以提前终止吗？")).toBe(true);
  });
  it("is false for an English question, even with some foreign text in it", () => {
    expect(isOnlyForeign("Is there a late fee?")).toBe(false);
    expect(isOnlyForeign("What does عقد mean here?")).toBe(false);
    expect(isOnlyForeign("")).toBe(false);
  });
});
