import type { NextFunction, Request, Response } from 'express'

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  next()
}

interface RateBucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, RateBucket>()

export function rateLimit(options: { windowMs: number; max: number; keyPrefix: string; message?: string }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k)
      }
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const key = `${options.keyPrefix}:${ip}`
    const current = buckets.get(key)
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs })
      next()
      return
    }
    if (current.count >= options.max) {
      const retrySec = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retrySec))
      res.status(429).json({
        error: options.message ?? `Muitas tentativas. Aguarde ${retrySec}s e tente novamente.`,
      })
      return
    }
    current.count += 1
    next()
  }
}
