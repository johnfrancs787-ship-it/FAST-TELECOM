
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  FileText,
  Headphones,
  House,
  KeyRound,
  Mail,
  Menu,
  MessageSquareText,
  Network,
  Phone,
  PhoneCall,
  Plus,
  Radio,
  ShieldCheck,
  UserRound,
  Users,
  Wifi,
  X,
  Globe2,
  type LucideIcon,
} from "lucide-react";

type Page =
  | "home" | "profile" | "licenses" | "history" | "stats"
  | "agents" | "services" | "support"
  | "campaigns" | "p1" | "sip" | "did";

type ConnectionState = "loading" | "connected" | "preview" | "error";

type Profile = {
  username: string | null;
  firstName: string | null;
  role: string;
  language: string;
};

type Balances = { main: string; sms: string; phone: string };
type License = { license_type: string; status: string; expires_at: string | null };
type Account = { profile: Profile; balances: Balances; licenses: License[] };

type Transaction = {
  amount: string;
  currency: string;
  type: string;
  status: string;
  created_at: string;
};

type Ticket = {
  id: number;
  subject: string;
  message: string;
  status: string;
  created_at: string;
};

type AccountStats = {
  transaction_count: number;
  confirmed_transactions: number;
  confirmed_deposits: string;
  active_licenses: number;
  total_tickets: number;
  open_tickets: number;
};

type Agent = { first_name: string | null; username: string | null };
type MenuItem = { id: Page; icon: LucideIcon; label: string };

const menuGroups: { title: string; items: MenuItem[] }[] = [
  {
    title: "Pilotage",
    items: [{ id: "home", icon: House, label: "Tableau de bord" }],
  },
  {
    title: "Communication",
    items: [
      { id: "campaigns", icon: PhoneCall, label: "Campagnes" },
      { id: "p1", icon: Radio, label: "Campagnes P1" },
    ],
  },
  {
    title: "Infrastructure",
    items: [
      { id: "sip", icon: Network, label: "Comptes SIP" },
      { id: "did", icon: Globe2, label: "Numéros DID" },
    ],
  },
  {
    title: "Compte",
    items: [
      { id: "profile", icon: UserRound, label: "Profil" },
      { id: "history", icon: Activity, label: "Historique" },
      { id: "stats", icon: BarChart3, label: "Statistiques" },
    ],
  },
  {
    title: "Abonnement",
    items: [{ id: "licenses", icon: KeyRound, label: "Licences" }],
  },
  {
    title: "Services",
    items: [
      { id: "services", icon: Radio, label: "Nos services" },
      { id: "agents", icon: Users, label: "Agents support" },
    ],
  },
  {
    title: "Assistance",
    items: [{ id: "support", icon: Headphones, label: "Tickets support" }],
  },
];

const pageTitles: Record<Page, string> = {
  home: "Tableau de bord",
  profile: "Mon profil",
  licenses: "Mes licences",
  history: "Historique",
  stats: "Statistiques",
  agents: "Agents support",
  services: "Nos services",
  support: "Support",
  campaigns: "Campagnes",
  p1: "Campagnes P1",
  sip: "Comptes SIP",
  did: "Numéros DID",
};

const allPages: Page[] = [
  "home", "profile", "licenses", "history", "stats",
  "agents", "services", "support", "campaigns", "p1", "sip", "did",
];

const previewAccount: Account = {
  profile: { username: "aperçu", firstName: "Client", role: "client", language: "fr" },
  balances: { main: "0", sms: "0", phone: "0" },
  licenses: [],
};

const previewStats: AccountStats = {
  transaction_count: 0,
  confirmed_transactions: 0,
  confirmed_deposits: "0",
  active_licenses: 0,
  total_tickets: 0,
  open_tickets: 0,
};

const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function formatMoney(value: string, currency = "EUR") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";

  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount) + ` ${currency === "EUR" ? "€" : currency}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date indisponible"
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function titleCase(value: string) {
  return value.length
    ? value[0].toLocaleUpperCase("fr-FR") + value.slice(1)
    : value;
}

function Brand() {
  return (
    <div className="brand">
      <img className="brand-logo" src="/fst-call-logo.svg" alt="" />
      <span className="brand-name">
        <strong>FST-CALL</strong>
        <small>COMMUNICATIONS</small>
      </span>
    </div>
  );
}

function AnimatedEmoji({
  children,
  motion = "float",
}: {
  children: string;
  motion?: "float" | "bounce" | "pulse";
}) {
  return (
    <span className={`emoji-motion ${motion}`} role="img" aria-label={children}>
      {children}
    </span>
  );
}

function Sidebar({
  page,
  profile,
  open,
  onNavigate,
  onClose,
}: {
  page: Page;
  profile: Profile;
  open: boolean;
  onNavigate: (page: Page) => void;
  onClose: () => void;
}) {
  return (
    <aside className={`sidebar${open ? " open" : ""}`}>
      <div className="sidebar-heading">
        <Brand />
        <button
          className="icon-button sidebar-close"
          aria-label="Fermer le menu"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Navigation principale">
        {menuGroups.map((group) => (
          <div className="nav-group" key={group.title}>
            <p className="nav-group-title">{group.title}</p>

            {group.items.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  className={`side-link${page === item.id ? " selected" : ""}`}
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  aria-current={page === item.id ? "page" : undefined}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {page === item.id && <span className="active-indicator" />}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="language-select" aria-label="Langue : français">
          <span aria-hidden="true">🇫🇷</span>
          <span>Français</span>
          <ChevronDown size={16} />
        </div>

        <div className="sidebar-user">
          <span className="avatar">
            {(profile.firstName || profile.username || "F").slice(0, 1).toUpperCase()}
          </span>
          <span className="sidebar-user-copy">
            <strong>
              {profile.username ? `@${profile.username}` : profile.firstName || "Compte client"}
            </strong>
            <small>{titleCase(profile.role)}</small>
          </span>
          <span className="user-online-dot" aria-label="Connecté" />
        </div>
      </div>
    </aside>
  );
}

function BalanceCard({
  label,
  value,
  icon: Icon,
  emoji,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  emoji: string;
}) {
  return (
    <article className="balance-card">
      <div className="balance-card-top">
        <span className="balance-icon">
          <AnimatedEmoji motion="pulse">{emoji}</AnimatedEmoji>
          <Icon className="balance-lucide" size={16} />
        </span>
        <span className="balance-label">{label}</span>
        <ChevronDown className="balance-chevron" size={17} />
      </div>
      <strong>{formatMoney(value)}</strong>
      <small><span className="balance-dot" /> Solde disponible</small>
    </article>
  );
}

function HomePage({
  account,
  transactions,
  stats,
  agents,
  connection,
  onNavigate,
}: {
  account: Account;
  transactions: Transaction[];
  stats: AccountStats;
  agents: Agent[];
  connection: ConnectionState;
  onNavigate: (page: Page) => void;
}) {
  const name = account.profile.firstName || account.profile.username || "Client";
  const latest = transactions[0];

  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">TON ESPACE</p>
          <h1>Bonjour, {name} <AnimatedEmoji motion="bounce">👋</AnimatedEmoji></h1>
          <p className="subheading">
            Bienvenue dans ton espace FST-CALL. Consulte tes soldes, tes services et l’activité de ton compte.
          </p>
        </div>
        <div className={`account-status${connection === "connected" ? "" : " preview-status"}`}>
          <span />
          {connection === "connected"
            ? "Compte connecté"
            : connection === "error"
              ? "Connexion impossible"
              : "Mode aperçu"}
        </div>
      </section>

      <section className="balance-section">
        <div className="section-heading">
          <div><p className="eyebrow">PORTEFEUILLE</p><h2>Soldes disponibles</h2></div>
          <button className="text-button" onClick={() => onNavigate("support")}>
            <CreditCard size={17} /> Demander un rechargement
          </button>
        </div>

        <div className="balance-grid">
          <BalanceCard label="Solde principal" value={account.balances.main} icon={CreditCard} emoji="💰" />
          <BalanceCard label="Solde messagerie" value={account.balances.sms} icon={MessageSquareText} emoji="📨" />
          <BalanceCard label="Solde téléphonie" value={account.balances.phone} icon={Phone} emoji="☎️" />
        </div>
      </section>

      <section className="activity-section">
        <div className="section-heading">
          <div><p className="eyebrow">VUE D’ENSEMBLE</p><h2>Activité du compte</h2></div>
          <button className="text-button" onClick={() => onNavigate("stats")}>
            Voir les statistiques <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="activity-grid">
          <article className="activity-card">
            <span className="activity-icon yellow"><KeyRound size={20} /></span>
            <span className="activity-label">Licences actives</span>
            <strong>{stats.active_licenses}</strong>
            <small>{stats.active_licenses ? "Accès disponible" : "Aucune licence active"}</small>
          </article>

          <article className="activity-card">
            <span className="activity-icon green"><ArrowDownLeft size={20} /></span>
            <span className="activity-label">Dernière transaction</span>
            <strong>{latest ? formatMoney(latest.amount, latest.currency) : "—"}</strong>
            <small>{latest ? formatDate(latest.created_at) : "Aucune transaction récente"}</small>
          </article>

          <article className="activity-card">
            <span className="activity-icon purple"><FileText size={20} /></span>
            <span className="activity-label">Transactions</span>
            <strong>{stats.transaction_count}</strong>
            <small>Sur les 50 dernières opérations</small>
          </article>

          <article className="activity-card">
            <span className="activity-icon green"><Headphones size={20} /></span>
            <span className="activity-label">Tickets ouverts</span>
            <strong>{stats.open_tickets}</strong>
            <small>{agents.length} profil(s) support actif(s)</small>
          </article>
        </div>
      </section>

      <section className="quick-services">
        <div className="section-heading">
          <div><p className="eyebrow">ACCÈS RAPIDE</p><h2>Votre espace</h2></div>
          <button className="text-button" onClick={() => onNavigate("services")}>
            Tous les services <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="quick-grid">
          <button className="quick-card" onClick={() => onNavigate("campaigns")}>
            <span className="quick-icon"><PhoneCall size={21} /></span>
            <span><strong>Campagnes</strong><small>Suivre vos campagnes de communication</small></span>
            <ArrowUpRight size={17} />
          </button>

          <button className="quick-card" onClick={() => onNavigate("sip")}>
            <span className="quick-icon"><Network size={21} /></span>
            <span><strong>Comptes SIP</strong><small>Gérer vos fournisseurs téléphoniques</small></span>
            <ArrowUpRight size={17} />
          </button>

          <button className="quick-card" onClick={() => onNavigate("support")}>
            <span className="quick-icon"><Headphones size={21} /></span>
            <span><strong>Assistance client</strong><small>Créer ou suivre une demande</small></span>
            <ArrowUpRight size={17} />
          </button>
        </div>
      </section>
    </>
  );
}

function ProfilePage({
  account,
  onNavigate,
}: {
  account: Account;
  onNavigate: (page: Page) => void;
}) {
  const { profile, balances } = account;

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><UserRound size={20} /></span>
          <div><h2>Compte</h2><p>Informations de votre espace client</p></div>
        </div>

        <div className="profile-fields">
          <div className="profile-field"><span>Nom d’utilisateur</span><strong>{profile.username ? `@${profile.username}` : profile.firstName || "Non renseigné"}</strong></div>
          <div className="profile-field"><span>Rôle</span><strong>{titleCase(profile.role)}</strong></div>
          <div className="profile-field"><span>Langue</span><strong>{profile.language.toUpperCase()}</strong></div>
          <div className="profile-field"><span>Statut du compte</span><strong className="verified"><Check size={16} /> Actif</strong></div>
        </div>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><CreditCard size={20} /></span>
          <div><h2>Soldes</h2><p>Montants disponibles sur votre compte</p></div>
        </div>

        <div className="profile-fields">
          <div className="profile-field"><span>Principal</span><strong>{formatMoney(balances.main)}</strong></div>
          <div className="profile-field"><span>Messagerie</span><strong>{formatMoney(balances.sms)}</strong></div>
          <div className="profile-field"><span>Téléphonie</span><strong>{formatMoney(balances.phone)}</strong></div>
        </div>

        <button className="primary-button profile-action" onClick={() => onNavigate("support")}>
          Demander un rechargement <ArrowUpRight size={17} />
        </button>
      </section>
    </div>
  );
}

function LicenseRow({ license }: { license: License }) {
  const active = license.status.toLowerCase() === "active";

  return (
    <div className="license-row">
      <span className={`license-status-dot${active ? " active" : ""}`} />
      <KeyRound size={20} />
      <span className="license-copy">
        <strong>{titleCase(license.license_type.replace(/_/g, " "))}</strong>
        <small>
          {titleCase(license.status)}
          {license.expires_at ? ` · Expire le ${formatDate(license.expires_at)}` : ""}
        </small>
      </span>
    </div>
  );
}

function LicensesPage({
  licenses,
  onNavigate,
}: {
  licenses: License[];
  onNavigate: (page: Page) => void;
}) {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><KeyRound size={20} /></span>
          <div><h2>Vos licences</h2><p>État des licences associées à votre compte.</p></div>
        </div>

        {licenses.length
          ? licenses.map((license, index) => (
              <LicenseRow key={`${license.license_type}-${license.status}-${index}`} license={license} />
            ))
          : <p className="empty-state">Aucune licence n’est enregistrée sur ce compte.</p>}

        <div className="info-banner">
          <CircleHelp size={18} />
          <span>Pour en savoir plus sur une licence ou un rechargement, ouvrez un ticket support.</span>
        </div>

        <button className="primary-button profile-action" onClick={() => onNavigate("support")}>
          Contacter le support <ArrowUpRight size={17} />
        </button>
      </section>
    </div>
  );
}

function HistoryPage({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Activity size={20} /></span>
          <div><h2>Historique des transactions</h2><p>Vos 50 dernières opérations.</p></div>
        </div>

        {transactions.length ? (
          <div className="transaction-list">
            {transactions.map((transaction, index) => (
              <article className="transaction-row" key={`${transaction.created_at}-${index}`}>
                <span className="transaction-icon"><ArrowDownLeft size={19} /></span>
                <span className="transaction-copy">
                  <strong>{titleCase(transaction.type)}</strong>
                  <small>{formatDate(transaction.created_at)} · {titleCase(transaction.status)}</small>
                </span>
                <strong className="transaction-amount">
                  {formatMoney(transaction.amount, transaction.currency)}
                </strong>
              </article>
            ))}
          </div>
        ) : <p className="empty-state">Aucune transaction à afficher pour le moment.</p>}
      </section>
    </div>
  );
}

function StatisticsPage({
  account,
  stats,
  onNavigate,
}: {
  account: Account;
  stats: AccountStats;
  onNavigate: (page: Page) => void;
}) {
  const cards = [
    { label: "Transactions", value: String(stats.transaction_count), note: "Opérations enregistrées", icon: Activity },
    { label: "Confirmées", value: String(stats.confirmed_transactions), note: "Transactions réussies", icon: Check },
    { label: "Rechargements confirmés", value: formatMoney(stats.confirmed_deposits), note: "Total crédité sur le compte", icon: CreditCard },
    { label: "Licences actives", value: String(stats.active_licenses), note: "Licences actuellement actives", icon: KeyRound },
    { label: "Tickets support", value: String(stats.total_tickets), note: `${stats.open_tickets} demande(s) ouverte(s)`, icon: Headphones },
    { label: "Solde principal", value: formatMoney(account.balances.main), note: "Disponible", icon: BarChart3 },
  ];

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><BarChart3 size={20} /></span>
          <div><h2>Statistiques du compte</h2><p>Un aperçu de tes soldes et de l’activité enregistrée.</p></div>
        </div>

        <div className="statistics-grid">
          {cards.map(({ label, value, note, icon: Icon }, index) => (
            <article className="statistics-card" key={label}>
              <span className={`statistics-icon tone-${index % 4}`}><Icon size={19} /></span>
              <span className="statistics-label">{label}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </article>
          ))}
        </div>

        <button className="primary-button profile-action" onClick={() => onNavigate("history")}>
          Consulter l’historique <ArrowUpRight size={17} />
        </button>
      </section>
    </div>
  );
}

function AgentsPage({
  agents,
  onNavigate,
}: {
  agents: Agent[];
  onNavigate: (page: Page) => void;
}) {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Users size={20} /></span>
          <div><h2>Équipe support</h2><p>Les agents de l’équipe qui peuvent t’aider avec ton compte.</p></div>
        </div>

        {agents.length ? (
          <div className="agents-grid">
            {agents.map((agent, index) => {
              const label = agent.first_name || (agent.username ? `@${agent.username}` : `Agent ${index + 1}`);

              return (
                <article className="agent-card" key={`${agent.username || label}-${index}`}>
                  <span className="agent-avatar">{label.slice(0, 1).toUpperCase()}</span>
                  <span className="agent-copy">
                    <strong>{label}</strong>
                    <small><span className="agent-status-dot" /> Équipe support FST-CALL</small>
                  </span>
                  <Headphones className="agent-headset" size={20} />
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-agents">
            <span className="empty-agent-icon"><AnimatedEmoji>🎧</AnimatedEmoji></span>
            <strong>L’équipe support est là pour t’aider</strong>
            <p>Aucun profil d’agent n’est affiché pour le moment. Envoie-nous un ticket et l’équipe te répondra.</p>
            <button className="primary-button" onClick={() => onNavigate("support")}>
              Contacter le support <ArrowUpRight size={17} />
            </button>
          </div>
        )}

        {agents.length > 0 && (
          <button className="primary-button profile-action" onClick={() => onNavigate("support")}>
            Contacter le support <ArrowUpRight size={17} />
          </button>
        )}
      </section>
    </div>
  );
}

function ServicesPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const services = [
    {
      icon: MessageSquareText,
      title: "SMS professionnels",
      description: "Messagerie transactionnelle pour des destinataires ayant consenti à recevoir vos communications.",
      tag: "MESSAGERIE",
      page: "licenses" as Page,
    },
    {
      icon: Mail,
      title: "E-mails professionnels",
      description: "Options de messagerie pour vos communications légitimes et conformes.",
      tag: "MESSAGERIE",
      page: "licenses" as Page,
    },
    {
      icon: Phone,
      title: "Lignes professionnelles",
      description: "Solutions de téléphonie utilisant des numéros et identités vérifiés.",
      tag: "TÉLÉPHONIE",
      page: "sip" as Page,
    },
    {
      icon: Radio,
      title: "Numéros DID",
      description: "Gestion de lignes entrantes, selon les disponibilités et règles locales.",
      tag: "TÉLÉPHONIE",
      page: "did" as Page,
    },
  ];

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Radio size={20} /></span>
          <div><h2>Services FST-CALL</h2><p>Choisissez une catégorie pour consulter les options de votre compte.</p></div>
        </div>

        <div className="services-grid">
          {services.map(({ icon: Icon, title, description, tag, page }) => (
            <article className="service-card" key={title}>
              <span className="service-icon"><Icon size={21} /></span>
              <span className="service-tag">{tag}</span>
              <h3>{title}</h3>
              <p>{description}</p>
              <button onClick={() => onNavigate(page)}>
                Consulter <ArrowUpRight size={16} />
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function SupportPage({
  tickets,
  token,
  preview,
  onTicketCreated,
}: {
  tickets: Ticket[];
  token: string | null;
  preview: boolean;
  onTicketCreated: (ticket: Ticket) => void;
}) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!token || preview) {
      setError("Ouvrez la Mini App depuis le bot Telegram pour créer un ticket.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${apiBase}/api/account/tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ subject, message }),
      });

      const data = await response.json() as { ticket?: Ticket; error?: string };

      if (!response.ok || !data.ticket) {
        throw new Error(data.error || "Impossible de créer le ticket.");
      }

      onTicketCreated(data.ticket);
      setSubject("");
      setMessage("");
      setSuccess("Votre demande a bien été envoyée à l’équipe support.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Erreur lors de l’envoi du ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Headphones size={20} /></span>
          <div><h2>Créer un ticket</h2><p>Notre équipe vous répondra au sujet de votre compte ou de vos services.</p></div>
        </div>

        {preview && (
          <p className="inline-notice">
            Mode aperçu : connectez-vous depuis le bot Telegram pour envoyer une demande réelle.
          </p>
        )}

        <form className="ticket-form" onSubmit={submitTicket}>
          <label htmlFor="ticket-subject">Sujet</label>
          <input
            id="ticket-subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            minLength={3}
            maxLength={150}
            required
            placeholder="Ex. Question sur mon solde"
          />

          <label htmlFor="ticket-message">Votre message</label>
          <textarea
            id="ticket-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            minLength={10}
            maxLength={5000}
            required
            rows={5}
            placeholder="Décrivez votre demande..."
          />

          {error && <p className="form-message error" role="alert">{error}</p>}
          {success && <p className="form-message success" role="status">{success}</p>}

          <button className="primary-button" disabled={submitting || preview}>
            {submitting ? "Envoi..." : "Envoyer la demande"} <ArrowUpRight size={17} />
          </button>
        </form>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><FileText size={20} /></span>
          <div><h2>Mes demandes</h2><p>Suivi de vos derniers tickets support.</p></div>
        </div>

        {tickets.length ? tickets.map((ticket) => (
          <article className="ticket-row" key={ticket.id}>
            <span className="ticket-state-dot" />
            <span className="ticket-copy">
              <strong>{ticket.subject}</strong>
              <small>{formatDate(ticket.created_at)} · {titleCase(ticket.status)}</small>
              <p>{ticket.message}</p>
            </span>
          </article>
        )) : <p className="empty-state">Aucun ticket support pour le moment.</p>}
      </section>
    </div>
  );
}

function CampaignsPage() {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><PhoneCall size={20} /></span>
          <div>
            <h2>Campagnes de communication</h2>
            <p>Suivez vos campagnes et vos appels en temps réel.</p>
          </div>
        </div>

        <div className="module-grid">
          <article className="module-card">
            <AnimatedEmoji>📡</AnimatedEmoji>
            <h3>Campagnes en cours</h3>
            <strong>0</strong>
            <p>Les campagnes actives apparaîtront ici lorsque votre fournisseur sera connecté.</p>
          </article>

          <article className="module-card">
            <AnimatedEmoji>📞</AnimatedEmoji>
            <h3>Appels en direct</h3>
            <strong>0</strong>
            <p>Suivi des appels, statuts et durées en temps réel.</p>
          </article>

          <article className="module-card">
            <AnimatedEmoji>✅</AnimatedEmoji>
            <h3>Appels terminés</h3>
            <strong>0</strong>
            <p>Consultez les résultats des campagnes terminées.</p>
          </article>

          <article className="module-card">
            <AnimatedEmoji>💰</AnimatedEmoji>
            <h3>Coût des appels</h3>
            <strong>—</strong>
            <p>Les coûts seront calculés à partir des données réelles du fournisseur.</p>
          </article>
        </div>

        <div className="module-notice">
          <ShieldCheck size={18} />
          Les données d'appels seront disponibles après connexion d'un fournisseur SIP et de l'API de suivi.
        </div>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Activity size={20} /></span>
          <div><h2>Activité en direct</h2><p>Numéro, statut, durée, fournisseur et coût.</p></div>
        </div>

        <div className="module-empty">
          <AnimatedEmoji>📭</AnimatedEmoji>
          <strong>Aucun appel en cours</strong>
          <p>Les appels actifs seront affichés ici dès que le système sera connecté.</p>
        </div>
      </section>
    </div>
  );
}

function P1Page() {
  const [campaignName, setCampaignName] = useState("");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [authorized, setAuthorized] = useState(false);

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Radio size={20} /></span>
          <div><h2>Campagnes P1</h2><p>Messages vocaux interactifs avec choix par touche.</p></div>
        </div>

        <div className="module-notice">
          <ShieldCheck size={18} />
          Utilisez uniquement des listes de destinataires ayant consenti à recevoir vos appels. Respectez les demandes de désinscription.
        </div>

        <form className="module-form" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="p1-name">Nom de la campagne</label>
          <input
            id="p1-name"
            value={campaignName}
            onChange={(event) => setCampaignName(event.target.value)}
            placeholder="Ex. Information clients"
            maxLength={100}
          />

          <label htmlFor="p1-message">Texte du message vocal</label>
          <textarea
            id="p1-message"
            value={voiceMessage}
            onChange={(event) => setVoiceMessage(event.target.value)}
            placeholder="Saisissez le message qui sera diffusé..."
            rows={5}
            maxLength={3000}
          />

          <div className="module-card">
            <AnimatedEmoji motion="pulse">🎧</AnimatedEmoji>
            <h3>Interaction P1</h3>
            <p>Le destinataire peut appuyer sur 1 pour demander à être mis en relation avec un agent disponible.</p>
          </div>

          <label className="module-check">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(event) => setAuthorized(event.target.checked)}
            />
            Je confirme que les destinataires ont consenti à recevoir ces appels.
          </label>

          <button
            className="primary-button"
            type="button"
            disabled={!campaignName.trim() || !voiceMessage.trim() || !authorized}
          >
            <Plus size={17} /> Préparer la campagne
          </button>

          <p className="module-notice">
            Mode préparation : l'enregistrement et le lancement réel seront activés après connexion de l'API et du fournisseur téléphonique.
          </p>
        </form>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><FileText size={20} /></span>
          <div><h2>Historique P1</h2><p>Campagnes enregistrées et résultats.</p></div>
        </div>

        <div className="module-empty">
          <AnimatedEmoji>📋</AnimatedEmoji>
          <strong>Aucune campagne enregistrée</strong>
          <p>Vos campagnes seront listées ici après activation de leur sauvegarde.</p>
        </div>
      </section>
    </div>
  );
}
type SipAccount = {
  id: number;
  provider_name: string;
  host: string;
  port: number;
  protocol: string;
  username: string;
  status: string;
  created_at: string;
};


function SipPage({ token, preview }: { token: string | null; preview: boolean }) {
  const [provider, setProvider] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("5060");
  const [protocol, setProtocol] = useState("UDP");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [accounts, setAccounts] = useState<SipAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function readResponse(response: Response): Promise<{ error?: string }> {
    const raw = await response.text();

    if (!raw) return {};

    try {
      return JSON.parse(raw) as { error?: string };
    } catch {
      return { error: raw.slice(0, 300) };
    }
  }

  async function loadAccounts() {
    if (!token || preview) {
      setAccounts([]);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${apiBase}/api/account/sip`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const raw = await response.text();

      let data: {
  accounts?: SipAccount[];
  sipAccounts?: SipAccount[];
  error?: string;
} | SipAccount[] = [];

      try {
        data = raw ? JSON.parse(raw) : [];
      } catch {
        throw new Error("Réponse invalide du serveur lors du chargement.");
      }

      if (!response.ok) {
        throw new Error(
          !Array.isArray(data) && "error" in data && data.error
            ? data.error
            : `Erreur serveur (${response.status}).`
        );
      }

      const list = Array.isArray(data)
        ? data
        : data.accounts || data.sipAccounts || [];

      setAccounts(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les comptes SIP."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAccounts();
  }, [token, preview]);

  async function submitSip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!token || preview) {
      setError("Ouvrez FST-CALL depuis le bot Telegram pour ajouter un compte.");
      return;
    }

    const cleanProvider = provider.trim();
    const cleanHost = host.trim();
    const cleanUsername = username.trim();
    const parsedPort = Number(port);

    if (cleanProvider.length < 2) {
      setError("Veuillez renseigner le nom du fournisseur.");
      return;
    }

    if (
      cleanHost.length < 3 ||
      cleanHost.length > 255 ||
      !/^[a-zA-Z0-9.-]+$/.test(cleanHost) ||
      cleanHost.startsWith(".") ||
      cleanHost.endsWith(".") ||
      cleanHost.startsWith("-") ||
      cleanHost.endsWith("-")
    ) {
      setError("Adresse du serveur SIP invalide. Exemple : sip.exemple.com");
      return;
    }

    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError("Le port doit être compris entre 1 et 65535.");
      return;
    }

    if (!["UDP", "TCP", "TLS"].includes(protocol)) {
      setError("Veuillez sélectionner un protocole valide.");
      return;
    }

    if (!cleanUsername) {
      setError("Veuillez renseigner votre identifiant SIP.");
      return;
    }

    if (!password) {
      setError("Veuillez renseigner votre mot de passe SIP.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${apiBase}/api/account/sip`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          providerName: cleanProvider,
          host: cleanHost,
          port: parsedPort,
          protocol,
          username: cleanUsername,
          password,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          data.error || `Échec de l'enregistrement (HTTP ${response.status}).`
        );
      }

      setProvider("");
      setHost("");
      setPort("5060");
      setProtocol("UDP");
      setUsername("");
      setPassword("");

      setSuccess("✅ Votre compte SIP a bien été enregistré !");

      // Actualisation indépendante de la confirmation d'ajout.
      void loadAccounts();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur réseau lors de l'enregistrement du compte SIP."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteSip(id: number) {
    if (!token || preview) return;

    const confirmed = window.confirm(
      "Voulez-vous vraiment supprimer ce compte SIP ?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(id);

    try {
      const response = await fetch(`${apiBase}/api/account/sip/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          data.error || `Échec de la suppression (HTTP ${response.status}).`
        );
      }

      setAccounts((current) =>
        current.filter((account) => account.id !== id)
      );

      setSuccess("✅ Le compte SIP a été supprimé avec succès.");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur lors de la suppression du compte SIP."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon">
            <Network size={20} />
          </span>
          <div>
            <h2>Mes comptes SIP</h2>
            <p>Configurez vos propres fournisseurs de téléphonie.</p>
          </div>
        </div>

        <div className="module-notice">
          <ShieldCheck size={18} />
          Vos mots de passe SIP sont chiffrés côté serveur. Ne les partagez jamais.
        </div>

        {preview && (
          <p className="inline-notice">
            Ouvrez FST-CALL depuis le bot Telegram pour gérer vos comptes SIP.
          </p>
        )}

        <form className="module-form" onSubmit={submitSip}>
          <label htmlFor="sip-provider">Nom du fournisseur</label>
          <input
            id="sip-provider"
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            placeholder="Ex. Mon fournisseur SIP"
            minLength={2}
            maxLength={100}
            required
            disabled={submitting}
          />

          <label htmlFor="sip-host">Serveur SIP / Proxy</label>
          <input
            id="sip-host"
            value={host}
            onChange={(event) => setHost(event.target.value)}
            placeholder="Ex. sip.exemple.com"
            minLength={3}
            maxLength={255}
            required
            disabled={submitting}
          />

          <label htmlFor="sip-port">Port</label>
          <input
            id="sip-port"
            type="number"
            min="1"
            max="65535"
            value={port}
            onChange={(event) => setPort(event.target.value)}
            required
            disabled={submitting}
          />

          <label htmlFor="sip-protocol">Protocole</label>
          <select
            id="sip-protocol"
            value={protocol}
            onChange={(event) => setProtocol(event.target.value)}
            disabled={submitting}
          >
            <option value="UDP">UDP</option>
            <option value="TCP">TCP</option>
            <option value="TLS">TLS</option>
          </select>

          <label htmlFor="sip-username">Identifiant SIP</label>
          <input
            id="sip-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Votre identifiant SIP"
            maxLength={255}
            required
            disabled={submitting}
          />

          <label htmlFor="sip-password">Mot de passe SIP</label>
          <input
            id="sip-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Votre mot de passe SIP"
            maxLength={1024}
            required
            disabled={submitting}
          />

          {error && (
            <p className="form-message error" role="alert" aria-live="assertive">
              ❌ {error}
            </p>
          )}

          {success && (
            <p className="form-message success" role="status" aria-live="polite">
              {success}
            </p>
          )}

          <button
            className="primary-button"
            type="submit"
            disabled={submitting || preview || !token}
          >
            <Plus size={17} />
            {submitting ? "Enregistrement en cours..." : "Ajouter le compte SIP"}
          </button>
        </form>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon">
            <Wifi size={20} />
          </span>
          <div>
            <h2>Fournisseurs configurés</h2>
            <p>{accounts.length} compte(s) enregistré(s).</p>
          </div>
        </div>

        {loading ? (
          <p className="empty-state">Chargement des comptes SIP...</p>
        ) : accounts.length > 0 ? (
          <div className="transaction-list">
            {accounts.map((account) => (
              <article className="transaction-row" key={account.id}>
                <span className="transaction-icon">
                  <Network size={19} />
                </span>

                <span className="transaction-copy">
                  <strong>{account.provider_name}</strong>
                  <small>
                    {account.username} · {account.host}:{account.port} · {account.protocol}
                  </small>
                  <small>
                    Statut : {account.status === "configured" ? "Configuré" : titleCase(account.status)}
                  </small>
                  <small>
                    Ajouté le {formatDate(account.created_at)}
                  </small>
                </span>

                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Supprimer ${account.provider_name}`}
                  title="Supprimer ce compte"
                  disabled={deletingId === account.id}
                  onClick={() => void deleteSip(account.id)}
                >
                  {deletingId === account.id ? "..." : <X size={18} />}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="module-empty">
            <AnimatedEmoji>🔌</AnimatedEmoji>
            <strong>Aucun compte SIP enregistré</strong>
            <p>Ajoutez votre premier fournisseur SIP à l'aide du formulaire ci-dessus.</p>
          </div>
        )}
      </section>
    </div>
  );
}


function DidPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [country, setCountry] = useState("");
  const [numberType, setNumberType] = useState("local");

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><Globe2 size={20} /></span>
          <div><h2>Numéros DID</h2><p>Consultez et demandez des numéros professionnels.</p></div>
        </div>

        <div className="module-grid">
          <article className="module-card">
            <AnimatedEmoji>🌍</AnimatedEmoji>
            <h3>Couverture internationale</h3>
            <p>Consultez les pays disponibles auprès des fournisseurs connectés.</p>
          </article>

          <article className="module-card">
            <AnimatedEmoji>📞</AnimatedEmoji>
            <h3>Numéros entrants</h3>
            <p>Recevez les appels sur vos lignes professionnelles.</p>
          </article>
        </div>

        <form className="module-form" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="did-country">Pays souhaité</label>
          <select
            id="did-country"
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          >
            <option value="">Sélectionner un pays</option>
            <option value="CH">Suisse</option>
            <option value="BE">Belgique</option>
            <option value="FR">France</option>
            <option value="LU">Luxembourg</option>
            <option value="CA">Canada</option>
            <option value="US">États-Unis</option>
            <option value="GB">Royaume-Uni</option>
            <option value="DE">Allemagne</option>
          </select>

          <label htmlFor="did-type">Type de numéro</label>
          <select
            id="did-type"
            value={numberType}
            onChange={(event) => setNumberType(event.target.value)}
          >
            <option value="local">Numéro local</option>
            <option value="national">Numéro national</option>
            <option value="toll-free">Numéro gratuit</option>
          </select>

          <button
            className="primary-button"
            type="button"
            disabled={!country}
            onClick={() => onNavigate("support")}
          >
            Demander la disponibilité <ArrowUpRight size={17} />
          </button>

          <p className="module-notice">
            La disponibilité, les tarifs, les frais mensuels et le nombre de canaux seront affichés à partir du catalogue réel des fournisseurs.
          </p>
        </form>
      </section>

      <section className="content-card">
        <div className="card-title-row">
          <span className="card-title-icon"><PhoneCall size={20} /></span>
          <div><h2>Mes numéros DID</h2><p>Vos numéros commandés et leurs renouvellements.</p></div>
        </div>

        <div className="module-empty">
          <AnimatedEmoji>📱</AnimatedEmoji>
          <strong>Aucun numéro DID enregistré</strong>
          <p>Vos lignes apparaîtront ici après activation du catalogue et du système de commande.</p>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>(() => {
    const requestedPage = new URLSearchParams(window.location.search).get("page");
    return allPages.find((candidate) => candidate === requestedPage) || "home";
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>("loading");
  const [account, setAccount] = useState<Account>(previewAccount);
  const [stats, setStats] = useState<AccountStats>(previewStats);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const telegram = window.Telegram?.WebApp;

    telegram?.ready();
    telegram?.expand();

    if (!telegram?.initData) {
      setConnection("preview");
      return;
    }

    let active = true;

    async function loadAccount() {
      try {
        const authResponse = await fetch(`${apiBase}/api/auth/telegram`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: telegram?.initData }),
        });

        const authData = await authResponse.json() as {
          token?: string;
          error?: string;
        };

        if (!authResponse.ok || !authData.token) {
          throw new Error(authData.error || "Échec de l’authentification Telegram.");
        }

        const headers = { Authorization: `Bearer ${authData.token}` };

        const [
          accountResponse,
          transactionsResponse,
          ticketsResponse,
          statsResponse,
          agentsResponse,
        ] = await Promise.all([
          fetch(`${apiBase}/api/account/me`, { headers }),
          fetch(`${apiBase}/api/account/transactions`, { headers }),
          fetch(`${apiBase}/api/account/tickets`, { headers }),
          fetch(`${apiBase}/api/account/stats`, { headers }),
          fetch(`${apiBase}/api/account/agents`, { headers }),
        ]);

        const [
          accountData,
          transactionData,
          ticketData,
          statsData,
          agentsData,
        ] = await Promise.all([
          accountResponse.json(),
          transactionsResponse.json(),
          ticketsResponse.json(),
          statsResponse.json(),
          agentsResponse.json(),
        ]) as [
          Account & { error?: string },
          { transactions?: Transaction[]; error?: string },
          { tickets?: Ticket[]; error?: string },
          { stats?: AccountStats; error?: string },
          { agents?: Agent[]; error?: string },
        ];

        if (!accountResponse.ok) {
          throw new Error(accountData.error || "Impossible de charger le compte.");
        }
        if (!transactionsResponse.ok) {
          throw new Error(transactionData.error || "Impossible de charger l’historique.");
        }
        if (!ticketsResponse.ok) {
          throw new Error(ticketData.error || "Impossible de charger les tickets.");
        }
        if (!statsResponse.ok) {
          throw new Error(statsData.error || "Impossible de charger les statistiques.");
        }
        if (!agentsResponse.ok) {
          throw new Error(agentsData.error || "Impossible de charger les agents support.");
        }

        if (!active) return;

        setSessionToken(authData.token);
        setAccount(accountData);
        setTransactions(transactionData.transactions || []);
        setTickets(ticketData.tickets || []);
        setStats(statsData.stats || previewStats);
        setAgents(agentsData.agents || []);
        setConnection("connected");
      } catch (error) {
        if (!active) return;

        setLoadError(error instanceof Error ? error.message : "Erreur de connexion.");
        setConnection("error");
      }
    }

    void loadAccount();

    return () => {
      active = false;
    };
  }, []);

  const navigate = (nextPage: Page) => {
    setPage(nextPage);
    setSidebarOpen(false);

    const url = new URL(window.location.href);
    url.searchParams.set("page", nextPage);
    window.history.replaceState({}, "", url.toString());
  };

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        profile={account.profile}
        open={sidebarOpen}
        onNavigate={navigate}
        onClose={() => setSidebarOpen(false)}
      />

      {sidebarOpen && (
        <div
          className="mobile-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="main-area">
        <header className="topbar">
          <button
            className="icon-button mobile-menu-button"
            aria-label="Ouvrir le menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={21} />
          </button>

          <div className="topbar-title">
            <span className="topbar-kicker">FST-CALL</span>
            <strong>{pageTitles[page]}</strong>
          </div>

          <div className="topbar-balance">
            <span>SOLDE PRINCIPAL</span>
            <strong>{formatMoney(account.balances.main)} <ChevronDown size={15} /></strong>
          </div>

          <span
            className={`connection-indicator ${connection}`}
            title={
              connection === "connected"
                ? "Compte connecté"
                : connection === "loading"
                  ? "Connexion en cours"
                  : connection === "error"
                    ? "Connexion impossible"
                    : "Mode aperçu"
            }
          />

          <span className="topbar-avatar">
            {(account.profile.firstName || account.profile.username || "F").slice(0, 1).toUpperCase()}
          </span>
        </header>

        <main className="main-content">
          <div className="holiday-lights" aria-hidden="true">
            {Array.from({ length: 16 }, (_, index) => (
              <span className={`holiday-bulb bulb-${index % 4}`} key={index} />
            ))}
          </div>

          {connection === "loading" && (
            <div className="connection-banner">Connexion à votre compte Telegram…</div>
          )}

          {connection === "error" && (
            <div className="connection-banner error" role="alert">{loadError}</div>
          )}

          {connection === "preview" && (
            <div className="connection-banner">
              Aperçu de l’interface — ouvrez-la depuis le bot Telegram pour charger vos données.
            </div>
          )}

          {page === "home" && (
            <HomePage
              account={account}
              transactions={transactions}
              stats={stats}
              agents={agents}
              connection={connection}
              onNavigate={navigate}
            />
          )}

          {page === "profile" && (
            <ProfilePage account={account} onNavigate={navigate} />
          )}

          {page === "licenses" && (
            <LicensesPage licenses={account.licenses} onNavigate={navigate} />
          )}

          {page === "history" && (
            <HistoryPage transactions={transactions} />
          )}

          {page === "stats" && (
            <StatisticsPage account={account} stats={stats} onNavigate={navigate} />
          )}

          {page === "agents" && (
            <AgentsPage agents={agents} onNavigate={navigate} />
          )}

          {page === "services" && (
            <ServicesPage onNavigate={navigate} />
          )}

          {page === "support" && (
            <SupportPage
              tickets={tickets}
              token={sessionToken}
              preview={connection !== "connected"}
              onTicketCreated={(ticket) => setTickets((current) => [ticket, ...current])}
            />
          )}

          {page === "campaigns" && <CampaignsPage />}
          {page === "p1" && <P1Page />}
          {page === "sip" && (
  <SipPage
    token={sessionToken}
    preview={connection !== "connected"}
  />
)}
          {page === "did" && <DidPage onNavigate={navigate} />}

          <footer className="app-footer">
            FST-CALL <span>·</span> Espace client sécurisé
          </footer>
        </main>
      </div>
    </div>
  );
}
