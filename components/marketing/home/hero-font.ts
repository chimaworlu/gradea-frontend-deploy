import { Lora } from "next/font/google";

// Lora 500 italic, for the last phrase of the homepage heading only (tokens, "hero heading").
// On its own, not in app/fonts.ts, so the app's pages never download it.
export const loraItalic = Lora({
  weight: "500",
  style: "italic",
  subsets: ["latin"],
  display: "swap",
});
