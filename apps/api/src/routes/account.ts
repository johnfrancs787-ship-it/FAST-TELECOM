
import { Router } from "express";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes
} from "crypto";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

// =====================================================
// HELPERS
// =====================================================

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[char];
  });
}

function decryptSipPassword(encrypted: {
  ciphertext: string;
  iv: string;
  authTag: string;
}): string {
  const secret = process.env.SIP_ENCRYPTION_KEY;

  if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("SIP encryption key is missing or invalid");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(secret, "hex"),
    Buffer.from(encrypted.iv, "hex")
  );

  decipher.setAuthTag(
    Buffer.from(encrypted.authTag, "hex")
  );

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "hex")),
    decipher.final()
  ]);

  return decrypted.toString("utf8");
}
  if (!secret || !/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("SIP encryption key is missing or invalid");
  }

  const key = Buffer.from(secret, "hex");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(password, "utf8"),
    cipher.final()
  ]);

  return {
    ciphertext: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    authTag: cipher.getAuthTag().toString("hex")
  };
}

async function sendTelegramMessage(
  chatId: string,
  message: string
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error("Telegram bot token is missing");
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(10000)
    }
  );

  const result = await response.json() as {
    ok?: boolean;
    description?: string;
  };

  if (!response.ok || !result.ok) {
    throw new Error(
      result.description || `Telegram error ${response.status}`
    );
  }
}

async function notifySipSaved(
  userId: number | string,
  account: {
    id: number;
    provider_name: string;
    host: string;
    port: number;
    protocol: string;
    username: string;
  }
): Promise<void> {
  try {
    const userResult = await db.query(
      `SELECT telegram_id, username, first_name
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (!userResult.rows.length) {
      console.error("SIP notification: user not found");
      return;
    }

    const user = userResult.rows[0];

    const telegramId = user.telegram_id
      ? String(user.telegram_id)
      : "";

    const displayName =
      user.first_name ||
      user.username ||
      `Client ${userId}`;

    const provider = escapeHtml(account.provider_name);
    const host = escapeHtml(account.host);
    const username = escapeHtml(account.username);
    const protocol = escapeHtml(account.protocol);

    const clientMessage =
      `🔌 <b>FST-CALL — COMPTE SIP ENREGISTRÉ</b>\n\n` +
      `✅ Votre compte SIP a bien été ajouté.\n\n` +
      `🏢 Fournisseur : <b>${provider}</b>\n` +
      `🌐 Serveur : <code>${host}</code>\n` +
      `🔢 Port : <b>${account.port}</b>\n` +
      `📡 Protocole : <b>${protocol}</b>\n` +
      `👤 Identifiant : <code>${username}</code>\n\n` +
      `🟡 <b>Statut : CONFIGURÉ</b>\n` +
      `⏳ Test d'authentification SIP : NON EFFECTUÉ\n\n` +
      `Votre compte est enregistré dans FST-CALL. ` +
      `La connexion réelle à votre opérateur reste à vérifier.`;

    const adminMessage =
      `🔔 <b>FST-CALL — NOUVEAU COMPTE SIP</b>\n\n` +
      `👤 Client : <b>${escapeHtml(displayName)}</b>\n` +
      `🆔 ID client : <code>${escapeHtml(userId)}</code>\n` +
      `📱 Telegram : <code>${escapeHtml(telegramId || "Non disponible")}</code>\n\n` +
      `🏢 Fournisseur : <b>${provider}</b>\n` +
      `🌐 Serveur : <code>${host}</code>\n` +
      `🔢 Port : <b>${account.port}</b>\n` +
      `📡 Protocole : <b>${protocol}</b>\n` +
      `👤 Identifiant SIP : <code>${username}</code>\n\n` +
      `🟡 Statut : CONFIGURÉ\n` +
      `⏳ Authentification réelle : NON TESTÉE\n` +
      `🆔 Compte SIP : ${account.id}\n\n` +
      `🔐 Mot de passe non communiqué.`;

    const adminIds = [
      ...new Set(
        (process.env.TELEGRAM_ADMIN_IDS || "")
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    ];

    const notifications: Promise<void>[] = [];

    if (telegramId) {
      notifications.push(
        sendTelegramMessage(telegramId, clientMessage)
      );
    } else {
      console.warn(
        "SIP notification: client has no Telegram ID"
      );
    }

    for (const adminId of adminIds) {
      notifications.push(
        sendTelegramMessage(adminId, adminMessage)
      );
    }

    const results = await Promise.allSettled(notifications);

    results.forEach((result) => {
      if (result.status === "rejected") {
        console.error(
          "SIP Telegram notification failed:",
          result.reason
        );
      }
    });
  } catch (error) {
    console.error("SIP notification error:", error);
  }
}

// =====================================================
// ACCOUNT
// =====================================================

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
      return res.status(404).json({
        error: "Account not found"
      });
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
    console.error("Account error:", error);
    return res.status(500).json({
      error: "Account error"
    });
  }
});

// =====================================================
// TRANSACTIONS
// =====================================================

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

    return res.json({
      transactions: result.rows
    });
  } catch (error) {
    console.error("Transaction history error:", error);
    return res.status(500).json({
      error: "Unable to load transaction history"
    });
  }
});

// =====================================================
// STATISTICS
// =====================================================

router.get("/stats", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;

    const result = await db.query(
      `SELECT
        (SELECT COUNT(*)::int FROM transactions WHERE user_id = $1) AS transaction_count,
        (SELECT COUNT(*)::int FROM transactions WHERE user_id = $1 AND status = 'confirmed') AS confirmed_transactions,
        (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE user_id = $1 AND type = 'deposit' AND status = 'confirmed' AND currency = 'EUR') AS confirmed_deposits,
        (SELECT COUNT(*)::int FROM licenses WHERE user_id = $1 AND status = 'active') AS active_licenses,
        (SELECT COUNT(*)::int FROM support_tickets WHERE user_id = $1) AS total_tickets,
        (SELECT COUNT(*)::int FROM support_tickets WHERE user_id = $1 AND status = 'open') AS open_tickets`,
      [user.id]
    );

    return res.json({
      stats: result.rows[0]
    });
  } catch (error) {
    console.error("Account statistics error:", error);
    return res.status(500).json({
      error: "Unable to load account statistics"
    });
  }
});

// =====================================================
// SUPPORT AGENTS
// =====================================================

router.get("/agents", authenticate, async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT first_name, username
       FROM users
       WHERE role = 'support' AND is_active = TRUE
       ORDER BY first_name NULLS LAST, username NULLS LAST
       LIMIT 50`
    );

    return res.json({
      agents: result.rows
    });
  } catch (error) {
    console.error("Support agents error:", error);
    return res.status(500).json({
      error: "Unable to load support agents"
    });
  }
});

// =====================================================
// SUPPORT TICKETS
// =====================================================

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

    return res.json({
      tickets: result.rows
    });
  } catch (error) {
    console.error("Support ticket history error:", error);
    return res.status(500).json({
      error: "Unable to load support tickets"
    });
  }
});

router.post("/tickets", authenticate, async (req, res) => {
  const subject =
    typeof req.body?.subject === "string"
      ? req.body.subject.trim()
      : "";

  const message =
    typeof req.body?.message === "string"
      ? req.body.message.trim()
      : "";

  if (subject.length < 3 || subject.length > 150) {
    return res.status(400).json({
      error: "Subject must be between 3 and 150 characters"
    });
  }

  if (message.length < 10 || message.length > 5000) {
    return res.status(400).json({
      error: "Message must be between 10 and 5000 characters"
    });
  }

  try {
    const user = res.locals.user;

    const result = await db.query(
      `INSERT INTO support_tickets (user_id, subject, message)
       VALUES ($1, $2, $3)
       RETURNING id, subject, message, status, created_at`,
      [user.id, subject, message]
    );

    return res.status(201).json({
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error("Support ticket creation error:", error);
    return res.status(500).json({
      error: "Unable to create support ticket"
    });
  }
});

// =====================================================
// SIP ACCOUNTS
// =====================================================

router.get("/sip", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;

    const result = await db.query(
      `SELECT
        id,
        provider_name,
        host,
        port,
        protocol,
        username,
        status,
        created_at
       FROM sip_accounts
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [user.id]
    );

    return res.json({
      accounts: result.rows
    });
  } catch (error) {
    console.error("SIP account listing error:", error);
    return res.status(500).json({
      error: "Unable to load SIP accounts"
    });
  }
});

// ADD SIP ACCOUNT

router.post("/sip", authenticate, async (req, res) => {
  const providerName =
    typeof req.body?.providerName === "string"
      ? req.body.providerName.trim()
      : "";

  const host =
    typeof req.body?.host === "string"
      ? req.body.host.trim()
      : "";

  const username =
    typeof req.body?.username === "string"
      ? req.body.username.trim()
      : "";

  const password =
    typeof req.body?.password === "string"
      ? req.body.password
      : "";

  const protocol =
    typeof req.body?.protocol === "string"
      ? req.body.protocol.toUpperCase()
      : "UDP";

  const port = Number(req.body?.port ?? 5060);

  if (
    providerName.length < 2 ||
    providerName.length > 100 ||
    host.length < 3 ||
    host.length > 255 ||
    username.length < 1 ||
    username.length > 255 ||
    password.length < 1 ||
    password.length > 1024
  ) {
    return res.status(400).json({
      error: "Invalid SIP account information"
    });
  }

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    return res.status(400).json({
      error: "Invalid SIP port"
    });
  }

  if (!["UDP", "TCP", "TLS"].includes(protocol)) {
    return res.status(400).json({
      error: "Invalid SIP protocol"
    });
  }

  if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
    return res.status(400).json({
      error: "Invalid SIP server hostname"
    });
  }

  try {
    const user = res.locals.user;
    const encrypted = encryptSipPassword(password);

    const result = await db.query(
      `INSERT INTO sip_accounts (
        user_id,
        provider_name,
        host,
        port,
        protocol,
        username,
        password_ciphertext,
        password_iv,
        password_auth_tag
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING
        id,
        provider_name,
        host,
        port,
        protocol,
        username,
        status,
        created_at`,
      [
        user.id,
        providerName,
        host,
        port,
        protocol,
        username,
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.authTag
      ]
    );

    const account = result.rows[0];

    // Notifications are sent independently.
    // A Telegram failure must not undo a successful database insert.
    void notifySipSaved(user.id, account);

    return res.status(201).json({
      message: "SIP account saved successfully",
      account,
      testStatus: "not_tested",
      testMessage: "SIP authentication has not been tested yet."
    });
  } catch (error) {
    console.error("SIP account creation error:", error);

    return res.status(500).json({
      error: "Unable to save SIP account"
    });
  }
});

// DELETE SIP ACCOUNT

router.delete("/sip/:id", authenticate, async (req, res) => {
  try {
    const user = res.locals.user;
    const id = String(req.params.id ?? "");

    if (!/^[0-9]+$/.test(id)) {
      return res.status(400).json({
        error: "Invalid SIP account ID"
      });
    }

    const result = await db.query(
      `DELETE FROM sip_accounts
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, user.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        error: "SIP account not found"
      });
    }

    return res.json({
      message: "SIP account deleted successfully"
    });
  } catch (error) {
    console.error("SIP account deletion error:", error);

    return res.status(500).json({
      error: "Unable to delete SIP account"
    });
  }
});

export default router;
