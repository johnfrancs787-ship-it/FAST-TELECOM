
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface SessionUser {
  id: number;
  telegramId: string;
  role: string;
}

type TokenPayload = jwt.JwtPayload & {
  id: number;
  telegramId: string;
  role: string;
};

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;
    const secret = process.env.JWT_SECRET;

    if (!secret || !authorization) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const match = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
      return res.status(401).json({ error: "Invalid authorization header" });
    }

    const decoded = jwt.verify(match[1], secret, {
      algorithms: ["HS256"],
      issuer: "fst-call-api"
    });

    if (typeof decoded !== "object" || decoded === null) {
      return res.status(401).json({ error: "Invalid session" });
    }

    const payload = decoded as TokenPayload;

    if (
      !Number.isSafeInteger(payload.id) ||
      payload.id <= 0 ||
      typeof payload.telegramId !== "string" ||
      typeof payload.role !== "string"
    ) {
      return res.status(401).json({ error: "Invalid session payload" });
    }

    res.locals.user = {
      id: payload.id,
      telegramId: payload.telegramId,
      role: payload.role
    };

    return next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired session"
    });
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const user = res.locals.user as SessionUser | undefined;

  const adminIds = (process.env.TELEGRAM_ADMIN_IDS || "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean);

  if (
    !user ||
    user.role !== "superadmin" ||
    !adminIds.includes(user.telegramId)
  ) {
    return res.status(403).json({ error: "Forbidden" });
  }

  return next();
}
