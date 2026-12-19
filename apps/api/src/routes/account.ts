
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

router.get("/transactions", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;
    const result = await db.query(
      `SELECT amount, currency, type, status, created_at
       FROM transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [user.id]
    );

    return res.json({ transactions: result.rows });
  } catch (error) {
    console.error("Transaction history error:", error);
    return res.status(500).json({ error: "Unable to load transaction history" });
  }
});

router.get("/tickets", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;
    const result = await db.query(
      `SELECT id, subject, message, status, created_at
       FROM support_tickets
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [user.id]
    );

    return res.json({ tickets: result.rows });
  } catch (error) {
    console.error("Support ticket history error:", error);
    return res.status(500).json({ error: "Unable to load support tickets" });
  }
});

router.post("/tickets", authenticate, async (req, res) => {
  const subject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (subject.length < 3 || subject.length > 150) {
    return res.status(400).json({ error: "Subject must be between 3 and 150 characters" });
  }

  if (message.length < 10 || message.length > 5000) {
    return res.status(400).json({ error: "Message must be between 10 and 5000 characters" });
  }

  try {
    const user = res.locals.user;
    const result = await db.query(
      `INSERT INTO support_tickets (user_id, subject, message)
       VALUES ($1, $2, $3)
       RETURNING id, subject, message, status, created_at`,
      [user.id, subject, message]
    );

    return res.status(201).json({ ticket: result.rows[0] });
  } catch (error) {
    console.error("Support ticket creation error:", error);
    return res.status(500).json({ error: "Unable to create support ticket" });
  }
});

export default router;
