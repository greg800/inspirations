import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { PrismaClient } from '@prisma/client'

// Une valeur de repli écrite dans le code permettrait à n'importe qui de forger un jeton.
// Sans JWT_SECRET (ou avec l'ancienne valeur publique) : secret aléatoire, sessions perdues au redémarrage.
const configured = process.env.JWT_SECRET
const isUsable = configured && configured !== 'change-this-secret'
if (!isUsable) console.warn('[sécurité] JWT_SECRET absent ou public : les sessions seront perdues à chaque redémarrage.')
const SECRET = isUsable ? configured : crypto.randomBytes(48).toString('hex')

const prisma = new PrismaClient()

const SESSION_DURATION = '90d'
const RENEW_AFTER_SECONDS = 24 * 60 * 60

// Empreinte du mot de passe : en changer invalide les sessions déjà ouvertes.
function passwordMark(user) {
  return crypto.createHash('sha256').update(user.password).digest('hex').slice(0, 16)
}

export function signToken(user, expiresIn = SESSION_DURATION) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin, isApproved: user.isApproved, pwd: passwordMark(user) },
    SECRET,
    { expiresIn }
  )
}

// Renvoie l'utilisateur à jour, ou null si la session n'est plus valable.
// Prolonge la session (en-tête X-Refresh-Token) quand le jeton a plus d'un jour.
async function authenticate(token, res) {
  let payload
  try { payload = jwt.verify(token, SECRET) } catch { return null }

  const user = await prisma.user.findUnique({ where: { id: payload.id } })
  if (!user) return null
  if (payload.pwd && payload.pwd !== passwordMark(user)) return null

  if (Date.now() / 1000 - payload.iat > RENEW_AFTER_SECONDS) {
    res.setHeader('X-Refresh-Token', signToken(user))
  }
  const { id, email, name, isAdmin, isApproved } = user
  return { id, email, name, isAdmin, isApproved }
}

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Non authentifié' })
  req.user = await authenticate(token, res)
  if (!req.user) return res.status(401).json({ error: 'Session expirée' })
  next()
}

export function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Accès refusé' })
    next()
  })
}

export function requireApproved(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.user.isApproved) return res.status(403).json({ error: 'Compte en attente de validation' })
    next()
  })
}

// Sans jeton : visiteur. Avec un jeton expiré : 401, et surtout pas une réponse vide
// de visiteur, qui laisserait croire à l'utilisateur que ses contenus ont disparu.
export async function optionalAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return next()
  return requireAuth(req, res, next)
}
