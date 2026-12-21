import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword, passwordProblem } from "../src/lib/auth/password";

/** One-time secure bootstrap. Refuses to run if an Owner already exists. No public endpoint exists for this. */
async function main() {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const { OWNER_EMAIL: email, OWNER_FULL_NAME: fullName, OWNER_PASSWORD: password } = process.env;
  if (!email || !fullName || !password) throw new Error("Set OWNER_EMAIL, OWNER_FULL_NAME and OWNER_PASSWORD.");
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  if (await db.user.findFirst({ where: { isOwner: true } })) throw new Error("An Owner already exists. Aborting.");
  const role = await db.role.findUnique({ where: { key: "OWNER" } });
  if (!role) throw new Error("Run `npm run db:seed` first.");
  await db.user.create({
    data: {
      email: email.toLowerCase(), fullName, passwordHash: await hashPassword(password),
      isOwner: true, status: "ACTIVE", emailVerifiedAt: new Date(), roleId: role.id,
      staffProfile: { create: { jobTitle: "Owner", displayName: fullName } },
    },
  });
  console.log(`Owner account created for ${email}. Remove OWNER_PASSWORD from your environment now.`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
