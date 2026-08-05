/**
 * Seeds the default print-on-demand / home-textile keyword list from the
 * project brief (section 3). Keywords are fully configurable afterward via
 * the keywords module/UI — this is just a starting point so a first run
 * doesn't require manual data entry.
 */
import { prisma } from "../src/lib/db/client";
import { config } from "../src/lib/config/index";

const DEFAULT_KEYWORDS: Array<{ value: string; group: string }> = [
  { value: "duvar halısı", group: "Duvar Halısı" },
  { value: "kişiye özel duvar halısı", group: "Duvar Halısı" },
  { value: "doğum günü duvar halısı", group: "Duvar Halısı" },
  { value: "çocuk odası duvar halısı", group: "Duvar Halısı" },
  { value: "doğum günü arka fon", group: "Arka Fon" },
  { value: "baby shower arka fon", group: "Arka Fon" },
  { value: "masa örtüsü", group: "Masa Örtüsü" },
  { value: "desenli masa örtüsü", group: "Masa Örtüsü" },
  { value: "leke tutmaz masa örtüsü", group: "Masa Örtüsü" },
  { value: "runner", group: "Runner" },
  { value: "amerikan servis", group: "Runner" },
  { value: "piknik örtüsü", group: "Piknik" },
];

async function main() {
  for (const kw of DEFAULT_KEYWORDS) {
    await prisma.keyword.upsert({
      where: { value: kw.value },
      update: {},
      create: {
        value: kw.value,
        group: kw.group,
        enabled: true,
        maxResults: config.resultsPerKeyword,
      },
    });
  }
  console.log(`Seeded ${DEFAULT_KEYWORDS.length} default keywords.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
