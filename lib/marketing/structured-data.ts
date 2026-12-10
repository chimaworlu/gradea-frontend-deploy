/**
 * Structured data for search and AI search (PRD Section 27), built from the same content items
 * the page shows, so the two never differ.
 */

/** A schema.org FAQPage from the question and answer rows on the page, as safe JSON text. */
export function faqStructuredData(items: readonly { question: string; answer: string }[]): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  // "<" is escaped so the text can never close the script tag it sits in.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
