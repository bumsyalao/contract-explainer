/**
 * The single list of tools. The home page grid, the tools menu and the footer all read from here,
 * so adding a tool is one entry plus its page.
 */

export const CATEGORIES = [
  { id: "understand", name: "Understand", blurb: "Plain-language explanations of what a document says." },
  { id: "privacy", name: "Privacy", blurb: "Keep personal details on your device." },
  { id: "compare", name: "Compare", blurb: "See what changed between versions." },
  { id: "prepare", name: "Prepare", blurb: "Get ready before you sign." },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export type IconId = "explain" | "redact" | "compare" | "questions" | "revise" | "script";

export type Tool = {
  id: string;
  name: string;
  /** One line, shown on the card. */
  shortDescription: string;
  category: CategoryId;
  status: "live" | "coming_soon";
  /** Where the tool lives. Only live tools have a page. */
  href: string;
  icon: IconId;
  badge?: "New" | "Beta";
  plan?: "free" | "paid";
  /** For coming-soon tools: a sentence on what the tool will do. */
  willDo?: string;
};

export const TOOLS: Tool[] = [
  {
    id: "explain-contract",
    name: "Explain a contract",
    shortDescription: "Key terms and risky clauses in plain language, each with its exact quote and page.",
    category: "understand",
    status: "live",
    href: "/tools/explain-contract",
    icon: "explain",
    plan: "free",
  },
  {
    id: "redact",
    name: "Redact personal details",
    shortDescription: "Find and replace names, numbers and addresses. Works on your device.",
    category: "privacy",
    status: "live",
    href: "/tools/redact",
    icon: "redact",
    badge: "New",
    plan: "free",
  },
  {
    id: "compare-versions",
    name: "Compare two versions",
    shortDescription: "See what changed between two drafts of a document.",
    category: "compare",
    status: "coming_soon",
    href: "/tools/compare-versions",
    icon: "compare",
    willDo: "Upload two versions and get the changes that matter, each one quoted from both drafts.",
  },
  {
    id: "questions-before-signing",
    name: "Questions to ask before signing",
    shortDescription: "Plain questions to raise with the other side, drawn from flagged clauses.",
    category: "prepare",
    status: "coming_soon",
    href: "/tools/questions-before-signing",
    icon: "questions",
    willDo: "Turn the clauses worth a second look into questions you can ask the other side.",
  },
  {
    id: "revision-suggestions",
    name: "Revision suggestions",
    shortDescription: "Suggested wording changes for clauses you want to raise with the other side.",
    category: "prepare",
    status: "coming_soon",
    href: "/tools/revision-suggestions",
    icon: "revise",
    willDo: "Suggests alternative wording for the clauses worth a second look, as options you can take to the other side.",
  },
  {
    id: "negotiation-scripts",
    name: "Negotiation scripts",
    shortDescription: "Short, polite wording for raising a clause with the other side.",
    category: "prepare",
    status: "coming_soon",
    href: "/tools/negotiation-scripts",
    icon: "script",
    willDo: "Gives you plain wording for raising a flagged clause, ready for an email or a call.",
  },
];

export const liveTools = () => TOOLS.filter((t) => t.status === "live");
export const getTool = (id: string) => TOOLS.find((t) => t.id === id);
export const toolsIn = (category: CategoryId) => TOOLS.filter((t) => t.category === category);
/** Categories that have at least one tool, in display order. */
export const usedCategories = () => CATEGORIES.filter((c) => toolsIn(c.id).length > 0);

export type CategoryFilter = CategoryId | "all";

/** The tools to show for a filter, live tools first. */
export function filterTools(filter: CategoryFilter): Tool[] {
  const list = filter === "all" ? TOOLS : TOOLS.filter((t) => t.category === filter);
  return [...list.filter((t) => t.status === "live"), ...list.filter((t) => t.status !== "live")];
}
