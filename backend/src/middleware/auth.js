import jwt from 'jsonwebtoken'
import crypto from 'crypto'

// Une valeur de repli écrite dans le code permettrait à n'importe qui de forger un jeton.
// Sans JWT_SECRET (ou avec l'ancienne valeur publique) : secret aléatoire, sessions perdues au redémarrage.
const configured = process.env.JWT_SECRET
const isUsable = configured && configured !== 'change-this-secret'
if (!isUsable) console.warn('[sécurité] JWT_SECRET absent ou public : les sessions seront perdues à chaque redémarrage.')
const SECRET = isUsable ? configured : crypto.randomBytes(48).toString('hex')

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Non authentifié' })
  try {
    req.user = jwt.verify(token, SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Token invalide' })
  }
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Accès refusé' })
    next()
  })
}

export function requireApproved(req, res, next) {
  requireAuth(req, res, () => {
    if (!req.user.isApproved) return res.status(403).json({ error: 'Compte en attente de validation' })
    next()
  })
}

export function optionalAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (token) {
    try { req.user = jwt.verify(token, SECRET) } catch {}
  }
  next()
}

export { SECRET }
