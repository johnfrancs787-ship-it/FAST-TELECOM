
import { Router } from "express";
import jwt from "jsonwebtoken";
import { db } from "../config/db";
import { verifyTelegramInitData } from "../services/telegramAuth";

const router = Router();

router.post("/telegram", async (req, res) => {
  try {
    const { initData } = req.body;

    const verified = verifyTelegramInitData(initData);

    if (!verified || !verified.user) {
      return res.status(401).json({
        error: "Invalid Telegram authentication"
      });
    }

    const telegramUser = JSON.parse(verified.user);

    const adminIds = (process.env.TELEGRAM_ADMIN_IDS || "")
      .split(",")
      .map(id => id.trim())
      .filter(Boolean);

    const isAdmin = adminIds.includes(String(telegramUser.id));

    const result = await db.query(
      `INSERT INTO users
       (telegram_id, username, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (telegram_id)
       DO UPDATE SET
         username = EXCLUDED.username,
         first_name = EXCLUDED.first_name,
         last_name = EXCLUDED.last_name,
         role = CASE
           WHEN users.role = 'superadmin' THEN 'superadmin'
           WHEN EXCLUDED.role = 'admin' THEN 'admin'
           WHEN users.role = 'admin' THEN 'client'
           ELSE users.role
         END
       RETURNING id, telegram_id, username, first_name, role`,
      [
        String(telegramUser.id),
        telegramUser.username || null,
        telegramUser.first_name || null,
        telegramUser.last_name || null,
        isAdmin ? "admin" : "client"
      ]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(500).json({ error: "Account error" });
    }

    if (user.role === "client") {
      await db.query(
        `INSERT INTO wallets (user_id, wallet_type)
         VALUES ($1, 'main'), ($1, 'sms'), ($1, 'phone')
         ON CONFLICT (user_id, wallet_type) DO NOTHING`,
        [user.id]
      );
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET missing");

    const token = jwt.sign(
      {
        id: user.id,
        telegramId: String(user.telegram_id),
        role: user.role
      },
      secret,
      { expiresIn: "12h" }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        firstName: user.first_name,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Telegram auth error:", error);
    return res.status(500).json({ error: "Authentication failed" });
  }
});

export default router;
