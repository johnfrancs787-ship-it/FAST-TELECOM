
import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Phone,
  Upload,
  Users,
  X,
} from "lucide-react";

export type SipAccount = {
  id: number;
  provider_name?: string;
  host: string;
  username?: string;
  status?: string;
};

export type VerifiedCli = {
  id: number;
  number: string;
  country?: string;
  verified?: boolean;
};

export type P1Contact = {
  phone: string;
  name?: string;
};

export type P1CampaignData = {
  name: string;
  country: string;
  countryPrefix: string;
  cliId: string;
  sipAccountId: string;
  dtmfKey: string;
  transferDestination: string;
  maxConcurrentCalls: number;
  telegramGroupId: string;
  contacts: P1Contact[];
};

type Props = {
  sipAccounts: SipAccount[];
  verifiedClis: VerifiedCli[];
  maxAllowedCalls?: number;
  onCreate: (data: P1CampaignData) => Promise<void> | void;
  onCancel?: () => void;
};

const countries = [
  { name: "France", prefix: "+33" },
  { name: "Belgique", prefix: "+32" },
  { name: "Suisse", prefix: "+41" },
  { name: "Luxembourg", prefix: "+352" },
  { name: "Allemagne", prefix: "+49" },
  { name: "Royaume-Uni", prefix: "+44" },
  { name: "Espagne", prefix: "+34" },
  { name: "Italie", prefix: "+39" },
  { name: "Pays-Bas", prefix: "+31" },
  { name: "États-Unis", prefix: "+1" },
  { name: "Canada", prefix: "+1" },
];

const steps = [
  "Informations",
  "Identité d'appel",
  "Connexion SIP",
  "DTMF et transfert",
  "Appels simultanés",
  "Telegram",
  "Contacts",
];

function normalizePhone(value: string, prefix: string): string {
  let phone = value.trim().replace(/[^\d+]/g, "");

  if (!phone) return "";

  if (phone.startsWith("+")) {
    return phone;
  }

  if (phone.startsWith("00")) {
    return `+${phone.slice(2)}`;
  }

  const cleanPrefix = prefix.replace(/[^\d+]/g, "");
  const digits = phone.replace(/\D/g, "");
  const prefixDigits = cleanPrefix.replace(/\D/g, "");

  if (digits.startsWith("0")) {
    return `${cleanPrefix}${digits.slice(1)}`;
  }

  if (prefixDigits && digits.startsWith(prefixDigits)) {
    return `+${digits}`;
  }

  return `${cleanPrefix}${digits}`;
}

function findPhoneColumn(headers: string[]): number {
  const accepted = [
    "number",
    "numero",
    "numéro",
    "phone",
    "telephone",
    "téléphone",
    "mobile",
    "gsm",
    "contact",
  ];

  return headers.findIndex((header) => {
    const normalized = header
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    return accepted.some((item) => {
      const target = item
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

      return normalized === target;
    });
  });
}

export default function P1Wizard({
  sipAccounts,
  verifiedClis,
  maxAllowedCalls = 10,
  onCreate,
  onCancel,
}: Props) {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<P1CampaignData>({
    name: "",
    country: "France",
    countryPrefix: "+33",
    cliId: "",
    sipAccountId: "",
    dtmfKey: "1",
    transferDestination: "",
    maxConcurrentCalls: Math.min(10, maxAllowedCalls),
    telegramGroupId: "",
    contacts: [],
  });

  const [manualContacts, setManualContacts] = useState("");

  const update = <K extends keyof P1CampaignData>(
    key: K,
    value: P1CampaignData[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const contactCount = form.contacts.length;

  const previewContacts = useMemo(
    () => form.contacts.slice(0, 8),
    [form.contacts]
  );

  const selectedCli = verifiedClis.find(
    (cli) => String(cli.id) === form.cliId
  );

  const selectedSip = sipAccounts.find(
    (sip) => String(sip.id) === form.sipAccountId
  );

  const canContinue = (): boolean => {
    switch (step) {
      case 0:
        return form.name.trim().length >= 3 && Boolean(form.country);

      case 1:
        return Boolean(selectedCli && selectedCli.verified !== false);

      case 2:
        return Boolean(form.sipAccountId && selectedSip);

      case 3:
        return (
          /^[0-9*#]$/.test(form.dtmfKey) &&
          form.transferDestination.trim().length >= 3
        );

      case 4:
        return (
          form.maxConcurrentCalls >= 1 &&
          form.maxConcurrentCalls <= maxAllowedCalls
        );

      case 5:
        return true;

      case 6:
        return form.contacts.length > 0;

      default:
        return false;
    }
  };

  const addManualContacts = () => {
    const numbers = manualContacts
      .split(/[\n,;\t ]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    const contacts = numbers.map((phone) => ({
      phone: normalizePhone(phone, form.countryPrefix),
    }));

    const merged = [...form.contacts, ...contacts];
    const unique = Array.from(
      new Map(merged.map((item) => [item.phone, item])).values()
    ).filter((item) => item.phone.length >= 8);

    update("contacts", unique);
    setManualContacts("");
    setError("");
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    try {
      const extension = file.name.split(".").pop()?.toLowerCase();

      let rows: unknown[][] = [];

      if (extension === "txt") {
        const content = await file.text();
        rows = content
          .split(/\r?\n/)
          .map((line) => [line.trim()])
          .filter((line) => Boolean(line[0]));
      } else {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

        if (!firstSheet) {
          throw new Error("Le fichier ne contient aucune feuille.");
        }

        rows = XLSX.utils.sheet_to_json(firstSheet, {
          header: 1,
          defval: "",
          raw: false,
        }) as unknown[][];
      }

      if (rows.length === 0) {
        throw new Error("Aucun contact trouvé dans le fichier.");
      }

      const headers = (rows[0] || []).map((value) =>
        String(value ?? "").trim()
      );

      const detectedColumn = findPhoneColumn(headers);
      const hasHeader = detectedColumn >= 0;
      const phoneColumn = hasHeader ? detectedColumn : 0;
      const dataRows = hasHeader ? rows.slice(1) : rows;

      const imported: P1Contact[] = dataRows
        .map((row) => {
          const value = String(row[phoneColumn] ?? "").trim();

          return {
            phone: normalizePhone(value, form.countryPrefix),
          };
        })
        .filter((contact) => contact.phone.length >= 8);

      const merged = [...form.contacts, ...imported];

      const unique = Array.from(
        new Map(merged.map((item) => [item.phone, item])).values()
      );

      update("contacts", unique);

      if (imported.length === 0) {
        setError(
          "Aucun numéro valide détecté. Vérifie la colonne number, phone ou mobile."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de lire ce fichier."
      );
    } finally {
      event.target.value = "";
    }
  };

  const removeContact = (phone: string) => {
    update(
      "contacts",
      form.contacts.filter((contact) => contact.phone !== phone)
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!canContinue()) {
      setError("Vérifie les informations obligatoires avant de continuer.");
      return;
    }

    if (step < steps.length - 1) {
      setStep((current) => current + 1);
      return;
    }

    if (form.contacts.length === 0) {
      setError("Ajoute au moins un contact valide.");
      return;
    }

    setLoading(true);

    try {
      await onCreate(form);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "La création de la campagne a échoué."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="p1-wizard">
      <div className="p1-wizard-header">
        <div>
          <div className="p1-eyebrow">
            <span className="emoji-motion">🚀</span> FST-CALL P1
          </div>
          <h2>Créer une campagne P1</h2>
          <p>
            Configure ta campagne étape par étape et vérifie les informations
            avant sa création.
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            className="p1-close"
            onClick={onCancel}
            aria-label="Fermer"
          >
            <X size={19} />
          </button>
        )}
      </div>

      <div className="p1-progress">
        <div className="p1-progress-track">
          <div
            className="p1-progress-fill"
            style={{
              width: `${((step + 1) / steps.length) * 100}%`,
            }}
          />
        </div>

        <div className="p1-progress-label">
          <span>
            Étape {step + 1} sur {steps.length}
          </span>
          <strong>{steps[step]}</strong>
        </div>
      </div>

      <div className="p1-step-indicators">
        {steps.map((label, index) => (
          <div
            key={label}
            className={`p1-step-dot ${
              index === step
                ? "active"
                : index < step
                  ? "completed"
                  : ""
            }`}
            title={label}
          >
            {index < step ? <Check size={13} /> : index + 1}
          </div>
        ))}
      </div>

      <form onSubmit={submit}>
        {step === 0 && (
          <div className="p1-step-content">
            <h3>📝 Informations générales</h3>
            <p>Commence par donner un nom à ta campagne.</p>

            <label>Nom de la campagne *</label>
            <input
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Exemple : Campagne France décembre"
              required
              minLength={3}
              maxLength={100}
            />

            <label>Pays de destination *</label>
            <select
              value={form.country}
              onChange={(event) => {
                const country = countries.find(
                  (item) => item.name === event.target.value
                );

                update("country", event.target.value);
                if (country) update("countryPrefix", country.prefix);
              }}
            >
              {countries.map((country) => (
                <option key={country.name} value={country.name}>
                  {country.name} ({country.prefix})
                </option>
              ))}
            </select>

            <div className="p1-info">
              <span>🌍</span>
              Les numéros importés seront normalisés avec l’indicatif{" "}
              {form.countryPrefix}.
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="p1-step-content">
            <h3>📞 Identité d'appel</h3>
            <p>
              Sélectionne un numéro d'appel vérifié et autorisé pour cette
              campagne.
            </p>

            <label>Numéro CLI *</label>
            <select
              value={form.cliId}
              onChange={(event) => update("cliId", event.target.value)}
              required
            >
              <option value="">Choisir un numéro vérifié</option>
              {verifiedClis
                .filter((cli) => cli.verified !== false)
                .map((cli) => (
                  <option key={cli.id} value={String(cli.id)}>
                    {cli.number}
                    {cli.country ? ` — ${cli.country}` : ""}
                  </option>
                ))}
            </select>

            {verifiedClis.length === 0 && (
              <div className="p1-warning">
                Aucun CLI vérifié n'est disponible. Ajoute ou fais vérifier un
                numéro avant de continuer.
              </div>
            )}

            {selectedCli && (
              <div className="p1-success">
                <CheckCircle2 size={18} />
                Numéro sélectionné : {selectedCli.number}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="p1-step-content">
            <h3>🔌 Connexion SIP</h3>
            <p>
              Sélectionne une connexion SIP enregistrée sur ton compte.
            </p>

            <label>Compte SIP *</label>
            <select
              value={form.sipAccountId}
              onChange={(event) =>
                update("sipAccountId", event.target.value)
              }
              required
            >
              <option value="">Choisir un compte SIP</option>
              {sipAccounts.map((sip) => (
                <option key={sip.id} value={String(sip.id)}>
                  {sip.provider_name || sip.host} — {sip.username || "Compte SIP"}
                </option>
              ))}
            </select>

            {sipAccounts.length === 0 && (
              <div className="p1-warning">
                Aucun compte SIP disponible. Ajoute d'abord une connexion dans
                la page Comptes SIP.
              </div>
            )}

            {selectedSip && (
              <div className="p1-info">
                <Phone size={17} />
                Serveur sélectionné : {selectedSip.host}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="p1-step-content">
            <h3>⌨️ DTMF et transfert</h3>
            <p>
              Configure la touche que l'utilisateur pourra presser et la
              destination autorisée du transfert.
            </p>

            <label>Touche DTMF *</label>
            <select
              value={form.dtmfKey}
              onChange={(event) => update("dtmfKey", event.target.value)}
            >
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "*", "#"].map(
                (key) => (
                  <option key={key} value={key}>
                    Touche {key}
                  </option>
                )
              )}
            </select>

            <label>Destination de transfert *</label>
            <input
              value={form.transferDestination}
              onChange={(event) =>
                update("transferDestination", event.target.value)
              }
              placeholder="SIP, PBX ou numéro autorisé"
              required
            />

            <div className="p1-info">
              ☎️ Le transfert devra être dirigé vers une destination que tu
              contrôles ou que tu es autorisé à utiliser.
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="p1-step-content">
            <h3>⚡ Appels simultanés</h3>
            <p>
              Choisis le nombre maximal d'appels simultanés autorisé par ton
              abonnement.
            </p>

            <div className="p1-call-options">
              {[10, 25, 50, 100].map((amount) => {
                const allowed = amount <= maxAllowedCalls;

                return (
                  <button
                    key={amount}
                    type="button"
                    disabled={!allowed}
                    className={
                      form.maxConcurrentCalls === amount ? "selected" : ""
                    }
                    onClick={() => update("maxConcurrentCalls", amount)}
                  >
                    <strong>{amount}</strong>
                    <span>appels</span>
                    {!allowed && <small>Licence requise</small>}
                  </button>
                );
              })}
            </div>

            <div className="p1-info">
              Limite actuelle de ton compte : {maxAllowedCalls} appels
              simultanés maximum. La capacité réelle dépend également de la
              disponibilité du fournisseur SIP.
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="p1-step-content">
            <h3>✈️ Notifications Telegram</h3>
            <p>
              Tu peux recevoir les notifications de campagne dans un groupe
              Telegram.
            </p>

            <label>Telegram Group ID</label>
            <input
              value={form.telegramGroupId}
              onChange={(event) =>
                update("telegramGroupId", event.target.value)
              }
              placeholder="Exemple : -1001234567890"
            />

            <div className="p1-info">
              🤖 Ajoute le bot FST-CALL à ton groupe Telegram et vérifie qu'il
              dispose des permissions nécessaires pour envoyer des messages.
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="p1-step-content">
            <h3>👥 Contacts et récapitulatif</h3>
            <p>
              Importe un fichier ou ajoute les numéros manuellement. Les
              contacts doivent avoir donné leur accord pour être appelés.
            </p>

            <input
              ref={fileInput}
              type="file"
              accept=".csv,.txt,.xls,.xlsx"
              hidden
              onChange={importFile}
            />

            <button
              type="button"
              className="p1-upload"
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={20} />
              <span>
                <strong>Importer un fichier</strong>
                <small>CSV, TXT, XLS ou XLSX</small>
              </span>
              <FileSpreadsheet size={22} />
            </button>

            <label>Ajouter des numéros manuellement</label>
            <textarea
              rows={5}
              value={manualContacts}
              onChange={(event) => setManualContacts(event.target.value)}
              placeholder={"+33612345678\n0612345679\n0612345680"}
            />

            <button
              type="button"
              className="p1-secondary-button"
              onClick={addManualContacts}
              disabled={!manualContacts.trim()}
            >
              <Users size={17} />
              Ajouter les numéros
            </button>

            {error && <div className="p1-error">{error}</div>}

            <div className="p1-contact-count">
              <Users size={18} />
              <strong>{contactCount}</strong>
              <span>contacts ajoutés</span>
            </div>

            {previewContacts.length > 0 && (
              <div className="p1-contact-preview">
                {previewContacts.map((contact) => (
                  <div key={contact.phone}>
                    <span>{contact.phone}</span>
                    <button
                      type="button"
                      onClick={() => removeContact(contact.phone)}
                      aria-label={`Supprimer ${contact.phone}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}

                {contactCount > previewContacts.length && (
                  <small>
                    Et {contactCount - previewContacts.length} autres contacts…
                  </small>
                )}
              </div>
            )}

            <div className="p1-review">
              <h4>🔎 Vérification finale</h4>
              <p>
                <span>Campagne</span>
                <strong>{form.name || "Non renseignée"}</strong>
              </p>
              <p>
                <span>Pays</span>
                <strong>{form.country}</strong>
              </p>
              <p>
                <span>CLI</span>
                <strong>{selectedCli?.number || "Non sélectionné"}</strong>
              </p>
              <p>
                <span>Connexion SIP</span>
                <strong>
                  {selectedSip?.provider_name || selectedSip?.host || "Non sélectionnée"}
                </strong>
              </p>
              <p>
                <span>Touche DTMF</span>
                <strong>{form.dtmfKey}</strong>
              </p>
              <p>
                <span>Destination</span>
                <strong>{form.transferDestination || "Non renseignée"}</strong>
              </p>
              <p>
                <span>Appels simultanés</span>
                <strong>{form.maxConcurrentCalls}</strong>
              </p>
              <p>
                <span>Contacts</span>
                <strong>{contactCount}</strong>
              </p>
            </div>

            <div className="p1-warning">
              Avant lancement, le serveur devra vérifier les autorisations,
              les consentements enregistrés et les listes d'opposition. Les
              contacts sans consentement valide ne doivent pas être appelés.
            </div>
          </div>
        )}

        {error && step !== 6 && <div className="p1-error">{error}</div>}

        <div className="p1-wizard-actions">
          <button
            type="button"
            className="p1-secondary-button"
            onClick={() => {
              setError("");
              if (step > 0) {
                setStep((current) => current - 1);
              } else {
                onCancel?.();
              }
            }}
            disabled={loading}
          >
            <ArrowLeft size={17} />
            {step === 0 ? "Retour" : "Précédent"}
          </button>

          <button
            type="submit"
            className="p1-primary-button"
            disabled={loading || !canContinue()}
          >
            {loading ? (
              <>
                <Loader2 className="p1-spinner" size={18} />
                Création...
              </>
            ) : step === steps.length - 1 ? (
              <>
                <CheckCircle2 size={18} />
                Créer la campagne
              </>
            ) : (
              <>
                Suivant
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
