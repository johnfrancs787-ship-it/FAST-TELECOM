
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface SessionUser {
  id: number;
  telegramId: string;
  role: string;
}

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    const secret = process.env.JWT_SECRET;

    if (!token || !secret) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const user = jwt.verify(token, secret) as SessionUser;

    res.locals.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid session" });
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const user = res.locals.user as SessionUser;

  if (!user || !["admin", "superadmin"].includes(user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  next();
}
