
import { Router, Response } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

function getUserId(res: Response): number {
  return Number(res.locals.user?.id);
}

function parseCampaignId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validPhoneNumber(value: unknown): value is string {
  return typeof value === "string" &&
    /^\+[1-9]\d{7,14}$/.test(value);
}

function validateWebhook(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;

    const allowedHosts = (process.env.P1_WEBHOOK_ALLOWED_HOSTS || "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);

    if (!allowedHosts.includes(url.hostname.toLowerCase())) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

async function getOwnedP1Campaign(campaignId: number, userId: number) {
  const result = await db.query(
    `SELECT id, user_id, campaign_type, status
     FROM campaigns
     WHERE id = $1
       AND user_id = $2
       AND campaign_type = 'p1'
     LIMIT 1`,
    [campaignId, userId]
  );

  return result.rows[0] || null;
}

// GET /api/p1/:campaignId/settings
router.get("/:campaignId/settings", async (req, res) => {
  try {
    const campaignId = parseCampaignId(req.params.campaignId);
    const userId = getUserId(res);

    if (!campaignId || !Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        error: "Invalid campaign or user ID"
      });
    }

    const campaign = await getOwnedP1Campaign(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        error: "P1 campaign not found"
      });
    }

    const result = await db.query(
      `SELECT
         campaign_id,
         prompt_text,
         language,
         repeat_prompt,
         max_prompt_repeats,
         action_on_press_one,
         transfer_number,
         webhook_url,
         created_at,
         updated_at
       FROM p1_campaign_settings
       WHERE campaign_id = $1`,
      [campaignId]
    );

    return res.json({
      campaignId,
      settings: result.rows[0] || null
    });
  } catch (error) {
    console.error("P1 settings read error:", error);

    return res.status(500).json({
      error: "Unable to load P1 settings"
    });
  }
});

// PUT /api/p1/:campaignId/settings
router.put("/:campaignId/settings", async (req, res) => {
  try {
    const campaignId = parseCampaignId(req.params.campaignId);
    const userId = getUserId(res);

    if (!campaignId || !Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        error: "Invalid campaign or user ID"
      });
    }

    const {
      promptText,
      language = "fr",
      repeatPrompt = true,
      maxPromptRepeats = 2,
      actionOnPressOne = "record_interest",
      transferNumber = null,
      webhookUrl = null
    } = req.body || {};

    if (
      typeof promptText !== "string" ||
      promptText.trim().length < 3 ||
      promptText.trim().length > 5000
    ) {
      return res.status(400).json({
        error: "promptText must contain between 3 and 5000 characters"
      });
    }

    if (typeof language !== "string" || !["fr", "en"].includes(language)) {
      return res.status(400).json({
        error: "Language must be fr or en"
      });
    }

    if (typeof repeatPrompt !== "boolean") {
      return res.status(400).json({
        error: "repeatPrompt must be boolean"
      });
    }

    if (
      !Number.isInteger(maxPromptRepeats) ||
      maxPromptRepeats < 0 ||
      maxPromptRepeats > 5
    ) {
      return res.status(400).json({
        error: "maxPromptRepeats must be between 0 and 5"
      });
    }

    if (
      typeof actionOnPressOne !== "string" ||
      !["transfer", "record_interest", "webhook"].includes(actionOnPressOne)
    ) {
      return res.status(400).json({
        error: "Invalid actionOnPressOne"
      });
    }

    let safeTransferNumber: string | null = null;
    let safeWebhookUrl: string | null = null;

    if (actionOnPressOne === "transfer") {
      if (!validPhoneNumber(transferNumber)) {
        return res.status(400).json({
          error: "A valid international transferNumber is required"
        });
      }

      safeTransferNumber = transferNumber;
    }

    if (actionOnPressOne === "webhook") {
      safeWebhookUrl = validateWebhook(webhookUrl);

      if (!safeWebhookUrl) {
        return res.status(400).json({
          error: "Webhook must use HTTPS and an approved hostname"
        });
      }
    }

    const client = await db.connect();

    try {
      await client.query("BEGIN");

      // Lock campaign while checking its status and saving settings.
      const campaignResult = await client.query(
        `SELECT id, status
         FROM campaigns
         WHERE id = $1
           AND user_id = $2
           AND campaign_type = 'p1'
         FOR UPDATE`,
        [campaignId, userId]
      );

      const campaign = campaignResult.rows[0];

      if (!campaign) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          error: "P1 campaign not found"
        });
      }

      if (["running", "completed", "cancelled"].includes(campaign.status)) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          error: "Settings cannot be changed in the current campaign status"
        });
      }

      const result = await client.query(
        `INSERT INTO p1_campaign_settings (
           campaign_id,
           prompt_text,
           language,
           repeat_prompt,
           max_prompt_repeats,
           action_on_press_one,
           transfer_number,
           webhook_url,
           updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT (campaign_id)
         DO UPDATE SET
           prompt_text = EXCLUDED.prompt_text,
           language = EXCLUDED.language,
           repeat_prompt = EXCLUDED.repeat_prompt,
           max_prompt_repeats = EXCLUDED.max_prompt_repeats,
           action_on_press_one = EXCLUDED.action_on_press_one,
           transfer_number = EXCLUDED.transfer_number,
           webhook_url = EXCLUDED.webhook_url,
           updated_at = NOW()
         RETURNING
           campaign_id,
           prompt_text,
           language,
           repeat_prompt,
           max_prompt_repeats,
           action_on_press_one,
           transfer_number,
           webhook_url,
           created_at,
           updated_at`,
        [
          campaignId,
          promptText.trim(),
          language,
          repeatPrompt,
          maxPromptRepeats,
          actionOnPressOne,
          safeTransferNumber,
          safeWebhookUrl
        ]
      );

      await client.query(
        `INSERT INTO campaign_events (
           campaign_id,
           event_type,
           event_data
         )
         VALUES ($1, 'p1_settings_updated', $2::jsonb)`,
        [
          campaignId,
          JSON.stringify({
            language,
            actionOnPressOne,
            updatedBy: userId
          })
        ]
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        settings: result.rows[0]
      });
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("P1 transaction rollback error:", rollbackError);
      }

      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("P1 settings update error:", error);

    return res.status(500).json({
      error: "Unable to save P1 settings"
    });
  }
});

// GET /api/p1/:campaignId/responses
router.get("/:campaignId/responses", async (req, res) => {
  try {
    const campaignId = parseCampaignId(req.params.campaignId);
    const userId = getUserId(res);

    if (!campaignId || !Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        error: "Invalid campaign or user ID"
      });
    }

    const campaign = await getOwnedP1Campaign(campaignId, userId);

    if (!campaign) {
      return res.status(404).json({
        error: "P1 campaign not found"
      });
    }

    const result = await db.query(
      `SELECT
         r.id,
         r.call_id,
         r.response,
         r.digit,
         r.received_at,
         c.phone_number,
         c.status AS call_status
       FROM p1_responses r
       LEFT JOIN campaign_calls c ON c.id = r.call_id
       WHERE r.campaign_id = $1
       ORDER BY r.received_at DESC
       LIMIT 500`,
      [campaignId]
    );

    const totals = await db.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (
           WHERE response = 'pressed_one'
         )::int AS pressed_one,
         COUNT(*) FILTER (
           WHERE response = 'no_input'
         )::int AS no_input,
         COUNT(*) FILTER (
           WHERE response = 'invalid_input'
         )::int AS invalid_input
       FROM p1_responses
       WHERE campaign_id = $1`,
      [campaignId]
    );

    return res.json({
      campaignId,
      totals: totals.rows[0],
      responses: result.rows
    });
  } catch (error) {
    console.error("P1 responses error:", error);

    return res.status(500).json({
      error: "Unable to load P1 responses"
    });
  }
});

export default router;
