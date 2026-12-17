import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const tokenSecret = process.env.AUTH_SECRET || randomBytes(32).toString('hex')

export function createToken(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: String(user.user_id),
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  })).toString('base64url')
  const signature = createHmac('sha256', tokenSecret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function requireAuth(req, res, next) {
  const [scheme, token, extra] = (req.get('authorization') || '').split(' ')
  if (scheme !== 'Bearer' || !token || extra) {
    return res.status(401).json({ error: 'Sign in to perform this action.' })
  }

  const [payload, signature, extraPart] = token.split('.')
  if (!payload || !signature || extraPart) {
    return res.status(401).json({ error: 'Your session is invalid. Please sign in again.' })
  }

  const expectedSignature = createHmac('sha256', tokenSecret).update(payload).digest()
  let suppliedSignature
  let claims
  try {
    suppliedSignature = Buffer.from(signature, 'base64url')
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return res.status(401).json({ error: 'Your session is invalid. Please sign in again.' })
  }

  if (suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(suppliedSignature, expectedSignature) ||
      !/^\d+$/.test(String(claims.sub)) || !Number.isSafeInteger(Number(claims.sub)) ||
      Number(claims.sub) < 1 || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) {
    return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' })
  }

  req.auth = { userId: Number(claims.sub), role: claims.role }
  return next()
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) return res.status(401).json({ error: 'Sign in to access this resource.' })
    if (!roles.includes(req.auth.role)) return res.status(403).json({ error: 'Your account does not have access to this resource.' })
    return next()
  }
}
