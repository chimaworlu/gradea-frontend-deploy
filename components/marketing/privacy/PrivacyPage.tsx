import { getContent } from "../../../lib/content";
import { LegalPage } from "../legal/LegalPage";

/**
 * G5 Privacy: a calm reading page (G5 notes). The header, then the contents list beside the eight
 * sections, each with its own address (/privacy#how-long-we-keep-it). Every statement is the notes'
 * exact copy, from the PRD (sections 12, 18, 19, FR-47, FR-54). No entrance animation and no CTA.
 */
export function PrivacyPage() {
  return <LegalPage text={getContent("marketing/privacy")} />;
}
