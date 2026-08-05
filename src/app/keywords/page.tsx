import { listKeywords } from "../../modules/keywords/index";
import { KeywordsClient } from "./keywords-client";

export const dynamic = "force-dynamic";

export default async function KeywordsPage() {
  const keywords = await listKeywords();
  return <KeywordsClient initialKeywords={keywords} />;
}
