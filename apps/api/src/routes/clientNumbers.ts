
import { Router, Request, Response } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

function getUserId(res: Response): number | null {
  const user = res.locals.user;
  const id = Number(user?.id);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const phone = value.trim().replace(/[\s().-]/g, "");

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return null;
  }

  return phone;
}

// ==========================================
// CLI PERSONNELS DU CLIENT
// ==========================================

// Liste des CLI personnels
router.get("/cli", async (_req: Request, res: Response) => {
  try {
    const userId = getUserId(res);
    if (!userId) {
      return res.status(401).json({ error: "Utilisateur non authentifié" });
    }

    const result = await db.query(
      `SELECT
         id,
         phone_number,
         country,
         status,
         verification_method,
         verified_at,
         rejection_reason,
         created_at
       FROM client_cli_numbers
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.json({ success: true, numbers: result.rows });
  } catch (error) {
    console.error("CLI listing error:", error);
    return res.status(500).json({ error: "Impossible de charger les CLI" });
  }
});

// Ajouter un CLI personnel : toujours en attente de vérification
router.post("/cli", async (req: Request, res: Response) => {
  try {
    const userId = getUserId(res);
    if (!userId) {
      return res.status(401).json({ error: "Utilisateur non authentifié" });
    }

    const phoneNumber = normalizePhone(req.body.phoneNumber);
    const country =
      typeof req.body.country === "string"
        ? req.body.country.trim().slice(0, 100)
        : null;

    if (!phoneNumber) {
      return res.status(400).json({
        error: "Numéro invalide. Utilisez le format international, par exemple +33612345678.",
      });
    }

    const result = await db.query(
      `INSERT INTO client_cli_numbers
         (user_id, phone_number, country, status)
       VALUES ($1, $2, $3, 'pending')
       ON CONFLICT (user_id, phone_number)
       DO UPDATE SET
         country = EXCLUDED.country,
         updated_at = NOW()
       RETURNING id, phone_number, country, status, created_at`,
      [userId, phoneNumber, country || null]
    );

    return res.status(201).json({
      success: true,
      message: "Numéro enregistré. Il doit être vérifié avant utilisation.",
      number: result.rows[0],
    });
  } catch (error) {
    console.error("CLI creation error:", error);
    return res.status(500).json({ error: "Impossible d'enregistrer ce CLI" });
  }
});

// Supprimer un CLI appartenant au client
router.delete("/cli/:id", async (req: Request, res: Response) => {
  try {
    const userId = getUserId(res);
    if (!userId) {
      return res.status(401).json({ error: "Utilisateur non authentifié" });
    }

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Identifiant invalide" });
    }

    const result = await db.query(
      `DELETE FROM client_cli_numbers
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "CLI introuvable" });
    }

    return res.json({ success: true, message: "CLI supprimé" });
  } catch (error) {
    console.error("CLI deletion error:", error);
    return res.status(500).json({ error: "Impossible de supprimer ce CLI" });
  }
});

// ==========================================
// DID DU CLIENT
// ==========================================

// Liste des DID attribués au client
router.get("/did", async (_req: Request, res: Response) => {
  try {
    const userId = getUserId(res);
    if (!userId) {
      return res.status(401).json({ error: "Utilisateur non authentifié" });
    }

    const result = await db.query(
      `SELECT
         id,
         phone_number,
         country,
         provider_name,
         currency,
         status,
         purchased_at,
         expires_at,
         created_at
       FROM client_did_numbers
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.json({ success: true, numbers: result.rows });
  } catch (error) {
    console.error("DID listing error:", error);
    return res.status(500).json({ error: "Impossible de charger les DID" });
  }
});

export default router;
