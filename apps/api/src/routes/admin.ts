
import { Router } from "express";
import { db } from "../config/db";
import { authenticate, requireAdmin } from "../middleware/auth";

const router = Router();

const walletTypes = ["main", "sms", "phone"] as const;
const licenseStatuses = ["active", "inactive", "expired", "revoked"] as const;
const ticketStatuses = ["open", "in_progress", "closed"] as const;

router.use(authenticate, requireAdmin);

// =====================================================
// HELPERS
// =====================================================

function parseId(value: string) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parseAmount(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{1,8}(?:\.\d{1,2})?$/.test(value)
  ) {
    return null;
  }

  return Number(value) > 0 ? value : null;
}

// =====================================================
// ADMIN OVERVIEW
// =====================================================

router.get("/overview", async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT
        (SELECT COUNT(*)::int FROM users WHERE role = 'client') AS total_clients,
        (SELECT COUNT(*)::int FROM users WHERE role = 'client' AND is_active = TRUE) AS active_clients,
        (SELECT COUNT(*)::int FROM licenses WHERE status = 'active') AS active_licenses,
        (SELECT COUNT(*)::int FROM support_tickets WHERE status = 'open') AS open_tickets,
        (SELECT COUNT(*)::int FROM transactions WHERE status = 'failed') AS failed_transactions,
        (SELECT COALESCE(SUM(balance), 0)
         FROM wallets w
         JOIN users u ON u.id = w.user_id
         WHERE u.role = 'client' AND w.wallet_type = 'main') AS main_wallet_total`
    );

    return res.json({ overview: result.rows[0] });
  } catch (error) {
    console.error("Admin overview error:", error);
    return res.status(500).json({
      error: "Unable to load admin overview"
    });
  }
});

// =====================================================
// ADMIN CLIENT LIST
// =====================================================

router.get("/users", async (req, res) => {
  try {
    const page = Math.max(
      1,
      Math.floor(Number(req.query.page) || 1)
    );

    const limit = Math.min(
      100,
      Math.max(1, Math.floor(Number(req.query.limit) || 25))
    );

    const offset = (page - 1) * limit;

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";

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
       WHERE u.role = 'client'
         AND (
           $1 = ''
           OR u.username ILIKE '%' || $1 || '%'
           OR u.first_name ILIKE '%' || $1 || '%'
           OR u.telegram_id::text LIKE '%' || $1 || '%'
         )
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $2 OFFSET $3`,
      [search, limit, offset]
    );

    const count = await db.query(
      `SELECT COUNT(*)::int AS total
       FROM users u
       WHERE u.role = 'client'
         AND (
           $1 = ''
           OR u.username ILIKE '%' || $1 || '%'
           OR u.first_name ILIKE '%' || $1 || '%'
           OR u.telegram_id::text LIKE '%' || $1 || '%'
         )`,
      [search]
    );

    return res.json({
      users: result.rows,
      total: count.rows[0].total,
      page,
      limit
    });
  } catch (error) {
    console.error("Admin client list error:", error);
    return res.status(500).json({
      error: "Unable to load clients"
    });
  }
});

// =====================================================
// ADMIN CLIENT DETAIL
// =====================================================

router.get("/users/:userId", async (req, res) => {
  const userId = parseId(req.params.userId);

  if (!userId) {
    return res.status(400).json({
      error: "Invalid client id"
    });
  }

  try {
    const result = await db.query(
      `SELECT
        u.id,
        u.telegram_id,
        u.username,
        u.first_name,
        u.last_name,
        u.role,
        u.language,
        u.is_active,
        u.created_at,
        COALESCE(
          jsonb_object_agg(w.wallet_type, w.balance)
          FILTER (WHERE w.wallet_type IS NOT NULL),
          '{}'::jsonb
        ) AS balances
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       WHERE u.id = $1 AND u.role = 'client'
       GROUP BY u.id`,
      [userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "Client not found"
      });
    }

    const [licenses, transactions, tickets] = await Promise.all([
      db.query(
        `SELECT id, license_type, status, starts_at, expires_at, created_at
         FROM licenses
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      ),
      db.query(
        `SELECT id, amount, currency, type, status, created_at
         FROM transactions
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId]
      ),
      db.query(
        `SELECT id, subject, message, status, created_at
         FROM support_tickets
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId]
      )
    ]);

    return res.json({
      client: result.rows[0],
      licenses: licenses.rows,
      transactions: transactions.rows,
      tickets: tickets.rows
    });
  } catch (error) {
    console.error("Admin client detail error:", error);
    return res.status(500).json({
      error: "Unable to load client details"
    });
  }
});

// =====================================================
// ADMIN WALLET ADJUSTMENT
// =====================================================

router.post(
  "/users/:userId/wallets/:walletType/adjustments",
  async (req, res) => {
    const userId = parseId(req.params.userId);
    const walletType = req.params.walletType;
    const amount = parseAmount(req.body?.amount);
    const operation = req.body?.operation;

    const reason =
      typeof req.body?.reason === "string"
        ? req.body.reason.trim()
        : "";

    if (!userId) {
      return res.status(400).json({
        error: "Invalid client id"
      });
    }

    if (!walletTypes.includes(walletType as (typeof walletTypes)[number])) {
      return res.status(400).json({
        error: "Invalid wallet type"
      });
    }

    if (!amount) {
      return res.status(400).json({
        error: "Amount must be greater than zero with at most two decimals"
      });
    }

    if (operation !== "credit" && operation !== "debit") {
      return res.status(400).json({
        error: "Operation must be credit or debit"
      });
    }

    if (reason.length < 5 || reason.length > 500) {
      return res.status(400).json({
        error: "Reason must be between 5 and 500 characters"
      });
    }

    let client;

    try {
      client = await db.connect();
    } catch (error) {
      console.error("Admin wallet adjustment connection error:", error);
      return res.status(500).json({
        error: "Unable to adjust client wallet"
      });
    }

    let transactionStarted = false;

    try {
      await client.query("BEGIN");
      transactionStarted = true;

      const userResult = await client.query(
        "SELECT id FROM users WHERE id = $1 AND role = 'client' FOR UPDATE",
        [userId]
      );

      if (!userResult.rows.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(404).json({
          error: "Client not found"
        });
      }

      const walletResult = await client.query(
        `SELECT id
         FROM wallets
         WHERE user_id = $1 AND wallet_type = $2
         FOR UPDATE`,
        [userId, walletType]
      );

      if (!walletResult.rows.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(404).json({
          error: "Client wallet not found"
        });
      }

      const signedAmount =
        operation === "credit" ? amount : `-${amount}`;

      const balanceResult =
        operation === "credit"
          ? await client.query(
              `UPDATE wallets
               SET balance = balance + $1::numeric
               WHERE id = $2
               RETURNING balance`,
              [amount, walletResult.rows[0].id]
            )
          : await client.query(
              `UPDATE wallets
               SET balance = balance - $1::numeric
               WHERE id = $2
                 AND balance >= $1::numeric
               RETURNING balance`,
              [amount, walletResult.rows[0].id]
            );

      if (!balanceResult.rows.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          error: "Debit exceeds the available wallet balance"
        });
      }

      await client.query(
        `INSERT INTO transactions (
          user_id,
          wallet_id,
          amount,
          currency,
          type,
          status
        )
        VALUES ($1, $2, $3::numeric, 'EUR', 'adjustment', 'confirmed')`,
        [userId, walletResult.rows[0].id, signedAmount]
      );

      await client.query(
        `INSERT INTO audit_logs (
          admin_user_id,
          action,
          target_user_id,
          details
        )
        VALUES ($1, $2, $3, $4::jsonb)`,
        [
          res.locals.user.id,
          `wallet_${operation}`,
          userId,
          JSON.stringify({
            walletType,
            amount,
            reason
          })
        ]
      );

      await client.query("COMMIT");
      transactionStarted = false;

      return res.json({
        walletType,
        balance: balanceResult.rows[0].balance
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
      }

      console.error("Admin wallet adjustment error:", error);

      return res.status(500).json({
        error: "Unable to adjust client wallet"
      });
    } finally {
      client.release();
    }
  }
);

// =====================================================
// ADMIN CREATE LICENSE
// =====================================================

router.post("/users/:userId/licenses", async (req, res) => {
  const userId = parseId(req.params.userId);

  const licenseType =
    typeof req.body?.licenseType === "string"
      ? req.body.licenseType.trim()
      : "";

  const rawExpiresAt = req.body?.expiresAt;

  if (!userId) {
    return res.status(400).json({
      error: "Invalid client id"
    });
  }

  if (!/^[a-zA-Z0-9_-]{2,30}$/.test(licenseType)) {
    return res.status(400).json({
      error: "License type must be 2–30 letters, numbers, underscores or hyphens"
    });
  }

  let expiresAt: string | null = null;

  if (
    rawExpiresAt !== undefined &&
    rawExpiresAt !== null &&
    rawExpiresAt !== ""
  ) {
    if (
      typeof rawExpiresAt !== "string" ||
      !Number.isFinite(Date.parse(rawExpiresAt))
    ) {
      return res.status(400).json({
        error: "Invalid license expiry date"
      });
    }

    expiresAt = new Date(rawExpiresAt).toISOString();

    if (Date.parse(expiresAt) <= Date.now()) {
      return res.status(400).json({
        error: "License expiry must be in the future"
      });
    }
  }

  let client;

  try {
    client = await db.connect();
  } catch (error) {
    console.error("Admin license creation connection error:", error);
    return res.status(500).json({
      error: "Unable to create license"
    });
  }

  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const userResult = await client.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'client' FOR UPDATE",
      [userId]
    );

    if (!userResult.rows.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        error: "Client not found"
      });
    }

    const duplicate = await client.query(
      `SELECT id
       FROM licenses
       WHERE user_id = $1
         AND license_type = $2
         AND status = 'active'
         AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [userId, licenseType]
    );

    if (duplicate.rows.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        error: "Client already has an active license of this type"
      });
    }

    const result = await client.query(
      `INSERT INTO licenses (
        user_id,
        license_type,
        status,
        starts_at,
        expires_at
      )
      VALUES ($1, $2, 'active', NOW(), $3)
      RETURNING id, license_type, status, starts_at, expires_at, created_at`,
      [userId, licenseType, expiresAt]
    );

    await client.query(
      `INSERT INTO audit_logs (
        admin_user_id,
        action,
        target_user_id,
        details
      )
      VALUES ($1, 'license_created', $2, $3::jsonb)`,
      [
        res.locals.user.id,
        userId,
        JSON.stringify({
          licenseType,
          expiresAt
        })
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      license: result.rows[0]
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Admin license creation error:", error);

    return res.status(500).json({
      error: "Unable to create license"
    });
  } finally {
    client.release();
  }
});

// =====================================================
// ADMIN UPDATE LICENSE
// =====================================================

router.patch(
  "/users/:userId/licenses/:licenseId",
  async (req, res) => {
    const userId = parseId(req.params.userId);
    const licenseId = parseId(req.params.licenseId);
    const status = req.body?.status;

    if (!userId || !licenseId) {
      return res.status(400).json({
        error: "Invalid client or license id"
      });
    }

    if (!licenseStatuses.includes(status)) {
      return res.status(400).json({
        error: "Invalid license status"
      });
    }

    let client;

    try {
      client = await db.connect();
    } catch (error) {
      console.error("Admin license update connection error:", error);
      return res.status(500).json({
        error: "Unable to update license"
      });
    }

    let transactionStarted = false;

    try {
      await client.query("BEGIN");
      transactionStarted = true;

      const result = await client.query(
        `UPDATE licenses
         SET status = $1
         WHERE id = $2
           AND user_id = $3
           AND EXISTS (
             SELECT 1
             FROM users
             WHERE id = $3 AND role = 'client'
           )
         RETURNING id, license_type, status, starts_at, expires_at`,
        [status, licenseId, userId]
      );

      if (!result.rows.length) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(404).json({
          error: "License not found"
        });
      }

      await client.query(
        `INSERT INTO audit_logs (
          admin_user_id,
          action,
          target_user_id,
          details
        )
        VALUES ($1, 'license_status_changed', $2, $3::jsonb)`,
        [
          res.locals.user.id,
          userId,
          JSON.stringify({
            licenseId,
            status
          })
        ]
      );

      await client.query("COMMIT");
      transactionStarted = false;

      return res.json({
        license: result.rows[0]
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
      }

      console.error("Admin license update error:", error);

      return res.status(500).json({
        error: "Unable to update license"
      });
    } finally {
      client.release();
    }
  }
);

// =====================================================
// ADMIN SUPPORT TICKETS
// =====================================================

router.get("/tickets", async (req, res) => {
  try {
    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : "";

    if (
      status &&
      !ticketStatuses.includes(status as (typeof ticketStatuses)[number])
    ) {
      return res.status(400).json({
        error: "Invalid ticket status filter"
      });
    }

    const result = await db.query(
      `SELECT
        t.id,
        t.user_id,
        t.subject,
        t.message,
        t.status,
        t.created_at,
        u.username,
        u.first_name,
        u.telegram_id
       FROM support_tickets t
       JOIN users u ON u.id = t.user_id
       WHERE ($1 = '' OR t.status = $1)
       ORDER BY t.created_at DESC
       LIMIT 100`,
      [status]
    );

    return res.json({
      tickets: result.rows
    });
  } catch (error) {
    console.error("Admin support ticket list error:", error);

    return res.status(500).json({
      error: "Unable to load support tickets"
    });
  }
});

// =====================================================
// ADMIN UPDATE SUPPORT TICKET
// =====================================================

router.patch("/tickets/:ticketId", async (req, res) => {
  const ticketId = parseId(req.params.ticketId);
  const status = req.body?.status;

  if (!ticketId) {
    return res.status(400).json({
      error: "Invalid ticket id"
    });
  }

  if (!ticketStatuses.includes(status)) {
    return res.status(400).json({
      error: "Invalid ticket status"
    });
  }

  let client;

  try {
    client = await db.connect();
  } catch (error) {
    console.error("Admin ticket status connection error:", error);

    return res.status(500).json({
      error: "Unable to update support ticket"
    });
  }

  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await client.query(
      `UPDATE support_tickets
       SET status = $1
       WHERE id = $2
       RETURNING id, user_id, subject, message, status, created_at`,
      [status, ticketId]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        error: "Ticket not found"
      });
    }

    await client.query(
      `INSERT INTO audit_logs (
        admin_user_id,
        action,
        target_user_id,
        details
      )
      VALUES ($1, 'support_ticket_status_changed', $2, $3::jsonb)`,
      [
        res.locals.user.id,
        result.rows[0].user_id,
        JSON.stringify({
          ticketId,
          status
        })
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      ticket: result.rows[0]
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Admin ticket status error:", error);

    return res.status(500).json({
      error: "Unable to update support ticket"
    });
  } finally {
    client.release();
  }
});

// =====================================================
// ADMIN SIP ACCOUNTS
// =====================================================

router.get("/sip", async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT
        s.id,
        s.user_id,
        u.username,
        u.first_name,
        u.last_name,
        u.telegram_id,
        s.provider_name,
        s.host,
        s.port,
        s.protocol,
        s.username AS sip_username,
        s.status,
        s.created_at,
        s.updated_at
       FROM sip_accounts s
       INNER JOIN users u ON u.id = s.user_id
       WHERE u.role = 'client'
       ORDER BY s.created_at DESC
       LIMIT 500`
    );

    return res.json({
      accounts: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error("Admin SIP listing error:", error);

    return res.status(500).json({
      error: "Unable to load SIP accounts"
    });
  }
});

// =====================================================
// EXPORT ROUTER
// =====================================================


// =====================================================
// ADMIN CAMPAIGNS
// =====================================================

router.get("/campaigns", async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT
        c.id,
        c.user_id,
        c.name,
        c.description,
        c.campaign_type,
        c.status,
        c.total_contacts,
        c.total_calls,
        c.answered_calls,
        c.failed_calls,
        c.pressed_one_calls,
        c.max_concurrent_calls,
        c.scheduled_at,
        c.started_at,
        c.completed_at,
        c.created_at,
        c.updated_at,
        u.username AS client_username,
        u.first_name AS client_first_name,
        u.last_name AS client_last_name,
        u.telegram_id AS client_telegram_id,
        s.provider_name AS sip_provider
       FROM campaigns c
       INNER JOIN users u ON u.id = c.user_id
       LEFT JOIN sip_accounts s ON s.id = c.sip_account_id
       WHERE u.role = 'client'
       ORDER BY c.created_at DESC
       LIMIT 500`
    );

    return res.json({
      campaigns: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error("Admin campaign listing error:", error);

    return res.status(500).json({
      error: "Unable to load campaigns"
    });
  }
});

export default router;