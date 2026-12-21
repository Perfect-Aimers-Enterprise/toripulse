import bcrypt from "bcryptjs";

const COST = 12;
export const hashPassword = (plain: string) => bcrypt.hash(plain, COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

/** 10+ chars, upper, lower, digit. */
export function passwordProblem(p: string): string | null {
  if (p.length < 10) return "Password must be at least 10 characters.";
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p))
    return "Password needs upper-case, lower-case and a number.";
  return null;
}
