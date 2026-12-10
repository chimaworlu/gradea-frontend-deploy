import { getContent } from "../../../lib/content";
import { QuestionsSection } from "../QuestionsSection";

/** G1 Questions: the shared section with the homepage's six questions. */
export function HomeQuestions() {
  return <QuestionsSection text={getContent("marketing/home").questions} />;
}
