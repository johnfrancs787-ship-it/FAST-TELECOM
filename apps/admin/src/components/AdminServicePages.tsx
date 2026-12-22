
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bot,
  CreditCard,
  Globe,
  Phone,
  RadioTower,
  Settings,
  ClipboardList,
  RefreshCw,
  Search,
  AlertCircle,
} from "lucide-react";

import type { AdminPage } from "./AdminNavigation";

type Props = {
  page: AdminPage;
  token: string | null;
};

type SipAccount = {
  id: number;
  user_id: number;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  telegram_id: string;
  provider_name: string;
  host: string;
  port: number;
  protocol: string;
  sip_username: string;
  status: string;
  created_at: string;
  updated_at: string | null;
};

type Campaign = {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  campaign_type: string;
  status: string;
  total_contacts: number;
  total_calls: number;
  answered_calls: number;
  failed_calls: number;
  pressed_one_calls: number;
  max_concurrent_calls: number;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string | null;
  client_username: string | null;
  client_first_name: string | null;
  client_last_name: string | null;
  client_telegram_id: string;
  sip_provider: string | null;
};

type ServiceConfig = {
  title: string;
  description: string;
  icon: typeof Phone;
  sections: string[];
};

const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const servicePages: Record<
  Exclude<AdminPage, "overview" | "clients" | "tickets">,
  ServiceConfig
> = {
  sip: {
    title: "Gestion des comptes SIP",
    description: "Fournisseurs, comptes clients et état des connexions.",
    icon: Phone,
    sections: [],
  },
  campaigns: {
    title: "Gestion des campagnes",
    description: "Supervision des campagnes et suivi des appels autorisés.",
    icon: RadioTower,
    sections: [
      "Toutes les campagnes",
      "Campagnes en cours",
      "Historique des appels",
      "Résultats et statistiques",
    ],
  },
  p1: {
    title: "Gestion Press 1",
    description: "Configuration et supervision des campagnes avec consentement.",
    icon: Activity,
    sections: [
      "Campagnes Press 1",
      "Résultats des touches",
      "Transferts autorisés",
      "Configuration des messages",
    ],
  },
  did: {
    title: "Gestion des numéros DID",
    description: "Catalogue, commandes, attribution et suivi des numéros.",
    icon: Globe,
    sections: [
      "Catalogue des numéros",
      "Commandes clients",
      "Numéros attribués",
      "Fournisseurs DID",
    ],
  },
  finances: {
    title: "Gestion financière",
    description: "Suivi des paiements et opérations des comptes clients.",
    icon: CreditCard,
    sections: [
      "Transactions",
      "Paiements crypto",
      "Dépôts clients",
      "Historique financier",
    ],
  },
  bot: {
    title: "Gestion du bot Telegram",
    description: "Supervision du bot et de ses connexions.",
    icon: Bot,
    sections: [
      "État du bot",
      "Commandes Telegram",
      "Notifications",
      "Configuration",
    ],
  },
  settings: {
    title: "Paramètres",
    description: "Configuration générale et sécurité de la plateforme.",
    icon: Settings,
    sections: [
      "Configuration générale",
      "Sécurité et accès",
      "Services connectés",
      "Paramètres de notification",
    ],
  },
  logs: {
    title: "Journal d'activité",
    description: "Traçabilité des actions administratives et événements système.",
    icon: ClipboardList,
    sections: [
      "Actions administratives",
      "Événements API",
      "Erreurs système",
      "Historique de sécurité",
    ],
  },
};

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    active: "Actif",
    registered: "Enregistré",
    connected: "Connecté",
    online: "En ligne",
    inactive: "Inactif",
    disconnected: "Déconnecté",
    not_tested: "Non testé",
    error: "Erreur",
    failed: "Échec",
    pending: "En attente",
  };

  return labels[status.toLowerCase()] || status || "Inconnu";
}

export default function AdminServicePages({ page, token }: Props) {
  const [accounts, setAccounts] = useState<SipAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignTotal, setCampaignTotal] = useState(0);
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [campaignError, setCampaignError] = useState("");
  const [campaignSearch, setCampaignSearch] = useState("");
  const [campaignRefreshVersion, setCampaignRefreshVersion] = useState(0);

  useEffect(() => {
    if (page !== "sip" || !token) return;

    let active = true;

    async function loadSipAccounts() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${apiBase}/api/admin/sip`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

  useEffect(() => {
    if (page !== "campaigns" || !token) return;

    let active = true;

    const loadCampaigns = async () => {
    setCampaignLoading(true);
    setCampaignError("");

    try {
      const response = await fetch(
        `${apiBase}/api/admin/campaigns`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erreur de chargement");
      }

      if (active) {
        setCampaigns(data.campaigns || []);
        setCampaignTotal(data.total || 0);
      }
    } catch (error) {
      if (active) {
        setCampaignError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les campagnes"
        );
      }
    } finally {
      if (active) setCampaignLoading(false);
    }
  };

  loadCampaigns();

  return () => {
    active = false;
  };
}, [page, token, campaignRefreshVersion]);

  loadCampaigns();

  return () => {
    active = false;
  };
}, [page, token, campaignRefreshVersion]);

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Impossible de charger les comptes SIP.");
        }

        if (active) {
          setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
          setTotal(Number(data.total) || 0);
        }
      } catch (failure) {
        if (active) {
          setError(
            failure instanceof Error
              ? failure.message
              : "Erreur lors du chargement des comptes SIP."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSipAccounts();

    return () => {
      active = false;
    };
  }, [page, token, refreshVersion]);

  const filteredAccounts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return accounts;

    return accounts.filter((account) =>
      [
        account.provider_name,
        account.host,
        account.sip_username,
        account.username,
        account.first_name,
        account.last_name,
        account.telegram_id,
        account.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [accounts, search]);

  if (
    page === "overview" ||
    page === "clients" ||
    page === "tickets"
  ) {
    return null;
  }

  const config = servicePages[page];
  const Icon = config.icon;

  return (
    <section className="admin-panel admin-service-page">
      <div className="admin-panel-heading">
        <div>
          <span className="admin-eyebrow">FST-CALL / ADMINISTRATION</span>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>

        <span className="admin-service-icon">
          <Icon size={24} />
        </span>
      </div>

      {page === "sip" ? (
        <>
          <div className="admin-service-toolbar">
            <div>
              <strong>{total} compte(s) SIP</strong>
              <p>Comptes enregistrés par les clients.</p>
            </div>

            <button
              type="button"
              className="admin-button secondary"
              disabled={loading}
              onClick={() => setRefreshVersion((value) => value + 1)}
            >
              <RefreshCw size={16} />
              {loading ? "Chargement…" : "Actualiser"}
            </button>
          </div>

          <label className="client-search sip-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher fournisseur, client, serveur..."
            />
          </label>

          {error && (
            <div className="admin-alert error" role="alert">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {loading && (
            <div className="subtle-loading">Chargement des comptes SIP…</div>
          )}

          {!loading && !error && filteredAccounts.length === 0 && (
            <div className="empty-admin-state">
              {accounts.length
                ? "Aucun compte ne correspond à cette recherche."
                : "Aucun compte SIP enregistré pour le moment."}
            </div>
          )}

          {filteredAccounts.length > 0 && (
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Fournisseur</th>
                    <th>Identifiant SIP</th>
                    <th>Serveur</th>
                    <th>Port</th>
                    <th>Protocole</th>
                    <th>Statut</th>
                    <th>Créé le</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAccounts.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <strong>
                          {account.first_name ||
                            account.username ||
                            `Client #${account.user_id}`}
                        </strong>
                        <small className="sip-client-id">
                          {account.telegram_id}
                        </small>
                      </td>

                      <td>{account.provider_name}</td>
                      <td className="mono">{account.sip_username}</td>
                      <td className="mono">{account.host}</td>
                      <td>{account.port}</td>
                      <td>{account.protocol}</td>
                      <td>
                        <span className={`sip-status ${account.status}`}>
                          {statusLabel(account.status)}
                        </span>
                      </td>
                      <td>{formatDate(account.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="admin-service-grid">
            {config.sections.map((section) => (
              <article className="admin-service-card" key={section}>
                <div className="admin-service-card-icon">
                  <Icon size={18} />
                </div>
                <strong>{section}</strong>
              </article>
            ))}
          </div>

          <div className="admin-service-notice">
            <Activity size={17} />
            <div>
              <strong>Module à raccorder</strong>
              <p>
                Cette rubrique sera activée après vérification et raccordement
                de ses routes API administrateur.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
