
import { Router } from "express";
import jwt from "jsonwebtoken";
import { db } from "../config/db";
import { verifyTelegramInitData } from "../services/telegramAuth";

const router = Router();

router.post("/telegram", async (req, res) => {
  try {
    const initData = req.body?.initData;

    if (typeof initData !== "string" || !initData.trim()) {
      return res.status(400).json({
        error: "Telegram initData is required"
      });
    }

    const verified = verifyTelegramInitData(initData);

    if (!verified || !verified.user) {
      return res.status(401).json({
        error: "Invalid Telegram authentication"
      });
    }

    let telegramUser: {
      id: number;
      username?: string;
      first_name?: string;
      last_name?: string;
    };

    try {
      telegramUser = JSON.parse(verified.user);
    } catch {
      return res.status(401).json({
        error: "Invalid Telegram user data"
      });
    }

    if (
      !Number.isSafeInteger(telegramUser.id) ||
      telegramUser.id <= 0
    ) {
      return res.status(401).json({
        error: "Invalid Telegram user ID"
      });
    }

    const telegramId = String(telegramUser.id);

    const adminIds = (process.env.TELEGRAM_ADMIN_IDS || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    const isSuperAdmin = adminIds.includes(String(telegramUser.id));

    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
      throw new Error("JWT_SECRET is missing or too short");
    }

    const client = await db.connect();

    let user;

    try {
      await client.query("BEGIN");

      const result = await client.query(
        `INSERT INTO users (
           telegram_id,
           username,
           first_name,
           last_name,
           role
         )
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (telegram_id)
         DO UPDATE SET
            username = EXCLUDED.username,
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            role = EXCLUDED.role
           
             WHEN users.role = 'superadmin' THEN 'superadmin'
             WHEN users.role = 'admin' THEN 'admin'
             WHEN EXCLUDED.role = 'admin' THEN 'admin'
             ELSE 'client'
           END
         RETURNING
           id,
           telegram_id,
           username,
           first_name,
           role`,
        [
          telegramId,
          telegramUser.username || null,
          telegramUser.first_name || null,
          telegramUser.last_name || null,
          isSuperAdmin ? "superadmin" : "client"
        ]
      );

      user = result.rows[0];

      if (!user) {
        throw new Error("Unable to create or retrieve user");
      }

      if (user.role === "client") {
        await client.query(
          `INSERT INTO wallets (user_id, wallet_type)
           VALUES
             ($1, 'main'),
             ($1, 'sms'),
             ($1, 'phone')
           ON CONFLICT (user_id, wallet_type) DO NOTHING`,
          [user.id]
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Telegram auth rollback error:", rollbackError);
      }

      throw error;
    } finally {
      client.release();
    }

    const token = jwt.sign(
      {
        id: Number(user.id),
        telegramId: String(user.telegram_id),
        role: user.role
      },
      secret,
      {
        algorithm: "HS256",
        expiresIn: "12h",
        issuer: "fst-call-api"
      }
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

    return res.status(500).json({
      error: "Authentication failed"
    });
  }
});

export default router;
