
import { Router } from "express";
import { db } from "../config/db";
import { authenticate, requireAdmin } from "../middleware/auth";

const router = Router();

router.use(authenticate, requireAdmin);

router.get("/users", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const result = await db.query(
      `SELECT
        u.id,
        u.telegram_id,
        u.username,
        u.first_name,
        u.role,
        u.is_active,
        u.created_at,
        COALESCE(
          jsonb_object_agg(w.wallet_type, w.balance)
          FILTER (WHERE w.wallet_type IS NOT NULL),
          '{}'::jsonb
        ) AS balances
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    const count = await db.query(
      "SELECT COUNT(*) FROM users"
    );

    res.json({
      users: result.rows,
      total: Number(count.rows[0].count),
      page,
      limit
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to load users" });
  }
});

export default router;
