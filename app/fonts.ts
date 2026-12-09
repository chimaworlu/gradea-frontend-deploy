import { Inter, Lora } from "next/font/google";

// Lora 500 and 600 for headings (design tokens, "font > loading"), Inter 400 to 700 for text.
// The variable names are the ones tokens.css reads (--font-family-lora, --font-family-inter).
export const lora = Lora({
  weight: ["500", "600"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-lora",
});

// Inter includes latin-ext so the naira sign renders. Prices are always set in Inter.
export const inter = Inter({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-inter",
});
