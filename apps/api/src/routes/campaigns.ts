
import { Router, Response } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

// =====================================================
// HELPERS
// =====================================================

function getUserId(res: Response): number {
  return Number(res.locals.user.id);
}

function parseId(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= 2 &&
    value.trim().length <= 150
  );
}

// =====================================================
// LIST CAMPAIGNS
// GET /api/campaigns
// =====================================================

router.get("/", async (_req, res) => {
  try {
    const userId = getUserId(res);

    const result = await db.query(
      `SELECT
         c.*,
         s.provider_name AS sip_provider,
         COUNT(DISTINCT cr.id)::int AS recipient_count
       FROM campaigns c
       LEFT JOIN sip_accounts s
         ON s.id = c.sip_account_id
       LEFT JOIN campaign_recipients cr
         ON cr.campaign_id = c.id
       WHERE c.user_id = $1
       GROUP BY c.id, s.provider_name
       ORDER BY c.created_at DESC`,
      [userId]
    );

    return res.json({ campaigns: result.rows });
  } catch (error) {
    console.error("Campaign listing error:", error);
    return res.status(500).json({
      error: "Unable to load campaigns"
    });
  }
});

// =====================================================
// CREATE CAMPAIGN
// POST /api/campaigns
// =====================================================

router.post("/", async (req, res) => {
  const name = req.body?.name;
  const description = req.body?.description ?? null;
  const campaignType = req.body?.campaignType ?? "standard";
  const rawSipAccountId = req.body?.sipAccountId ?? null;

  const maxConcurrentCalls = Number(
    req.body?.maxConcurrentCalls ?? 1
  );

  if (!validName(name)) {
    return res.status(400).json({
      error: "Campaign name must contain 2 to 150 characters"
    });
  }

  if (!["standard", "p1"].includes(campaignType)) {
    return res.status(400).json({
      error: "Invalid campaign type"
    });
  }

  if (
    !Number.isInteger(maxConcurrentCalls) ||
    maxConcurrentCalls < 1 ||
    maxConcurrentCalls > 100
  ) {
    return res.status(400).json({
      error: "Invalid concurrent call limit"
    });
  }

  if (
    description !== null &&
    (typeof description !== "string" ||
      description.length > 5000)
  ) {
    return res.status(400).json({
      error: "Invalid campaign description"
    });
  }

  let sipAccountId: number | null = null;

  if (rawSipAccountId !== null) {
    sipAccountId = parseId(rawSipAccountId);

    if (!sipAccountId) {
      return res.status(400).json({
        error: "Invalid SIP account ID"
      });
    }
  }

  try {
    const userId = getUserId(res);

    if (sipAccountId !== null) {
      const sip = await db.query(
        `SELECT id
         FROM sip_accounts
         WHERE id = $1
           AND user_id = $2`,
        [sipAccountId, userId]
      );

      if (!sip.rows.length) {
        return res.status(404).json({
          error: "SIP account not found"
        });
      }
    }

    const result = await db.query(
      `INSERT INTO campaigns (
         user_id,
         sip_account_id,
         name,
         description,
         campaign_type,
         max_concurrent_calls
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        userId,
        sipAccountId,
        name.trim(),
        description,
        campaignType,
        maxConcurrentCalls
      ]
    );

    return res.status(201).json({
      message: "Campaign created",
      campaign: result.rows[0]
    });
  } catch (error) {
    console.error("Campaign creation error:", error);
    return res.status(500).json({
      error: "Unable to create campaign"
    });
  }
});

// =====================================================
// CAMPAIGN DETAILS
// GET /api/campaigns/:id
// =====================================================

router.get("/:id", async (req, res) => {
  try {
    const userId = getUserId(res);
    const campaignId = parseId(req.params.id);

    if (!campaignId) {
      return res.status(400).json({
        error: "Invalid campaign ID"
      });
    }

    const campaign = await db.query(
      `SELECT *
       FROM campaigns
       WHERE id = $1
         AND user_id = $2`,
      [campaignId, userId]
    );

    if (!campaign.rows.length) {
      return res.status(404).json({
        error: "Campaign not found"
      });
    }

    const recipients = await db.query(
      `SELECT
         id,
         phone_number,
         status,
         attempts,
         last_attempt_at,
         created_at
       FROM campaign_recipients
       WHERE campaign_id = $1
       ORDER BY created_at DESC`,
      [campaignId]
    );

    const calls = await db.query(
      `SELECT
         id,
         phone_number,
         caller_id,
         status,
         duration_seconds,
         press_one,
         press_one_at,
         error_code,
         error_message,
         started_at,
         answered_at,
         ended_at,
         created_at
       FROM campaign_calls
       WHERE campaign_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [campaignId]
    );

    return res.json({
      campaign: campaign.rows[0],
      recipients: recipients.rows,
      calls: calls.rows
    });
  } catch (error) {
    console.error("Campaign detail error:", error);
    return res.status(500).json({
      error: "Unable to load campaign"
    });
  }
});

// =====================================================
// ADD CONSENTED CONTACTS
// POST /api/campaigns/:id/recipients
// =====================================================

router.post("/:id/recipients", async (req, res) => {
  const campaignId = parseId(req.params.id);
  const contactIds = req.body?.contactIds;

  if (!campaignId) {
    return res.status(400).json({
      error: "Invalid campaign ID"
    });
  }

  if (
    !Array.isArray(contactIds) ||
    contactIds.length < 1 ||
    contactIds.length > 5000
  ) {
    return res.status(400).json({
      error: "Provide between 1 and 5000 contact IDs"
    });
  }

  const ids = [
    ...new Set(
      contactIds.map(parseId).filter(
        (id: number | null): id is number => id !== null
      )
    )
  ];

  if (ids.length !== contactIds.length) {
    return res.status(400).json({
      error: "One or more contact IDs are invalid"
    });
  }

  let client;

  try {
    const userId = getUserId(res);

    client = await db.connect();

    await client.query("BEGIN");

    const campaign = await client.query(
      `SELECT id, status
       FROM campaigns
       WHERE id = $1
         AND user_id = $2
       FOR UPDATE`,
      [campaignId, userId]
    );

    if (!campaign.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        error: "Campaign not found"
      });
    }

    if (campaign.rows[0].status !== "draft") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        error: "Only draft campaigns can receive new contacts"
      });
    }

    const contacts = await client.query(
      `SELECT id, phone_number
       FROM client_contacts
       WHERE user_id = $1
         AND id = ANY($2::bigint[])
         AND consent_status = 'granted'
         AND is_suppressed = FALSE`,
      [userId, ids]
    );

    if (contacts.rows.length !== ids.length) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        error: "Some contacts are missing valid consent or are suppressed"
      });
    }

    let added = 0;

    for (const contact of contacts.rows) {
      const result = await client.query(
        `INSERT INTO campaign_recipients (
           campaign_id,
           contact_id,
           phone_number
         )
         VALUES ($1, $2, $3)
         ON CONFLICT (campaign_id, contact_id) DO NOTHING`,
        [
          campaignId,
          contact.id,
          contact.phone_number
        ]
      );

      added += result.rowCount ?? 0;
    }

    await client.query(
      `UPDATE campaigns
       SET total_contacts = (
         SELECT COUNT(*)::int
         FROM campaign_recipients
         WHERE campaign_id = $1
       ),
       updated_at = NOW()
       WHERE id = $1`,
      [campaignId]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Contacts added",
      added,
      requested: ids.length
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Campaign rollback error:", rollbackError);
      }
    }

    console.error("Campaign recipient error:", error);

    return res.status(500).json({
      error: "Unable to add campaign contacts"
    });
  } finally {
    client?.release();
  }
});

// =====================================================
// PAUSE OR CANCEL CAMPAIGN
// PATCH /api/campaigns/:id/status
// =====================================================

router.patch("/:id/status", async (req, res) => {
  const campaignId = parseId(req.params.id);
  const status = req.body?.status;

  if (!campaignId) {
    return res.status(400).json({
      error: "Invalid campaign ID"
    });
  }

  if (!["paused", "cancelled"].includes(status)) {
    return res.status(400).json({
      error: "Only pause and cancellation are supported here"
    });
  }

  let client;

  try {
    const userId = getUserId(res);

    client = await db.connect();

    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE campaigns
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2
         AND user_id = $3
         AND status IN ('draft', 'queued', 'running', 'paused')
       RETURNING *`,
      [status, campaignId, userId]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        error: "Campaign not found or cannot be updated"
      });
    }

    await client.query(
      `INSERT INTO campaign_events (
         campaign_id,
         event_type,
         event_data
       )
       VALUES ($1, $2, $3::jsonb)`,
      [
        campaignId,
        status,
        JSON.stringify({ userId })
      ]
    );

    await client.query("COMMIT");

    return res.json({
      message: `Campaign ${status}`,
      campaign: result.rows[0]
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Campaign status rollback error:", rollbackError);
      }
    }

    console.error("Campaign status error:", error);

    return res.status(500).json({
      error: "Unable to update campaign"
    });
  } finally {
    client?.release();
  }
});

export default router;
