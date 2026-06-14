import { compareSync, genSaltSync, hashSync } from "bcrypt-ts";

const SALT_ROUNDS = 10;

export function hashPassword(password: string): string {
  const salt = genSaltSync(SALT_ROUNDS);
  return hashSync(password, salt);
}

export function verifyPassword(password: string, passwordHash: string): boolean {
  return compareSync(password, passwordHash);
}
