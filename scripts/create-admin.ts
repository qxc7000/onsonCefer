import "dotenv/config";
import { hashPassword, seedPassword } from "../src/lib/admin/password";
import { prisma } from "../src/lib/db/client";

/**
 * Creates the first super admin, from ADMIN_PASSWORD.
 *
 * Nothing else makes one: migrations create empty tables and the seed
 * script only loads papers, so a fresh database has no way in at all. The
 * panel refuses every login until this has run once.
 *
 *   npm run admin:create
 *
 * Safe to re-run. If a super admin already exists it changes nothing and
 * says so — it will not reset anyone's password by accident. To change a
 * password, use Reset password in the Teachers screen, or delete the row
 * and run this again.
 */

const LOGIN = process.env.ADMIN_LOGIN ?? "admin";
const NAME = process.env.ADMIN_NAME ?? "Administrator";

async function main(): Promise<void> {
  const existing = await prisma.user.findFirst({
    where: { role: "SUPERADMIN" },
    select: { login: true, active: true },
  });

  if (existing) {
    console.log(
      `A super admin already exists: ${existing.login}` +
        (existing.active ? "" : " (deactivated)"),
    );
    console.log("Nothing changed.");
    return;
  }

  const taken = await prisma.user.findUnique({ where: { login: LOGIN } });
  if (taken) {
    console.error(
      `The login "${LOGIN}" is taken by a ${taken.role}. ` +
        `Set ADMIN_LOGIN to something else and run again.`,
    );
    process.exitCode = 1;
    return;
  }

  // Throws when ADMIN_PASSWORD is unset. That is the point: an unset
  // password must stop the panel, never open it.
  const passwordHash = await hashPassword(seedPassword());

  await prisma.user.create({
    data: { name: NAME, login: LOGIN, passwordHash, role: "SUPERADMIN" },
  });

  console.log(`Super admin created: ${LOGIN}`);
  console.log("Password: the ADMIN_PASSWORD already in your .env.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
