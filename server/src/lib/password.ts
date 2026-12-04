import bcrypt from "bcryptjs"

const BCRYPT_COST = 12

export const PASSWORD_RULE = "at least 10 characters, including a letter and a digit"

export function passwordProblem(password: string): string | null {
  if (password.length < 10) return `Password must be ${PASSWORD_RULE}`
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return `Password must be ${PASSWORD_RULE}`
  if (password.length > 128) return "Password must be at most 128 characters"
  return null
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST)
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

// Compared against when the user does not exist, so response time does not reveal valid IDs
export const DUMMY_HASH = bcrypt.hashSync("svams-timing-equaliser", BCRYPT_COST)
