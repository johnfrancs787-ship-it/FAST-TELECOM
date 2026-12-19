import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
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
  Phone,
  Radio,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";

type Page = "home" | "profile" | "licenses" | "history" | "services" | "support";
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

type MenuItem = { id: Page; icon: LucideIcon; label: string };

const menuGroups: { title: string; items: MenuItem[] }[] = [
  { title: "Pilotage", items: [{ id: "home", icon: House, label: "Tableau de bord" }] },
  { title: "Compte", items: [
    { id: "profile", icon: UserRound, label: "Profil" },
    { id: "history", icon: Activity, label: "Historique" },
  ] },
  { title: "Abonnement", items: [{ id: "licenses", icon: KeyRound, label: "Licences" }] },
  { title: "Services", items: [{ id: "services", icon: Radio, label: "Nos services" }] },
  { title: "Assistance", items: [{ id: "support", icon: Headphones, label: "Tickets support" }] },
];

const pageTitles: Record<Page, string> = {
  home: "Tableau de bord",
  profile: "Mon profil",
  licenses: "Mes licences",
  history: "Historique",
  services: "Nos services",
  support: "Support",
};

const previewAccount: Account = {
  profile: { username: "aperçu", firstName: "Client", role: "client", language: "fr" },
  balances: { main: "0", sms: "0", phone: "0" },
  licenses: [],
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
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function titleCase(value: string) {
  return value.length ? value[0].toLocaleUpperCase("fr-FR") + value.slice(1) : value;
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
      <span className="brand-name"><strong>FST-CALL</strong><small>COMMUNICATIONS</small></span>
    </div>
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
  onNavigate: (nextPage: Page) => void;
  onClose: () => void;
}) {
  return (
    <aside className={`sidebar${open ? " open" : ""}`}>
      <div className="sidebar-heading">
        <Brand />
        <button className="icon-button sidebar-close" aria-label="Fermer le menu" onClick={onClose}>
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
          <span aria-hidden="true">🇫🇷</span><span>Français</span><ChevronDown size={16} />
        </div>
        <div className="sidebar-user">
          <span className="avatar">{(profile.firstName || profile.username || "F").slice(0, 1).toUpperCase()}</span>
          <span className="sidebar-user-copy">
            <strong>{profile.username ? `@${profile.username}` : profile.firstName || "Compte client"}</strong>
            <small>{titleCase(profile.role)}</small>
          </span>
          <span className="user-online-dot" aria-label="Connecté" />
        </div>
      </div>
    </aside>
  );
}

function BalanceCard({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <article className="balance-card">
      <div className="balance-card-top">
        <span className="balance-icon"><Icon size={19} /></span>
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
  connection,
  onNavigate,
}: {
  account: Account;
  transactions: Transaction[];
  connection: ConnectionState;
  onNavigate: (page: Page) => void;
}) {
  const name = account.profile.firstName || account.profile.username || "Client";
  const activeLicenses = account.licenses.filter((license) => license.status.toLowerCase() === "active").length;
  const latest = transactions[0];

  return (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">TON ESPACE</p>
          <h1>Bonjour, {name} <span>👋</span></h1>
          <p className="subheading">Votre compte, vos soldes et vos services au même endroit.</p>
        </div>
        <div className={`account-status${connection === "connected" ? "" : " preview-status"}`}>
          <span /> {connection === "connected" ? "Compte connecté" : connection === "error" ? "Connexion impossible" : "Mode aperçu"}
        </div>
      </section>

      <section className="balance-section" aria-label="Soldes du compte">
        <div className="section-heading">
          <div><p className="eyebrow">PORTEFEUILLE</p><h2>Soldes disponibles</h2></div>
          <button className="text-button" onClick={() => onNavigate("support")}><CreditCard size={17} /> Demander un rechargement</button>
        </div>
        <div className="balance-grid">
          <BalanceCard label="Solde principal" value={account.balances.main} icon={CreditCard} />
          <BalanceCard label="Solde messagerie" value={account.balances.sms} icon={MessageSquareText} />
          <BalanceCard label="Solde téléphonie" value={account.balances.phone} icon={Phone} />
        </div>
      </section>

      <section className="activity-section">
        <div className="section-heading">
          <div><p className="eyebrow">VUE D’ENSEMBLE</p><h2>Activité du compte</h2></div>
          <button className="text-button" onClick={() => onNavigate("history")}>Tout l’historique <ArrowUpRight size={16} /></button>
        </div>
        <div className="activity-grid">
          <article className="activity-card">
            <span className="activity-icon yellow"><KeyRound size={20} /></span>
            <span className="activity-label">Licences actives</span>
            <strong>{activeLicenses}</strong>
            <small>{activeLicenses ? "Accès disponible" : "Aucune licence active"}</small>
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
            <strong>{transactions.length}</strong>
            <small>Sur les 50 dernières opérations</small>
          </article>
        </div>
      </section>

      <section className="quick-services">
        <div className="section-heading">
          <div><p className="eyebrow">ACCÈS RAPIDE</p><h2>Votre espace</h2></div>
          <button className="text-button" onClick={() => onNavigate("services")}>Tous les services <ArrowUpRight size={16} /></button>
        </div>
        <div className="quick-grid">
          <button className="quick-card" onClick={() => onNavigate("services")}>
            <span className="quick-icon"><MessageSquareText size={21} /></span>
            <span><strong>Messagerie professionnelle</strong><small>Destinataires ayant donné leur accord</small></span>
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

function LicenseRow({ license }: { license: License }) {
  const active = license.status.toLowerCase() === "active";
  return (
    <div className="license-row">
      <span className={`license-status-dot${active ? " active" : ""}`} />
      <KeyRound size={20} />
      <span className="license-copy">
        <strong>{titleCase(license.license_type.replace(/_/g, " "))}</strong>
        <small>{titleCase(license.status)}{license.expires_at ? ` · Expire le ${formatDate(license.expires_at)}` : ""}</small>
      </span>
    </div>
  );
}

function ProfilePage({ account, onNavigate }: { account: Account; onNavigate: (page: Page) => void }) {
  const { profile, balances } = account;
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><UserRound size={20} /></span><div><h2>Compte</h2><p>Informations de votre espace client</p></div></div>
        <div className="profile-fields">
          <div className="profile-field"><span>Nom d’utilisateur</span><strong>{profile.username ? `@${profile.username}` : profile.firstName || "Non renseigné"}</strong></div>
          <div className="profile-field"><span>Rôle</span><strong>{titleCase(profile.role)}</strong></div>
          <div className="profile-field"><span>Langue</span><strong>{profile.language.toUpperCase()}</strong></div>
          <div className="profile-field"><span>Statut du compte</span><strong className="verified"><Check size={16} /> Actif</strong></div>
        </div>
      </section>
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><CreditCard size={20} /></span><div><h2>Soldes</h2><p>Montants disponibles sur votre compte</p></div></div>
        <div className="profile-fields">
          <div className="profile-field"><span>Principal</span><strong>{formatMoney(balances.main)}</strong></div>
          <div className="profile-field"><span>Messagerie</span><strong>{formatMoney(balances.sms)}</strong></div>
          <div className="profile-field"><span>Téléphonie</span><strong>{formatMoney(balances.phone)}</strong></div>
        </div>
        <button className="primary-button profile-action" onClick={() => onNavigate("support")}>Demander un rechargement <ArrowUpRight size={17} /></button>
      </section>
    </div>
  );
}

function LicensesPage({ licenses, onNavigate }: { licenses: License[]; onNavigate: (page: Page) => void }) {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><KeyRound size={20} /></span><div><h2>Vos licences</h2><p>État des licences associées à votre compte.</p></div></div>
        {licenses.length ? licenses.map((license) => <LicenseRow key={`${license.license_type}-${license.status}`} license={license} />) : <p className="empty-state">Aucune licence n’est enregistrée sur ce compte.</p>}
        <div className="info-banner"><CircleHelp size={18} /><span>Pour en savoir plus sur une licence ou un rechargement, ouvrez un ticket support.</span></div>
        <button className="primary-button profile-action" onClick={() => onNavigate("support")}>Contacter le support <ArrowUpRight size={17} /></button>
      </section>
    </div>
  );
}

function HistoryPage({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><Activity size={20} /></span><div><h2>Historique des transactions</h2><p>Vos 50 dernières opérations.</p></div></div>
        {transactions.length ? (
          <div className="transaction-list">
            {transactions.map((transaction, index) => (
              <article className="transaction-row" key={`${transaction.created_at}-${index}`}>
                <span className="transaction-icon"><ArrowDownLeft size={19} /></span>
                <span className="transaction-copy"><strong>{titleCase(transaction.type)}</strong><small>{formatDate(transaction.created_at)} · {titleCase(transaction.status)}</small></span>
                <strong className="transaction-amount">{formatMoney(transaction.amount, transaction.currency)}</strong>
              </article>
            ))}
          </div>
        ) : <p className="empty-state">Aucune transaction à afficher pour le moment.</p>}
      </section>
    </div>
  );
}

function ServicesPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const services = [
    { icon: MessageSquareText, title: "SMS professionnels", description: "Messagerie transactionnelle pour des destinataires ayant consenti à recevoir vos communications.", tag: "MESSAGERIE" },
    { icon: Mail, title: "E-mails professionnels", description: "Options de messagerie pour vos communications légitimes et conformes.", tag: "MESSAGERIE" },
    { icon: Phone, title: "Lignes professionnelles", description: "Solutions de téléphonie utilisant des numéros et identités vérifiés.", tag: "TÉLÉPHONIE" },
    { icon: Radio, title: "Numéros DID", description: "Gestion de lignes entrantes, selon les disponibilités et règles locales.", tag: "TÉLÉPHONIE" },
  ];

  return (
    <div className="page-content">
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><Radio size={20} /></span><div><h2>Services FST-CALL</h2><p>Choisissez une catégorie pour consulter les options de votre compte.</p></div></div>
        <div className="services-grid">
          {services.map(({ icon: Icon, title, description, tag }) => (
            <article className="service-card" key={title}>
              <span className="service-icon"><Icon size={21} /></span><span className="service-tag">{tag}</span>
              <h3>{title}</h3><p>{description}</p>
              <button onClick={() => onNavigate("licenses")}>Voir les licences <ArrowUpRight size={16} /></button>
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
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subject, message }),
      });
      const data = await response.json() as { ticket?: Ticket; error?: string };
      if (!response.ok || !data.ticket) throw new Error(data.error || "Impossible de créer le ticket.");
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
        <div className="card-title-row"><span className="card-title-icon"><Headphones size={20} /></span><div><h2>Créer un ticket</h2><p>Notre équipe vous répondra au sujet de votre compte ou de vos services.</p></div></div>
        {preview && <p className="inline-notice">Mode aperçu : connectez-vous depuis le bot Telegram pour envoyer une demande réelle.</p>}
        <form className="ticket-form" onSubmit={submitTicket}>
          <label htmlFor="ticket-subject">Sujet</label>
          <input id="ticket-subject" value={subject} onChange={(event) => setSubject(event.target.value)} minLength={3} maxLength={150} required placeholder="Ex. Question sur mon solde" />
          <label htmlFor="ticket-message">Votre message</label>
          <textarea id="ticket-message" value={message} onChange={(event) => setMessage(event.target.value)} minLength={10} maxLength={5000} required rows={5} placeholder="Décrivez votre demande..." />
          {error && <p className="form-message error" role="alert">{error}</p>}
          {success && <p className="form-message success" role="status">{success}</p>}
          <button className="primary-button" disabled={submitting || preview}>{submitting ? "Envoi..." : "Envoyer la demande"} <ArrowUpRight size={17} /></button>
        </form>
      </section>
      <section className="content-card">
        <div className="card-title-row"><span className="card-title-icon"><FileText size={20} /></span><div><h2>Mes demandes</h2><p>Suivi de vos derniers tickets support.</p></div></div>
        {tickets.length ? tickets.map((ticket) => (
          <article className="ticket-row" key={ticket.id}>
            <span className="ticket-state-dot" />
            <span className="ticket-copy"><strong>{ticket.subject}</strong><small>{formatDate(ticket.created_at)} · {titleCase(ticket.status)}</small><p>{ticket.message}</p></span>
          </article>
        )) : <p className="empty-state">Aucun ticket support pour le moment.</p>}
      </section>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>(() => {
    const requestedPage = new URLSearchParams(window.location.search).get("page");
    const pages: Page[] = ["home", "profile", "licenses", "history", "services", "support"];
    return pages.find((candidate) => candidate === requestedPage) || "home";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>("loading");
  const [account, setAccount] = useState<Account>(previewAccount);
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
        const authData = await authResponse.json() as { token?: string; error?: string };
        if (!authResponse.ok || !authData.token) throw new Error(authData.error || "Échec de l’authentification Telegram.");

        const headers = { Authorization: `Bearer ${authData.token}` };
        const [accountResponse, transactionsResponse, ticketsResponse] = await Promise.all([
          fetch(`${apiBase}/api/account/me`, { headers }),
          fetch(`${apiBase}/api/account/transactions`, { headers }),
          fetch(`${apiBase}/api/account/tickets`, { headers }),
        ]);
        const [accountData, transactionData, ticketData] = await Promise.all([
          accountResponse.json(),
          transactionsResponse.json(),
          ticketsResponse.json(),
        ]) as [
          Account & { error?: string },
          { transactions?: Transaction[]; error?: string },
          { tickets?: Ticket[]; error?: string },
        ];
        if (!accountResponse.ok) throw new Error(accountData.error || "Impossible de charger le compte.");
        if (!transactionsResponse.ok) throw new Error(transactionData.error || "Impossible de charger l’historique.");
        if (!ticketsResponse.ok) throw new Error(ticketData.error || "Impossible de charger les tickets.");

        if (!active) return;
        setSessionToken(authData.token);
        setAccount(accountData);
        setTransactions(transactionData.transactions || []);
        setTickets(ticketData.tickets || []);
        setConnection("connected");
      } catch (error) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : "Erreur de connexion.");
        setConnection("error");
      }
    }

    void loadAccount();
    return () => { active = false; };
  }, []);

  const navigate = (nextPage: Page) => {
    setPage(nextPage);
    setSidebarOpen(false);
  };

  return (
    <div className="app-shell">
      <Sidebar page={page} profile={account.profile} open={sidebarOpen} onNavigate={navigate} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && <div className="mobile-backdrop" onClick={() => setSidebarOpen(false)} />}
      <div className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" aria-label="Ouvrir le menu" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
          <div className="topbar-title"><span className="topbar-kicker">FST-CALL</span><strong>{pageTitles[page]}</strong></div>
          <div className="topbar-balance"><span>SOLDE PRINCIPAL</span><strong>{formatMoney(account.balances.main)} <ChevronDown size={15} /></strong></div>
          <span className={`connection-indicator ${connection}`} title={connection === "connected" ? "Compte connecté" : connection === "loading" ? "Connexion en cours" : connection === "error" ? "Connexion impossible" : "Mode aperçu"} />
          <span className="topbar-avatar">{(account.profile.firstName || account.profile.username || "F").slice(0, 1).toUpperCase()}</span>
        </header>

        <main className="main-content">
          {connection === "loading" && <div className="connection-banner">Connexion à votre compte Telegram…</div>}
          {connection === "error" && <div className="connection-banner error" role="alert">{loadError}</div>}
          {connection === "preview" && <div className="connection-banner">Aperçu de l’interface — ouvrez-la depuis le bot Telegram pour charger vos données.</div>}
          {page === "home" && <HomePage account={account} transactions={transactions} connection={connection} onNavigate={navigate} />}
          {page === "profile" && <ProfilePage account={account} onNavigate={navigate} />}
          {page === "licenses" && <LicensesPage licenses={account.licenses} onNavigate={navigate} />}
          {page === "history" && <HistoryPage transactions={transactions} />}
          {page === "services" && <ServicesPage onNavigate={navigate} />}
          {page === "support" && <SupportPage tickets={tickets} token={sessionToken} preview={connection !== "connected"} onTicketCreated={(ticket) => setTickets((current) => [ticket, ...current])} />}
          <footer className="app-footer">FST-CALL <span>·</span> Espace client sécurisé</footer>
        </main>
      </div>
    </div>
  );
}
