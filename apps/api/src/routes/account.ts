
import { Router } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.get("/me", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;

    const result = await db.query(
      `SELECT
        u.id,
        u.telegram_id,
        u.username,
        u.first_name,
        u.role,
        u.language,
        w.wallet_type,
        w.balance
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       WHERE u.id = $1`,
      [user.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: "Account not found" });
    }

    const first = result.rows[0];

    const balances = {
      main: "0",
      sms: "0",
      phone: "0"
    };

    for (const row of result.rows) {
      if (row.wallet_type) {
        balances[row.wallet_type as keyof typeof balances] =
          row.balance;
      }
    }

    const licenses = await db.query(
      `SELECT license_type, status, expires_at
       FROM licenses
       WHERE user_id = $1`,
      [user.id]
    );

    return res.json({
      profile: {
        id: first.id,
        telegramId: first.telegram_id,
        username: first.username,
        firstName: first.first_name,
        role: first.role,
        language: first.language
      },
      balances,
      licenses: licenses.rows
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Account error" });
  }
});

export default router;
