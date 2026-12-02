/**
 * Fraunces, the heading font for the home page only. It lives in its own module so that only the home page
 * imports it: Next then preloads the file on that page and nowhere else, and every other page keeps its
 * first paint free of a font it never uses.
 *
 * It is a variable font with the optical-size axis (Next only allows axes on the full variable font, so the
 * file carries every weight). The site only ever asks for weight 500 from it, and a test enforces that.
 * The variable is set on the home page's <main>, and --font-display is defined there too (see globals.css).
 */
import { Fraunces } from "next/font/google";

export const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz"],
});
