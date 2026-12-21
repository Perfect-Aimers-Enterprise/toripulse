import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PERMISSIONS, SYSTEM_ROLES } from "../src/lib/permissions";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const CATEGORIES = ["Nigerian News","Politics","Entertainment","Business","Technology","Education","Sports","Lifestyle","International News","Opinion","Health and Living"];
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const SLOTS = [
  { code: "HOME_TOP_LEADERBOARD", name: "Homepage top leaderboard", width: 728, height: 90, mobileWidth: 320, mobileHeight: 100, pricePerDayKobo: 500000, priority: 10 },
  { code: "HOME_EDITORIAL_BANNER", name: "Homepage editorial banner", width: 970, height: 250, pricePerDayKobo: 450000, priority: 9 },
  { code: "HOME_SIDEBAR", name: "Homepage sidebar", width: 300, height: 250, pricePerDayKobo: 250000, priority: 8 },
  { code: "ARTICLE_TOP_BANNER", name: "Article page top banner", width: 728, height: 90, mobileWidth: 320, mobileHeight: 100, pricePerDayKobo: 300000, priority: 7 },
  { code: "ARTICLE_SIDEBAR", name: "Article sidebar", width: 300, height: 600, pricePerDayKobo: 280000, priority: 6 },
  { code: "ARTICLE_IN_CONTENT", name: "In-article banner", width: 468, height: 60, mobileWidth: 300, mobileHeight: 250, pricePerDayKobo: 200000, priority: 5 },
  { code: "ARTICLE_BETWEEN", name: "Between articles banner", width: 728, height: 90, mobileWidth: 320, mobileHeight: 100, pricePerDayKobo: 180000, priority: 5 },
  { code: "CATEGORY_BANNER", name: "Category page banner", width: 728, height: 90, pricePerDayKobo: 150000, priority: 4 },
  { code: "FOOTER_BANNER", name: "Footer banner", width: 728, height: 90, pricePerDayKobo: 100000, priority: 3 },
];

async function main() {
  for (const [key, description] of Object.entries(PERMISSIONS))
    await db.permission.upsert({ where: { key }, update: { description }, create: { key, description } });

  for (const [key, def] of Object.entries(SYSTEM_ROLES)) {
    const role = await db.role.upsert({ where: { key }, update: { name: def.name }, create: { key, name: def.name, isSystem: true } });
    // Only seed permissions for roles with none yet, so Owner edits are never overwritten on re-seed.
    if ((await db.rolePermission.count({ where: { roleId: role.id } })) === 0) {
      const perms = await db.permission.findMany({ where: { key: { in: def.permissions } } });
      await db.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    }
  }

  for (const [i, name] of CATEGORIES.entries())
    await db.category.upsert({ where: { slug: slugify(name) }, update: {}, create: { name, slug: slugify(name), sortOrder: i } });

  for (const s of SLOTS)
    await db.advertisementSlot.upsert({
      where: { code: s.code }, update: {},
      create: { ...s, allowedDurationsDays: [7, 14, 30, 90] },
    });

  console.log("Seed complete (roles, permissions, categories, ad slots). No demo articles or fake statistics are created.");
}
main().finally(() => db.$disconnect());
