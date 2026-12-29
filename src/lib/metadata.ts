import type { Metadata } from "next";

export const SITE_TITLE = "Unwafffle: understand what you sign";
export const SITE_DESCRIPTION =
  "Tools that explain documents in plain language. Every point is quoted from your document and checked against its exact words. Explains and flags. Not legal advice.";

/** The picture shown when a link is shared. Made by scripts/make-social-image.ts. */
const IMAGE = {
  url: "/social-card.png",
  width: 1200,
  height: 630,
  alt: "Unwafffle. Understand what you sign. Plain-language explanations, with every point quoted from your document.",
};

/**
 * Everything a search result or a shared link shows for one page. Next replaces the whole openGraph and twitter
 * objects when a page sets its own, so each page gets the full set here. Without it every link would be shared
 * under the home page's title.
 */
export function pageMetadata({ title, description, path }: { title?: string; description: string; path: string }): Metadata {
  const shared = title ? `${title} | Unwafffle` : SITE_TITLE;
  return {
    title: title ?? { absolute: SITE_TITLE },
    description,
    alternates: { canonical: path },
    openGraph: { siteName: "Unwafffle", type: "website", locale: "en", url: path, title: shared, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title: shared, description, images: [IMAGE] },
  };
}
