cd apps/client
npm install xlsx


import { useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Phone,
  Upload,
  Users,
  X,
} from "lucide-react";

type SipAccount = {
  id: number;
  provider_name: string;
  username: string;
  status?: string;
};

type VerifiedCli = {
  id: number;
  label: string;
  number: string;
};

type Country = {
  code: string;
  name: string;
  prefix: string;
};

type P1Contact = {
  phone: string;
};

export type P1CampaignData = {
  name: string;
  country: string;
  countryPrefix: string;
  cliId: number;
  sipAccountId: number;
  dtmfKey: string;
  transferDestination: string;
  maxConcurrentCalls: number;
  telegramGroupId: string;
  contacts: P1Contact[];
};

type Props = {
  sipAccounts: SipAccount[];
  verifiedClis: VerifiedCli[];
  onCreate: (data: P1CampaignData) => Promise<void>;
  onCancel?: () => void;
};

const countries: Country[] = [
  { code: "FR", name: "France", prefix: "33" },
  { code: "BE", name: "Belgique", prefix: "32" },
  { code: "CH", name: "Suisse", prefix: "41" },
  { code: "US", name: "États-Unis", prefix: "1" },
  { code: "GB", name: "Royaume-Uni", prefix: "44" },
  { code: "DE", name: "Allemagne", prefix: "49" },
  { code: "ES", name: "Espagne", prefix: "34" },
  { code: "IT", name: "Italie", prefix: "39" },
  { code: "NL", name: "Pays-Bas", prefix: "31" },
  { code: "LU", name: "Luxembourg", prefix: "352" },
  { code: "PT", name: "Portugal", prefix: "351" },
  { code: "CA", name: "Canada", prefix: "1" },
];

const steps = [
  { title: "Informations", emoji: "🚀" },
  { title: "Identité d’appel", emoji: "📞" },
  { title: "Connexion SIP", emoji: "🔌" },
  { title: "DTMF et transfert", emoji: "🎛️" },
  { title: "Appels simultanés", emoji: "⚡" },
  { title: "Telegram", emoji: "🤖" },
  { title: "Contacts et résumé", emoji: "📂" },
];

function normalizePhone(value: string, prefix: string): string | null {
  let phone = value.trim().replace(/[\s().-]/g, "");

  if (!phone) return null;

  if (phone.startsWith("00")) {
    phone = `+${phone.slice(2)}`;
  }

  if (phone.startsWith("+")) {
    phone = `+${phone.slice(1).replace(/\D/g, "")}`;
  } else {
    phone = phone.replace(/\D/g, "");

    if (phone.startsWith(prefix)) {
      phone = `+${phone}`;
    } else {
      phone = `+${prefix}${phone.replace(/^0+/, "")}`;
    }
  }

  const digits = phone.replace(/\D/g, "");

  if (digits.length < 7 || digits.length > 15) return null;

  return `+${digits}`;
}

function parseCsvLine(line: string, separator: string): string[] {
  const values: string[] = [];
  let current = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === separator && !insideQuotes) {
      values.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  values.push(current.trim());
  return values;
}

function detectPhoneColumn(headers: string[]): number {
  const accepted = [
    "number",
    "numéro",
    "numero",
    "phone",
    "mobile",
    "telephone",
    "téléphone",
    "tel",
  ];

  return headers.findIndex((header) =>
    accepted.includes(
      header.trim().toLowerCase().replace(/[_\s-]/g, ""),
    ),
  );
}

export default function P1Wizard({
  sipAccounts,
  verifiedClis,
  onCreate,
  onCancel,
}: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("FR");
  const [cliId, setCliId] = useState("");
  const [sipAccountId, setSipAccountId] = useState("");
  const [dtmfKey, setDtmfKey] = useState("1");
  const [transferDestination, setTransferDestination] = useState("");
  const [maxConcurrentCalls, setMaxConcurrentCalls] = useState(10);
  const [telegramGroupId, setTelegramGroupId] = useState("");
  const [manualNumbers, setManualNumbers] = useState("");
  const [contacts, setContacts] = useState<P1Contact[]>([]);
  const [fileName, setFileName] = useState("");
  const [invalidCount, setInvalidCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const country = countries.find((item) => item.code === countryCode)!;

  const selectedCli = verifiedClis.find(
    (item) => String(item.id) === cliId,
  );

  const selectedSip = sipAccounts.find(
    (item) => String(item.id) === sipAccountId,
  );

  const progress = ((step + 1) / steps.length) * 100;

  const contactCount = contacts.length;

  const manualPreview = useMemo(() => {
    return manualNumbers
      .split(/\r?\n/)
      .map((number) => number.trim())
      .filter(Boolean);
  }, [manualNumbers]);

  function importRows(rows: string[][], sourceName: string) {
    if (!rows.length) {
      setError("Le fichier ne contient aucune donnée.");
      return;
    }

    const headers = rows[0].map((value) =>
      String(value ?? "").trim(),
    );

    const phoneColumn = detectPhoneColumn(headers);

    const hasHeader = phoneColumn !== -1;
    const columnIndex = hasHeader ? phoneColumn : 0;
    const dataRows = hasHeader ? rows.slice(1) : rows;

    const rawNumbers = dataRows
      .map((row) => String(row[columnIndex] ?? "").trim())
      .filter(Boolean);

    const valid: P1Contact[] = [];
    const seen = new Set<string>();
    let invalid = 0;
    let duplicates = 0;

    for (const raw of rawNumbers) {
      const normalized = normalizePhone(raw, country.prefix);

      if (!normalized) {
        invalid++;
        continue;
      }

      if (seen.has(normalized)) {
        duplicates++;
        continue;
      }

      seen.add(normalized);
      valid.push({ phone: normalized });
    }

    setContacts(valid);
    setInvalidCount(invalid);
    setDuplicateCount(duplicates);
    setFileName(sourceName);
    setError("");
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");

    try {
      const extension = file.name.split(".").pop()?.toLowerCase();

      if (extension === "txt") {
        const content = await file.text();

        importRows(
          content
            .split(/\r?\n/)
            .map((line) => [line.trim()])
            .filter((row) => row[0]),
          file.name,
        );
      } else if (extension === "csv") {
        const content = await file.text();
        const firstLine = content.split(/\r?\n/)[0] ?? "";
        const separator = firstLine.includes(";")
          ? ";"
          : firstLine.includes("\t")
            ? "\t"
            : ",";

        const rows = content
          .split(/\r?\n/)
          .filter((line) => line.trim())
          .map((line) => parseCsvLine(line, separator));

        importRows(rows, file.name);
      } else if (extension === "xlsx" || extension === "xls") {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

        if (!firstSheet) {
          setError("Aucune feuille Excel trouvée.");
          return;
        }

        const rows = XLSX.utils.sheet_to_json<string[]>(firstSheet, {
          header: 1,
          raw: false,
          defval: "",
        });

        importRows(rows, file.name);
      } else {
        setError("Format non pris en charge. Utilise CSV, TXT ou XLSX.");
      }
    } catch {
      setError("Impossible de lire ce fichier. Vérifie son format.");
    }

    event.target.value = "";
  }

  function importManualNumbers() {
    const valid: P1Contact[] = [];
    const seen = new Set<string>();
    let invalid = 0;
    let duplicates = 0;

    for (const raw of manualPreview) {
      const normalized = normalizePhone(raw, country.prefix);

      if (!normalized) {
        invalid++;
        continue;
      }

      if (seen.has(normalized)) {
        duplicates++;
        continue;
      }

      seen.add(normalized);
      valid.push({ phone: normalized });
    }

    setContacts(valid);
    setInvalidCount(invalid);
    setDuplicateCount(duplicates);
    setFileName("Saisie manuelle");
    setError("");
  }

  function validateStep(): boolean {
    setError("");

    if (step === 0 && !name.trim()) {
      setError("Donne un nom à ta campagne.");
      return false;
    }

    if (step === 1 && !selectedCli) {
      setError("Sélectionne une identité d’appel vérifiée.");
      return false;
    }

    if (step === 2 && !selectedSip) {
      setError("Sélectionne un compte SIP disponible.");
      return false;
    }

    if (step === 3 && !transferDestination.trim()) {
      setError("Indique une destination de transfert.");
      return false;
    }

    if (step === 6 && contacts.length === 0) {
      setError("Ajoute au moins un contact valide.");
      return false;
    }

    return true;
  }

  function nextStep() {
    if (!validateStep()) return;
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  function previousStep() {
    setError("");
    setStep((current) => Math.max(current - 1, 0));
  }

  async function submitCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validateStep()) return;

    setLoading(true);
    setError("");

    try {
      await onCreate({
        name: name.trim(),
        country: country.name,
        countryPrefix: country.prefix,
        cliId: Number(cliId),
        sipAccountId: Number(sipAccountId),
        dtmfKey,
        transferDestination: transferDestination.trim(),
        maxConcurrentCalls,
        telegramGroupId: telegramGroupId.trim(),
        contacts,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "La création de la campagne a échoué.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="p1-wizard" onSubmit={submitCampaign}>
      <div className="p1-wizard-header">
        <div>
          <p className="eyebrow">FST-CALL · CAMPAGNES</p>
          <h2>🚀 Nouvelle campagne P1</h2>
          <p>Configure ta campagne étape par étape.</p>
        </div>

        {onCancel && (
          <button
            type="button"
            className="p1-close-button"
            onClick={onCancel}
            aria-label="Fermer"
          >
            <X size={19} />
          </button>
        )}
      </div>

      <div className="p1-progress">
        <div className="p1-progress-copy">
          <span>
            Étape {step + 1} sur {steps.length}
          </span>
          <strong>{Math.round(progress)}%</strong>
        </div>
        <div className="p1-progress-track">
          <div
            className="p1-progress-value"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="p1-step-list">
        {steps.map((item, index) => (
          <div
            key={item.title}
            className={`p1-step-indicator ${
              index === step ? "active" : ""
            } ${index < step ? "completed" : ""}`}
          >
            <span>
              {index < step ? <Check size={15} /> : item.emoji}
            </span>
            <small>{item.title}</small>
          </div>
        ))}
      </div>

      <div className="p1-step-content" key={step}>
        {step === 0 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">🚀</div>
            <h3>Informations de la campagne</h3>
            <p>Commençons par les informations principales.</p>

            <label htmlFor="p1-name">Nom de la campagne</label>
            <input
              id="p1-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex. Campagne France décembre"
              maxLength={100}
            />

            <label htmlFor="p1-country">Pays de destination</label>
            <select
              id="p1-country"
              value={countryCode}
              onChange={(event) => {
                setCountryCode(event.target.value);
                setContacts([]);
                setFileName("");
              }}
            >
              {countries.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} (+{item.prefix})
                </option>
              ))}
            </select>
          </section>
        )}

        {step === 1 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">📞</div>
            <h3>Identité d’appel</h3>
            <p>
              Choisis un numéro dont tu as vérifié la propriété et
              l'autorisation d'utilisation.
            </p>

            <label htmlFor="p1-cli">CLI vérifié</label>
            <select
              id="p1-cli"
              value={cliId}
              onChange={(event) => setCliId(event.target.value)}
            >
              <option value="">Choisir une identité d’appel</option>
              {verifiedClis.map((cli) => (
                <option key={cli.id} value={cli.id}>
                  {cli.label} — {cli.number}
                </option>
              ))}
            </select>

            {verifiedClis.length === 0 && (
              <div className="p1-notice">
                Aucun CLI vérifié n'est disponible sur ton compte.
                Contacte le support pour faire vérifier ton numéro.
              </div>
            )}

            {selectedCli && (
              <div className="p1-success-notice">
                <CheckCircle2 size={17} />
                Identité sélectionnée : {selectedCli.number}
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">🔌</div>
            <h3>Connexion SIP</h3>
            <p>Choisis la connexion SIP que tu souhaites utiliser.</p>

            <label htmlFor="p1-sip">Compte SIP</label>
            <select
              id="p1-sip"
              value={sipAccountId}
              onChange={(event) => setSipAccountId(event.target.value)}
            >
              <option value="">Choisir un compte SIP</option>
              {sipAccounts
                .filter((sip) => !sip.status || sip.status === "active")
                .map((sip) => (
                  <option key={sip.id} value={sip.id}>
                    {sip.provider_name} — {sip.username}
                  </option>
                ))}
            </select>

            {sipAccounts.length === 0 && (
              <div className="p1-notice">
                Aucun compte SIP disponible. Ajoute d'abord un compte SIP
                dans le menu Comptes SIP.
              </div>
            )}

            {selectedSip && (
              <div className="p1-success-notice">
                <CheckCircle2 size={17} />
                Connexion sélectionnée : {selectedSip.provider_name}
              </div>
            )}
          </section>
        )}

        {step === 3 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">🎛️</div>
            <h3>DTMF et transfert</h3>
            <p>
              Configure la touche utilisée par le destinataire pour
              demander un transfert.
            </p>

            <label htmlFor="p1-dtmf">Touche DTMF</label>
            <select
              id="p1-dtmf"
              value={dtmfKey}
              onChange={(event) => setDtmfKey(event.target.value)}
            >
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "*", "#"].map(
                (key) => (
                  <option key={key} value={key}>
                    Touche {key}
                  </option>
                ),
              )}
            </select>

            <label htmlFor="p1-transfer">
              Destination du transfert
            </label>
            <input
              id="p1-transfer"
              value={transferDestination}
              onChange={(event) =>
                setTransferDestination(event.target.value)
              }
              placeholder="SIP, extension PBX ou numéro autorisé"
            />

            <div className="p1-notice">
              Le transfert sera exécuté uniquement vers une destination
              configurée et autorisée sur ton installation.
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">⚡</div>
            <h3>Appels simultanés</h3>
            <p>
              Choisis une limite adaptée à ta licence et à la capacité
              réelle de ta connexion SIP.
            </p>

            <div className="p1-concurrency-grid">
              {[10, 25, 50, 100].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={
                    maxConcurrentCalls === count ? "selected" : ""
                  }
                  onClick={() => setMaxConcurrentCalls(count)}
                >
                  <strong>{count}</strong>
                  <span>simultanés</span>
                  {maxConcurrentCalls === count && (
                    <CheckCircle2 size={17} />
                  )}
                </button>
              ))}
            </div>

            <div className="p1-notice">
              La limite réellement appliquée sera celle autorisée par
              ta licence, ton compte SIP et les capacités du fournisseur.
            </div>
          </section>
        )}

        {step === 5 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">🤖</div>
            <h3>Notifications Telegram</h3>
            <p>
              Reçois les événements de ta campagne dans ton groupe
              Telegram.
            </p>

            <label htmlFor="p1-group">Telegram Group ID</label>
            <input
              id="p1-group"
              value={telegramGroupId}
              onChange={(event) => setTelegramGroupId(event.target.value)}
              placeholder="Ex. -1001234567890"
            />

            <div className="p1-notice">
              Ajoute d'abord le bot Telegram FST-CALL à ton groupe et
              autorise-le à envoyer des messages. L'enregistrement de
              l'identifiant ne vérifie pas à lui seul les permissions
              du bot.
            </div>
          </section>
        )}

        {step === 6 && (
          <section className="p1-step-panel">
            <div className="p1-step-icon">📂</div>
            <h3>Ajouter les contacts</h3>
            <p>
              Importe un fichier ou saisis un numéro par ligne.
              Préfixe sélectionné : +{country.prefix}.
            </p>

            <label className="p1-upload-box">
              <Upload size={25} />
              <strong>Importer un fichier</strong>
              <span>CSV, TXT, XLSX ou XLS</span>
              <input
                type="file"
                accept=".csv,.txt,.xlsx,.xls"
                onChange={handleFile}
                hidden
              />
            </label>

            {fileName && (
              <div className="p1-file-info">
                <FileSpreadsheet size={18} />
                <span>{fileName}</span>
                <strong>{contacts.length} contacts valides</strong>
              </div>
            )}

            <div className="p1-divider">
              <span>OU SAISIE MANUELLE</span>
            </div>

            <label htmlFor="p1-manual">Un numéro par ligne</label>
            <textarea
              id="p1-manual"
              rows={5}
              value={manualNumbers}
              onChange={(event) => setManualNumbers(event.target.value)}
              placeholder={"0612345678\n33612345678\n+33612345678"}
            />

            <button
              type="button"
              className="p1-secondary-button"
              onClick={importManualNumbers}
            >
              <Users size={16} />
              Valider les numéros saisis
            </button>

            <div className="p1-contact-summary">
              <div>
                <strong>{contacts.length}</strong>
                <span>Numéros valides</span>
              </div>
              <div>
                <strong>{invalidCount}</strong>
                <span>Invalides</span>
              </div>
              <div>
                <strong>{duplicateCount}</strong>
                <span>Doublons</span>
              </div>
            </div>

            {contacts.length > 0 && (
              <div className="p1-contact-preview">
                <strong>👀 Aperçu des contacts</strong>
                {contacts.slice(0, 8).map((contact, index) => (
                  <div key={`${contact.phone}-${index}`}>
                    <Phone size={13} />
                    {contact.phone}
                  </div>
                ))}
                {contacts.length > 8 && (
                  <small>
                    Et {contacts.length - 8} autres numéros…
                  </small>
                )}
              </div>
            )}

            <div className="p1-notice">
              Les numéros devront être vérifiés côté serveur : seuls
              les contacts ayant un consentement valable et non
              désinscrits pourront être éligibles à une campagne.
            </div>

            <div className="p1-review">
              <h4>🧾 Récapitulatif</h4>
              <p><span>Campagne</span><strong>{name || "—"}</strong></p>
              <p><span>Pays</span><strong>{country.name}</strong></p>
              <p><span>CLI</span><strong>{selectedCli?.number || "—"}</strong></p>
              <p><span>SIP</span><strong>{selectedSip?.provider_name || "—"}</strong></p>
              <p><span>DTMF</span><strong>{dtmfKey}</strong></p>
              <p><span>Transfert</span><strong>{transferDestination || "—"}</strong></p>
              <p><span>Simultanés demandés</span><strong>{maxConcurrentCalls}</strong></p>
              <p><span>Contacts importés</span><strong>{contacts.length}</strong></p>
            </div>
          </section>
        )}
      </div>

      {error && (
        <div className="p1-error" role="alert">
          {error}
        </div>
      )}

      <div className="p1-navigation">
        <button
          type="button"
          className="p1-secondary-button"
          onClick={step === 0 ? onCancel : previousStep}
          disabled={loading}
        >
          <ArrowLeft size={16} />
          {step === 0 ? "Annuler" : "Précédent"}
        </button>

        {step < steps.length - 1 ? (
          <button
            type="button"
            className="primary-button"
            onClick={nextStep}
          >
            Suivant
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="submit"
            className="primary-button"
            disabled={loading || contacts.length === 0}
          >
            {loading ? (
              <>
                <Loader2 size={17} className="p1-spinner" />
                Création…
              </>
            ) : (
              <>
                <CheckCircle2 size={17} />
                Créer la campagne
              </>
            )}
          </button>
        )}
      </div>
    </form>
  );
}
