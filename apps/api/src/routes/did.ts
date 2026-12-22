
import { Router, Response } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

function getUserId(res: Response): number {
  return Number(res.locals.user?.id);
}

function parsePositiveId(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parsePagination(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

// GET /api/did
// Catalogue des numéros disponibles.
router.get("/", async (req, res) => {
  try {
    const country = typeof req.query.country === "string"
      ? req.query.country.trim().toUpperCase()
      : null;

    const numberType = typeof req.query.type === "string"
      ? req.query.type.trim()
      : null;

    const limit = parsePagination(req.query.limit, 50, 100);
    const offset = Math.max(0, Number(req.query.offset) || 0);

    if (country && !/^[A-Z]{2}$/.test(country)) {
      return res.status(400).json({ error: "Invalid country code" });
    }

    const allowedTypes = ["local", "mobile", "toll_free", "national"];

    if (numberType && !allowedTypes.includes(numberType)) {
      return res.status(400).json({ error: "Invalid DID number type" });
    }

    const result = await db.query(
      `SELECT
         id,
         phone_number,
         country_code,
         country_name,
         number_type,
         capabilities,
         monthly_price,
         setup_price,
         currency
       FROM did_numbers
       WHERE status = 'available'
         AND ($1::char(2) IS NULL OR country_code = $1)
         AND ($2::varchar IS NULL OR number_type = $2)
       ORDER BY country_code, monthly_price, id
       LIMIT $3 OFFSET $4`,
      [country, numberType, limit, offset]
    );

    const count = await db.query(
      `SELECT COUNT(*)::int AS total
       FROM did_numbers
       WHERE status = 'available'
         AND ($1::char(2) IS NULL OR country_code = $1)
         AND ($2::varchar IS NULL OR number_type = $2)`,
      [country, numberType]
    );

    return res.json({
      numbers: result.rows,
      pagination: {
        total: count.rows[0].total,
        limit,
        offset
      }
    });
  } catch (error) {
    console.error("DID catalogue error:", error);
    return res.status(500).json({
      error: "Unable to load DID numbers"
    });
  }
});

// GET /api/did/orders
// Commandes appartenant au client connecté.
router.get("/orders", async (_req, res) => {
  try {
    const userId = getUserId(res);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({ error: "Invalid user" });
    }

    const result = await db.query(
      `SELECT
         o.id,
         o.did_number_id,
         o.status,
         o.monthly_price,
         o.setup_price,
         o.currency,
         o.provider_order_id,
         o.rejection_reason,
         o.ordered_at,
         o.activated_at,
         o.cancelled_at,
         o.created_at,
         o.updated_at,
         n.phone_number,
         n.country_code,
         n.country_name,
         n.number_type
       FROM did_orders o
       JOIN did_numbers n ON n.id = o.did_number_id
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC
       LIMIT 200`,
      [userId]
    );

    return res.json({ orders: result.rows });
  } catch (error) {
    console.error("DID orders error:", error);
    return res.status(500).json({
      error: "Unable to load DID orders"
    });
  }
});

// GET /api/did/assignments
// Numéros actuellement attribués au client.
router.get("/assignments", async (_req, res) => {
  try {
    const userId = getUserId(res);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({ error: "Invalid user" });
    }

    const result = await db.query(
      `SELECT
         a.id,
         a.did_number_id,
         a.did_order_id,
         a.status,
         a.assigned_at,
         a.expires_at,
         a.released_at,
         n.phone_number,
         n.country_code,
         n.country_name,
         n.number_type,
         n.capabilities,
         n.monthly_price,
         n.currency
       FROM did_assignments a
       JOIN did_numbers n ON n.id = a.did_number_id
       WHERE a.user_id = $1
       ORDER BY a.assigned_at DESC
       LIMIT 200`,
      [userId]
    );

    return res.json({ assignments: result.rows });
  } catch (error) {
    console.error("DID assignments error:", error);
    return res.status(500).json({
      error: "Unable to load DID assignments"
    });
  }
});

// POST /api/did/orders
// Réservation d'un numéro disponible.
router.post("/orders", async (req, res) => {
  const userId = getUserId(res);
  const didNumberId = parsePositiveId(req.body?.didNumberId);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: "Invalid user" });
  }

  if (!didNumberId) {
    return res.status(400).json({
      error: "A valid didNumberId is required"
    });
  }

  let client;

  try {
    client = await db.connect();
    await client.query("BEGIN");

    const numberResult = await client.query(
      `SELECT
         id,
         phone_number,
         monthly_price,
         setup_price,
         currency,
         status
       FROM did_numbers
       WHERE id = $1
       FOR UPDATE`,
      [didNumberId]
    );

    const number = numberResult.rows[0];

    if (!number) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        error: "DID number not found"
      });
    }

    if (number.status !== "available") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "DID number is no longer available"
      });
    }

    const orderResult = await client.query(
      `INSERT INTO did_orders (
         user_id,
         did_number_id,
         status,
         monthly_price,
         setup_price,
         currency,
         ordered_at
       )
       VALUES ($1, $2, 'pending', $3, $4, $5, NOW())
       RETURNING
         id,
         did_number_id,
         status,
         monthly_price,
         setup_price,
         currency,
         ordered_at,
         created_at`,
      [
        userId,
        didNumberId,
        number.monthly_price,
        number.setup_price,
        number.currency
      ]
    );

    await client.query(
      `UPDATE did_numbers
       SET status = 'reserved',
           updated_at = NOW()
       WHERE id = $1`,
      [didNumberId]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "DID order created and number reserved",
      order: {
        ...orderResult.rows[0],
        phone_number: number.phone_number
      }
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("DID order rollback error:", rollbackError);
      }
    }

    console.error("DID order creation error:", error);
    return res.status(500).json({
      error: "Unable to create DID order"
    });
  } finally {
    client?.release();
  }
});

// POST /api/did/orders/:orderId/cancel
// Annulation d'une commande encore en attente.
router.post("/orders/:orderId/cancel", async (req, res) => {
  const userId = getUserId(res);
  const orderId = parsePositiveId(req.params.orderId);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: "Invalid user" });
  }

  if (!orderId) {
    return res.status(400).json({ error: "Invalid order ID" });
  }

  let client;

  try {
    client = await db.connect();
    await client.query("BEGIN");

    const orderResult = await client.query(
      `SELECT id, did_number_id, status
       FROM did_orders
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [orderId, userId]
    );

    const order = orderResult.rows[0];

    if (!order) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "DID order not found" });
    }

    if (order.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "Only pending DID orders can be cancelled"
      });
    }

    const assignmentResult = await client.query(
      `SELECT id
       FROM did_assignments
       WHERE did_order_id = $1
         AND status = 'active'
       LIMIT 1`,
      [orderId]
    );

    if (assignmentResult.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "An active DID assignment cannot be cancelled here"
      });
    }

    await client.query(
      `UPDATE did_orders
       SET status = 'cancelled',
           cancelled_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2`,
      [orderId, userId]
    );

    await client.query(
      `UPDATE did_numbers
       SET status = 'available',
           updated_at = NOW()
       WHERE id = $1 AND status = 'reserved'`,
      [order.did_number_id]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Pending DID order cancelled"
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("DID cancellation rollback error:", rollbackError);
      }
    }

    console.error("DID cancellation error:", error);
    return res.status(500).json({
      error: "Unable to cancel DID order"
    });
  } finally {
    client?.release();
  }
});

export default router;
