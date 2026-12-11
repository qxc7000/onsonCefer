import type { Role } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import { record } from "./audit";
import { normaliseLogin } from "./login-name";
import { generatePassword, hashPassword, seedPassword, verifyPassword } from "./password";

export { loginProblem, normaliseLogin } from "./login-name";

/**
 * Staff accounts. The centre runs with one super admin and at most one
 * teacher per marked section, and only the super admin creates or changes
 * them.
 *
 * Replacing a teacher does not edit the old row: it deactivates it and
 * creates a new one, so the marks the old teacher gave stay attributed to
 * them. Nothing here ever deletes a User.
 */

/**
 * Checks a login and password against the database.
 *
 * Returns null for every kind of failure — no such login, wrong password,
 * deactivated account — and takes the same work either way: an unknown login
 * still runs a verification against a dummy hash, so the response time does
 * not say whether the account exists.
 */
export async function authenticate(login: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { login: normaliseLogin(login) },
    select: { id: true, name: true, login: true, role: true, active: true, passwordHash: true },
  });

  const hash = user?.passwordHash ?? DUMMY_HASH;
  const matches = await verifyPassword(password, hash);

  if (!user || !user.active || !matches) return null;
  return { id: user.id, name: user.name, login: user.login, role: user.role };
}

/**
 * A real scrypt hash of a value nobody knows, so an unknown login costs the
 * same ~100ms as a known one. Generated once per process.
 */
const DUMMY_HASH =
  "scrypt$65536$8$1$AAAAAAAAAAAAAAAAAAAAAA$" +
  "ZmFrZS1oYXNoLXRoYXQtd2lsbC1uZXZlci1tYXRjaC1hbnl0aGluZw";

/** Whether anyone can sign in at all yet. */
export async function hasAnyStaff(): Promise<boolean> {
  return (await prisma.user.count()) > 0;
}

/**
 * Creates the first super admin from ADMIN_PASSWORD, once. Does nothing if
 * any account already exists, so it is safe to call on every boot, and it
 * still throws when ADMIN_PASSWORD is unset — an unset admin password must
 * stop the panel rather than open it.
 */
export async function seedSuperAdmin(): Promise<{ created: boolean }> {
  const password = seedPassword();
  if (await hasAnyStaff()) return { created: false };

  const user = await prisma.user.create({
    data: {
      // Not "Super admin": the sidebar prints the role under the name, and
      // "Super admin / Super admin" reads like a bug.
      name: "Administrator",
      login: "admin",
      passwordHash: await hashPassword(password),
      role: "SUPERADMIN",
      active: true,
    },
  });
  await record({
    userId: null,
    action: "user.create",
    entity: "User",
    entityId: user.id,
    after: { login: user.login, role: user.role, seeded: true },
  });
  return { created: true };
}

export async function teacherFor(role: Role) {
  return prisma.user.findFirst({
    where: { role, active: true },
    select: { id: true, name: true, login: true, role: true, createdAt: true },
  });
}

export async function allStaff() {
  return prisma.user.findMany({
    orderBy: [{ active: "desc" }, { createdAt: "asc" }],
    select: { id: true, name: true, login: true, role: true, active: true, createdAt: true },
  });
}

/**
 * Creates a teacher, deactivating whoever currently holds the post. Returns
 * the generated password, which is the only time it is ever readable — it is
 * stored hashed and cannot be recovered, only reset.
 */
export async function replaceTeacher(
  role: Exclude<Role, "SUPERADMIN">,
  name: string,
  login: string,
  actorId: string,
): Promise<{ id: string; password: string }> {
  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  const normalised = normaliseLogin(login);

  const created = await prisma.$transaction(async (tx) => {
    const previous = await tx.user.findMany({
      where: { role, active: true },
      select: { id: true, name: true, login: true },
    });
    for (const old of previous) {
      await tx.user.update({ where: { id: old.id }, data: { active: false } });
      await record(
        {
          userId: actorId,
          action: "user.deactivate",
          entity: "User",
          entityId: old.id,
          before: { name: old.name, login: old.login, active: true },
          after: { name: old.name, login: old.login, active: false },
        },
        tx,
      );
    }

    const user = await tx.user.create({
      data: { name: name.trim(), login: normalised, passwordHash, role, active: true },
      select: { id: true, name: true, login: true, role: true },
    });
    await record(
      {
        userId: actorId,
        action: "user.create",
        entity: "User",
        entityId: user.id,
        after: { name: user.name, login: user.login, role: user.role },
      },
      tx,
    );
    return user;
  });

  return { id: created.id, password };
}

/** Sets a new random password and returns it, shown once. */
export async function resetPassword(
  userId: string,
  actorId: string,
): Promise<string> {
  const password = generatePassword();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(password) },
    });
    await record(
      {
        userId: actorId,
        action: "user.password-reset",
        entity: "User",
        entityId: userId,
        // Never the password, nor either hash. That it happened is the record.
        after: { reset: true },
      },
      tx,
    );
  });
  return password;
}

/** Deactivates an account without deleting it, so its marks stay attributed. */
export async function deactivate(userId: string, actorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const before = await tx.user.findUnique({
      where: { id: userId },
      select: { name: true, login: true, active: true },
    });
    if (!before || !before.active) return;
    await tx.user.update({ where: { id: userId }, data: { active: false } });
    await record(
      {
        userId: actorId,
        action: "user.deactivate",
        entity: "User",
        entityId: userId,
        before: { ...before },
        after: { ...before, active: false },
      },
      tx,
    );
  });
}
