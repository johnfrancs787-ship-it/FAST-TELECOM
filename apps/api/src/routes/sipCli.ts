
import { Router, Response } from "express";
import { db } from "../config/db";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

function getUserId(res: Response): number | null {
  const id = Number(res.locals.user?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Liste les capacités CLI des comptes SIP du client.
router.get("/", async (_req, res) => {
  const userId = getUserId(res);

  if (!userId) {
    return res.status(401).json({ error: "Non authentifié." });
  }

  try {
    const result = await db.query(
      `SELECT
         id,
         provider,
         host,
         supports_custom_cli,
         provider_cli,
         cli_capability_checked,
         cli_capability_checked_at
       FROM sip_accounts
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.json({ accounts: result.rows });
  } catch (error) {
    console.error("SIP CLI listing error:", error);
    return res.status(500).json({
      error: "Impossible de récupérer les paramètres CLI."
    });
  }
});

// Enregistre les informations confirmées du fournisseur.
// Cette route ne doit pas être accessible au client final.
router.put("/:id/provider-capability", async (req, res) => {
  return res.status(403).json({
    error: "La vérification des capacités fournisseur doit être effectuée par l'administration."
  });
});

export default router;
