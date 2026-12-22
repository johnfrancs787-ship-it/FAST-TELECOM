
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface SessionUser {
  id: number;
  telegramId: string;
  role: string;
}

declare global {
  namespace Express {
    interface Locals {
      user?: SessionUser;
    }
  }
}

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
      algorithms: ["HS256"]
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      !Number.isSafeInteger(decoded.id) ||
      decoded.id <= 0 ||
      typeof decoded.telegramId !== "string" ||
      typeof decoded.role !== "string"
    ) {
      return res.status(401).json({ error: "Invalid session payload" });
    }

    res.locals.user = {
      id: decoded.id,
      telegramId: decoded.telegramId,
      role: decoded.role
    };

    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const user = res.locals.user;

  if (!user || !["admin", "superadmin"].includes(user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  return next();
}
