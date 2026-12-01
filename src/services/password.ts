import bcrypt from 'bcryptjs'
import * as Crypto from 'expo-crypto'

let prepared = false

function prepare() {
  if (prepared) return
  bcrypt.setRandomFallback((length: number) => Array.from(Crypto.getRandomBytes(length)))
  prepared = true
}

export function isPasswordHash(value: string) {
  return /^\$2[aby]\$/.test(value)
}

export async function hashPassword(password: string) {
  prepare()
  if (isPasswordHash(password)) return password
  return bcrypt.hash(password, 10)
}

export async function passwordsMatch(stored: string | undefined, plain: string) {
  if (!stored) return false
  prepare()
  if (isPasswordHash(stored)) return bcrypt.compare(plain, stored)
  return stored === plain
}
