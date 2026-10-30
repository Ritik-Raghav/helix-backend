import argon2 from "argon2";

export const PASSWORD_MIN_LENGTH = 10;

const HASH_OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password) {
  return argon2.hash(password, HASH_OPTIONS);
}

export function verifyPassword(hash, password) {
  return argon2.verify(hash, password);
}

export function isStrongEnough(password) {
  return password.length >= PASSWORD_MIN_LENGTH && /[A-Za-z]/.test(password) && /\d/.test(password);
}
