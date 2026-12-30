import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

const prisma = new PrismaClient()

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: 'greg@starvolt.fr' } })
  if (existing) {
    console.log('Admin déjà créé.')
    return
  }
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url')
  const hash = await bcrypt.hash(password, 10)
  await prisma.user.create({
    data: {
      email: 'greg@starvolt.fr',
      password: hash,
      name: 'Greg',
      isApproved: true,
      isAdmin: true,
    },
  })
  console.log(`Admin créé : greg@starvolt.fr / ${process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD)' : password}`)
  console.log('⚠️  Change ce mot de passe après la première connexion.')
}

main().finally(() => prisma.$disconnect())
