import type { Metadata } from "next";
import { ProfileScreen } from "../../components/profile/ProfileScreen";
import { getContent } from "../../lib/content";

// F5 Profile (Build Plan Phase 5): signed-in people only. A private page, kept out of search.
const content = getContent("app/profile");

export const metadata: Metadata = {
  title: content.meta.title,
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <ProfileScreen />;
}
