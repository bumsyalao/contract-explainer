/**
 * The two typefaces. next/font downloads them when the site is built and serves them from our own domain,
 * so a visitor's browser never contacts Google.
 *
 *  - Inter, for body text, navigation, buttons, labels, forms and the tool workspace.
 *  - Source Serif 4, for the wordmark, headings, card titles and contract text. It includes the optical-size
 *    axis, so small text and large headings are each drawn at their own best proportions.
 *
 * Both are variable fonts, so one file covers every weight. The CSS variables set here are wrapped by
 * --font-sans and --font-serif in globals.css, which add fallbacks for the moment before a font arrives.
 */
import { Inter, Source_Serif_4 } from "next/font/google";

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
  display: "swap",
  axes: ["opsz"],
});
