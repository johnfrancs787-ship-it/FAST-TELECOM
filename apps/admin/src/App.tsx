import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import AdminNavigation, {
  type AdminPage,
} from "./components/AdminNavigation";

import AdminServicePages from "./components/AdminServicePages";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleAlert,
  CircleDollarSign,
  CreditCard,
  Headphones,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";

type WalletType = "main" | "sms" | "phone";
type Operation = "credit" | "debit";
type Page = AdminPage;
type AdminSession = { id: number; username: string | null; firstName: string | null; role: string };
type Overview = {
  total_clients: number;
  active_clients: number;
  active_licenses: number;
  open_tickets: number;
  failed_transactions: number;
  main_wallet_total: string;
};
type Client = {
  id: number;
  telegram_id: string;
  username: string | null;
  first_name: string | null;
  last_name?: string | null;
  role: string;
  language?: string;
  is_active: boolean;
  created_at: string;
  balances: Partial<Record<WalletType, string>>;
};
type License = {
  id: number;
  license_type: string;
  status: string;
  starts_at: string | null;
  expires_at: string | null;
  created_at?: string;
};
type Transaction = {
  id: number;
  amount: string;
  currency: string;
  type: string;
  status: string;
  created_at: string;
};
type Ticket = {
  id: number;
  user_id: number;
  subject: string;
  message: string;
  status: string;
  created_at: string;
  username?: string | null;
  first_name?: string | null;
  telegram_id?: string;
};
type ClientDetail = {
  client: Client;
  licenses: License[];
  transactions: Transaction[];
  tickets: Ticket[];
};
type ApiPayload<T> = T & { error?: string };
type ClientList = { users: Client[]; total: number; page: number; limit: number };

const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
console.log("FST-CALL API URL:", apiBase);
const walletLabels: Record<WalletType, string> = {
  main: "Principal",
  sms: "SMS",
  phone: "Téléphonie",
};
const pageLabels: Record<Page, string> = {
  overview: "Tableau de bord",
  clients: "Clients",
  tickets: "Support",
  sip: "Comptes SIP",
  campaigns: "Campagnes",
  p1: "Press 1",
  did: "Numéros DID",
  finances: "Finances",
  bot: "Bot Telegram",
  settings: "Paramètres",
  logs: "Journal d'activité",
};

function formatMoney(value: string | number, currency = "EUR") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)} ${currency === "EUR" ? "€" : currency}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Sans échéance";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date invalide"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function labelCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toLocaleUpperCase("fr-FR"));
}

async function adminRequest<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBase}/api/admin${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const data = await response.json() as ApiPayload<T>;
  if (!response.ok) throw new Error(data.error || "La requête a échoué.");
  return data;
}

function Brand() {
  return (
    <div className="admin-brand">
      <img src="/fst-call-logo.svg" alt="" />
      <span><strong>FST-CALL</strong><small>ADMINISTRATION</small></span>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  tone: string;
  onClick?: () => void;
}) {
  return (
    <article className={`admin-stat-card ${tone}${onClick ? " clickable" : ""}`} onClick={onClick}>
      <span className="admin-stat-icon"><Icon size={20} /></span>
      <span className="admin-stat-label">{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function App() {
  const [authState, setAuthState] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [authError, setAuthError] = useState("");
  const [session, setSession] = useState<AdminSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [page, setPage] = useState<Page>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [clientsTotal, setClientsTotal] = useState(0);
  const [clientsPage, setClientsPage] = useState(1);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailVersion, setDetailVersion] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [walletType, setWalletType] = useState<WalletType>("main");
  const [operation, setOperation] = useState<Operation>("credit");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [licenseType, setLicenseType] = useState("");
  const [licenseExpiry, setLicenseExpiry] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready();
    telegram?.expand();

    if (!telegram?.initData) {
      setAuthState("error");
      setAuthError("Ouvre ce portail depuis Telegram avec la commande /admin du bot FST-CALL.");
      return;
    }

    let active = true;
    async function authenticateAdmin() {
      try {
        const response = await fetch(`${apiBase}/api/auth/telegram`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: telegram?.initData }),
        });
        const data = await response.json() as ApiPayload<{ token: string; user: AdminSession }>;
        if (!response.ok || !data.token || !data.user) throw new Error(data.error || "Authentification Telegram impossible.");
        if (!["admin", "superadmin"].includes(data.user.role)) {
          if (active) setAuthState("denied");
          return;
        }

        const [overviewData, usersData, ticketData] = await Promise.all([
          adminRequest<{ overview: Overview }>("/overview", data.token),
          adminRequest<ClientList>("/users?limit=25&page=1", data.token),
          adminRequest<{ tickets: Ticket[] }>("/tickets", data.token),
        ]);
        if (!active) return;
        setToken(data.token);
        setSession(data.user);
        setOverview(overviewData.overview);
        setClients(usersData.users);
        setClientsTotal(usersData.total);
        setClientsPage(usersData.page);
        setTickets(ticketData.tickets);
        setAuthState("ready");
      } catch (authFailure) {
        if (!active) return;
        setAuthError(authFailure instanceof Error ? authFailure.message : "Erreur d’authentification.");
        setAuthState("error");
      }
    }

    void authenticateAdmin();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token || page !== "clients" || selectedClientId === null) {
      setDetail(null);
      return;
    }

    let active = true;
    setDetailLoading(true);
    setError("");
    adminRequest<ClientDetail>(`/users/${selectedClientId}`, token)
      .then((data) => { if (active) setDetail(data); })
      .catch((failure: unknown) => {
        if (active) setError(failure instanceof Error ? failure.message : "Impossible de charger ce client.");
      })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [token, page, selectedClientId, detailVersion]);

  async function reloadAdminData(searchTerm = search, pageNumber = clientsPage) {
    if (!token) return;
    setLoadingData(true);
    setError("");
    try {
      const encodedSearch = encodeURIComponent(searchTerm);
      const [overviewData, usersData, ticketData] = await Promise.all([
        adminRequest<{ overview: Overview }>("/overview", token),
        adminRequest<ClientList>(`/users?limit=25&page=${pageNumber}&search=${encodedSearch}`, token),
        adminRequest<{ tickets: Ticket[] }>("/tickets", token),
      ]);
      setOverview(overviewData.overview);
      setClients(usersData.users);
      setClientsTotal(usersData.total);
      setClientsPage(usersData.page);
      setTickets(ticketData.tickets);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible d’actualiser le tableau.");
    } finally {
      setLoadingData(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
    await reloadAdminData(searchDraft.trim(), 1);
  }

  async function changeClientsPage(pageNumber: number) {
    if (pageNumber < 1 || pageNumber > Math.ceil(clientsTotal / 25)) return;
    await reloadAdminData(search, pageNumber);
  }

  async function submitWalletAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !detail) return;
    const clientName = detail.client.first_name || detail.client.username || `client ${detail.client.id}`;
    if (!window.confirm(`${operation === "credit" ? "Ajouter" : "Retirer"} ${amount} € du solde ${walletLabels[walletType]} de ${clientName} ?`)) return;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      await adminRequest(
        `/users/${detail.client.id}/wallets/${walletType}/adjustments`,
        token,
        { method: "POST", body: JSON.stringify({ operation, amount, reason }) }
      );
      setAmount("");
      setReason("");
      setNotice("Opération enregistrée dans l’historique et le journal d’audit.");
      setDetailVersion((version) => version + 1);
      await reloadAdminData();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de modifier ce solde.");
    } finally {
      setSaving(false);
    }
  }

  async function submitLicense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !detail) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await adminRequest(
        `/users/${detail.client.id}/licenses`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            licenseType,
            expiresAt: licenseExpiry ? new Date(`${licenseExpiry}T23:59:59`).toISOString() : null,
          }),
        }
      );
      setLicenseType("");
      setLicenseExpiry("");
      setNotice("Licence activée et ajoutée au journal d’audit.");
      setDetailVersion((version) => version + 1);
      await reloadAdminData();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de créer la licence.");
    } finally {
      setSaving(false);
    }
  }

  async function changeLicenseStatus(license: License) {
    if (!token || !detail) return;
    const nextStatus = license.status === "active" ? "inactive" : "active";
    if (!window.confirm(`${nextStatus === "active" ? "Activer" : "Désactiver"} la licence ${labelCase(license.license_type)} ?`)) return;
    setError("");
    setNotice("");
    try {
      await adminRequest(`/users/${detail.client.id}/licenses/${license.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice("Statut de licence mis à jour et journalisé.");
      setDetailVersion((version) => version + 1);
      await reloadAdminData();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de modifier la licence.");
    }
  }

  async function changeTicketStatus(ticketId: number, status: string) {
    if (!token) return;
    setError("");
    try {
      await adminRequest(`/tickets/${ticketId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice("Statut du ticket mis à jour.");
      await reloadAdminData();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de mettre à jour le ticket.");
    }
  }

  function navigate(nextPage: Page) {
    setPage(nextPage);
    setSidebarOpen(false);
    setError("");
    setNotice("");
  }

  if (authState === "loading") {
    return <main className="auth-screen"><Brand /><div className="auth-card"><span className="loading-spinner" /><h1>Vérification de l’accès admin</h1><p>Connexion sécurisée avec Telegram…</p></div></main>;
  }

  if (authState === "denied") {
    return <main className="auth-screen"><Brand /><div className="auth-card"><span className="auth-icon denied"><ShieldCheck size={26} /></span><h1>Accès réservé</h1><p>Ce compte Telegram n’a pas le rôle administrateur. Vérifie ton identifiant dans <code>TELEGRAM_ADMIN_IDS</code>.</p><button className="admin-button secondary" onClick={() => window.Telegram?.WebApp?.close()}><LogOut size={17} /> Fermer</button></div></main>;
  }

  if (authState === "error") {
    return <main className="auth-screen"><Brand /><div className="auth-card"><span className="auth-icon error"><CircleAlert size={26} /></span><h1>Connexion impossible</h1><p>{authError}</p><small>Vérifie l’URL de l’API, la configuration Telegram et la connexion internet.</small></div></main>;
  }

  const displayName = (client: Client) => client.first_name || client.username || `Client #${client.id}`;

  return (
    <div className="admin-shell">
      {sidebarOpen && <button className="admin-backdrop" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`admin-sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="admin-sidebar-heading">
          <Brand />
          <button className="admin-icon-button mobile-close" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)}><X size={19} /></button>
        </div>
        <p className="admin-section-caption">GESTION</p>
        <nav className="admin-nav" aria-label="Administration">
          <button className={page === "overview" ? "admin-nav-item active" : "admin-nav-item"} onClick={() => navigate("overview")}><LayoutDashboard size={19} /><span>Vue d’ensemble</span></button>
          <button className={page === "clients" ? "admin-nav-item active" : "admin-nav-item"} onClick={() => navigate("clients")}><Users size={19} /><span>Clients</span><span className="nav-count">{overview?.total_clients ?? "—"}</span></button>
          <button className={page === "tickets" ? "admin-nav-item active" : "admin-nav-item"} onClick={() => navigate("tickets")}><Headphones size={19} /><span>Support</span>{overview?.open_tickets ? <span className="nav-count alert-count">{overview.open_tickets}</span> : null}</button>
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-secure-note"><ShieldCheck size={17} /><span>Session admin sécurisée</span></div>
          <div className="admin-profile">
            <span className="admin-avatar">{(session?.firstName || session?.username || "A").slice(0, 1).toUpperCase()}</span>
            <span><strong>{session?.firstName || session?.username || "Admin"}</strong><small>{session?.role === "superadmin" ? "Super administrateur" : "Administrateur"}</small></span>
            <button className="admin-icon-button" aria-label="Fermer le portail" onClick={() => window.Telegram?.WebApp?.close()}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-icon-button mobile-menu" aria-label="Ouvrir le menu" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
          <div><small>FST-CALL / ADMIN</small><h1>{pageLabels[page]}</h1></div>
          <div className="admin-session-chip"><span /> Connecté via Telegram</div>
          <button className="admin-icon-button refresh-button" aria-label="Actualiser les données" onClick={() => void reloadAdminData()}><Activity size={18} /></button>
        </header>

        <main className="admin-content">
          {error && <div className="admin-alert error" role="alert"><CircleAlert size={18} />{error}<button onClick={() => setError("")} aria-label="Fermer"><X size={16} /></button></div>}
          {notice && <div className="admin-alert success" role="status"><Check size={18} />{notice}<button onClick={() => setNotice("")} aria-label="Fermer"><X size={16} /></button></div>}

          {page === "overview" && (
            <>
              <section className="admin-welcome">
                <div><span className="admin-eyebrow">ESPACE ADMINISTRATEUR</span><h2>Bonjour {session?.firstName || "Admin"} 👋</h2><p>Vue d’ensemble de tes clients et des opérations FST-CALL.</p></div>
                <button className="admin-button primary" onClick={() => navigate("clients")}><Users size={17} /> Gérer les clients <ArrowUpRight size={16} /></button>
              </section>
              <section className="admin-stat-grid">
                <StatCard icon={Users} label="Clients" value={String(overview?.total_clients ?? "—")} tone="gold" onClick={() => navigate("clients")} />
                <StatCard icon={BadgeCheck} label="Comptes actifs" value={String(overview?.active_clients ?? "—")} tone="mint" onClick={() => navigate("clients")} />
                <StatCard icon={KeyRound} label="Licences actives" value={String(overview?.active_licenses ?? "—")} tone="violet" />
                <StatCard icon={CircleDollarSign} label="Crédits principaux" value={overview ? formatMoney(overview.main_wallet_total) : "—"} tone="gold" />
                <StatCard icon={Headphones} label="Tickets ouverts" value={String(overview?.open_tickets ?? "—")} tone="mint" onClick={() => navigate("tickets")} />
                <StatCard icon={CircleAlert} label="Transactions échouées" value={String(overview?.failed_transactions ?? "—")} tone="rose" />
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">ACCÈS RAPIDE</span><h2>Derniers clients</h2></div><button className="admin-link-button" onClick={() => navigate("clients")}>Voir tous les clients <ChevronRight size={16} /></button></div>
                <ClientTable clients={clients.slice(0, 5)} onSelect={(id) => { setSelectedClientId(id); navigate("clients"); }} />
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading"><div><span className="admin-eyebrow">À TRAITER</span><h2>Tickets récents</h2></div><button className="admin-link-button" onClick={() => navigate("tickets")}>Ouvrir le support <ChevronRight size={16} /></button></div>
                <TicketTable tickets={tickets.slice(0, 4)} onStatusChange={changeTicketStatus} onSelectClient={(id) => { setSelectedClientId(id); navigate("clients"); }} />
              </section>
            </>
          )}

          {page === "clients" && (
            <section className="admin-panel clients-panel">
              <div className="admin-panel-heading clients-heading">
                <div><span className="admin-eyebrow">COMPTES CLIENTS</span><h2>Clients & soldes</h2><p>Recherche par nom, pseudo ou identifiant Telegram.</p></div>
                <form className="client-search" onSubmit={handleSearch}><Search size={17} /><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Rechercher un client..." /><button type="submit">Rechercher</button></form>
              </div>
              {loadingData && <div className="subtle-loading">Actualisation…</div>}
              <ClientTable clients={clients} onSelect={(id) => setSelectedClientId(id)} selectedId={selectedClientId} />
              <div className="client-pagination">
                <span>{clientsTotal ? `${(clientsPage - 1) * 25 + 1}–${Math.min(clientsPage * 25, clientsTotal)} sur ${clientsTotal} clients` : "Aucun client"}</span>
                <div>
                  <button className="admin-button secondary" disabled={loadingData || clientsPage <= 1} onClick={() => void changeClientsPage(clientsPage - 1)}>Précédent</button>
                  <span>Page {clientsPage} / {Math.max(1, Math.ceil(clientsTotal / 25))}</span>
                  <button className="admin-button secondary" disabled={loadingData || clientsPage >= Math.ceil(clientsTotal / 25)} onClick={() => void changeClientsPage(clientsPage + 1)}>Suivant</button>
                </div>
              </div>
              {selectedClientId !== null && (
                <section className="client-detail">
                  {detailLoading && <div className="detail-loading"><span className="loading-spinner" />Chargement de la fiche client…</div>}
                  {!detailLoading && detail && (
                    <>
                      <div className="detail-heading">
                        <div className="detail-identity"><span className="detail-avatar">{displayName(detail.client).slice(0, 1).toUpperCase()}</span><div><span className="admin-eyebrow">FICHE CLIENT</span><h2>{displayName(detail.client)}</h2><p>Telegram ID : {detail.client.telegram_id} · Créé le {formatDate(detail.client.created_at)}</p></div></div>
                        <button className="admin-icon-button" aria-label="Fermer la fiche" onClick={() => { setSelectedClientId(null); setDetail(null); }}><X size={19} /></button>
                      </div>
                      <div className="wallet-summary">
                        {(["main", "sms", "phone"] as const).map((type) => <div className="wallet-balance" key={type}><span>{walletLabels[type]}</span><strong>{formatMoney(detail.client.balances[type] || "0")}</strong></div>)}
                      </div>
                      <div className="detail-grid">
                        <section className="detail-card">
                          <div className="detail-card-heading"><CreditCard size={18} /><h3>Ajuster un crédit</h3></div>
                          <form className="admin-form" onSubmit={submitWalletAdjustment}>
                            <label>Portefeuille<select value={walletType} onChange={(event) => setWalletType(event.target.value as WalletType)}>{(["main", "sms", "phone"] as const).map((type) => <option key={type} value={type}>{walletLabels[type]}</option>)}</select></label>
                            <label>Opération<select value={operation} onChange={(event) => setOperation(event.target.value as Operation)}><option value="credit">Ajouter du crédit</option><option value="debit">Retirer du crédit</option></select></label>
                            <label>Montant (€)<input type="number" min="0.01" max="99999999.99" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required placeholder="0,00" /></label>
                            <label>Motif obligatoire<input minLength={5} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} required placeholder="Ex. Paiement reçu, correction..." /></label>
                            <button className="admin-button primary" disabled={saving}>{saving ? "Enregistrement…" : "Confirmer l’ajustement"}</button>
                            <small className="form-hint">Chaque opération est ajoutée aux transactions et au journal d’audit.</small>
                          </form>
                        </section>
                        <section className="detail-card">
                          <div className="detail-card-heading"><KeyRound size={18} /><h3>Licences</h3></div>
                          <form className="admin-form license-form" onSubmit={submitLicense}>
                            <label>Type de licence<input minLength={2} maxLength={30} pattern="[A-Za-z0-9_-]+" value={licenseType} onChange={(event) => setLicenseType(event.target.value)} required placeholder="sender_sms" /></label>
                            <label>Échéance (facultative)<input type="date" value={licenseExpiry} onChange={(event) => setLicenseExpiry(event.target.value)} /></label>
                            <button className="admin-button secondary" disabled={saving}>Activer une licence</button>
                          </form>
                          <div className="license-admin-list">
                            {detail.licenses.length ? detail.licenses.map((license) => (
                              <article className="license-admin-row" key={license.id}>
                                <span className={`license-dot ${license.status}`} />
                                <span><strong>{labelCase(license.license_type)}</strong><small>{labelCase(license.status)} · {license.expires_at ? `Expire le ${formatDate(license.expires_at)}` : "Sans échéance"}</small></span>
                                <button className="small-action" onClick={() => void changeLicenseStatus(license)}>{license.status === "active" ? "Désactiver" : "Activer"}</button>
                              </article>
                            )) : <p className="empty-admin-state">Aucune licence pour ce client.</p>}
                          </div>
                        </section>
                      </div>
                      <section className="detail-card detail-list-card">
                        <div className="detail-card-heading"><Activity size={18} /><h3>Activité & erreurs de transaction</h3></div>
                        {detail.transactions.length ? (
                          <div className="detail-activity-list">{detail.transactions.map((transaction) => (
                            <article className="detail-activity-row" key={transaction.id}>
                              <span className={`activity-status-icon ${transaction.status}`}><ArrowDownLeft size={17} /></span>
                              <span className="activity-description"><strong>{labelCase(transaction.type)}</strong><small>{formatDate(transaction.created_at)} · {labelCase(transaction.status)}</small></span>
                              <strong className={Number(transaction.amount) < 0 ? "amount-negative" : ""}>{formatMoney(transaction.amount, transaction.currency)}</strong>
                            </article>
                          ))}</div>
                        ) : <p className="empty-admin-state">Aucune transaction enregistrée.</p>}
                      </section>
                      <section className="detail-card detail-list-card">
                        <div className="detail-card-heading"><MessageSquareText size={18} /><h3>Demandes d’aide</h3></div>
                        {detail.tickets.length ? detail.tickets.map((ticket) => <article className="client-ticket" key={ticket.id}><div><strong>{ticket.subject}</strong><small>{formatDate(ticket.created_at)} · {labelCase(ticket.status)}</small></div><p>{ticket.message}</p></article>) : <p className="empty-admin-state">Aucune demande d’aide enregistrée.</p>}
                      </section>
                    </>
                  )}
                  {!detailLoading && !detail && <div className="detail-error"><CircleAlert size={18} />La fiche client n’a pas pu être chargée.</div>}
                </section>
              )}
            </section>
          )}

          {page === "tickets" && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><span className="admin-eyebrow">ASSISTANCE CLIENT</span><h2>Tickets de support</h2><p>Demandes et réponses à traiter, avec accès à la fiche du client.</p></div><span className="ticket-count">{tickets.length} derniers tickets</span></div>
              <TicketTable tickets={tickets} onStatusChange={changeTicketStatus} onSelectClient={(id) => { setSelectedClientId(id); navigate("clients"); }} />
            </section>
          )}
          <footer className="admin-footer">FST-CALL <span>·</span> Portail d’administration sécurisé</footer>
        </main>
      </div>
    </div>
  );
}

function ClientTable({
  clients,
  selectedId,
  onSelect,
}: {
  clients: Client[];
  selectedId?: number | null;
  onSelect: (id: number) => void;
}) {
  if (!clients.length) return <div className="empty-table"><Users size={22} /><span>Aucun client à afficher.</span></div>;
  return (
    <div className="table-scroll">
      <table className="admin-table">
        <thead><tr><th>Client</th><th>Telegram ID</th><th>Solde principal</th><th>Solde SMS</th><th>Créé le</th><th /></tr></thead>
        <tbody>
          {clients.map((client) => (
            <tr className={selectedId === client.id ? "selected-row" : ""} key={client.id} onClick={() => onSelect(client.id)}>
              <td><span className="table-client"><span className="table-avatar">{(client.first_name || client.username || "C").slice(0, 1).toUpperCase()}</span><span><strong>{client.first_name || (client.username ? `@${client.username}` : `Client #${client.id}`)}</strong><small>{client.is_active ? "Compte actif" : "Compte inactif"}</small></span></span></td>
              <td className="mono">{client.telegram_id}</td>
              <td>{formatMoney(client.balances.main || "0")}</td>
              <td>{formatMoney(client.balances.sms || "0")}</td>
              <td>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(client.created_at))}</td>
              <td><ChevronRight size={17} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketTable({
  tickets,
  onStatusChange,
  onSelectClient,
}: {
  tickets: Ticket[];
  onStatusChange: (ticketId: number, status: string) => void;
  onSelectClient: (id: number) => void;
}) {
  if (!tickets.length) return <div className="empty-table"><Headphones size={22} /><span>Aucun ticket de support.</span></div>;
  return (
    <div className="admin-ticket-list">
      {tickets.map((ticket) => (
        <article className="admin-ticket" key={ticket.id}>
          <div className="ticket-top">
            <span className="ticket-subject"><strong>{ticket.subject}</strong><small>Ticket #{ticket.id} · {formatDate(ticket.created_at)}</small></span>
            <select aria-label={`Statut du ticket ${ticket.id}`} value={ticket.status} onChange={(event) => onStatusChange(ticket.id, event.target.value)}>
              <option value="open">Ouvert</option><option value="in_progress">En cours</option><option value="closed">Fermé</option>
            </select>
          </div>
          <p>{ticket.message}</p>
          <button className="ticket-client-link" onClick={() => onSelectClient(ticket.user_id)}>
            <UserRound size={15} /> {ticket.first_name || (ticket.username ? `@${ticket.username}` : `Client #${ticket.user_id}`)}
            {ticket.telegram_id && <span className="mono"> · {ticket.telegram_id}</span>}
            <ArrowUpRight size={14} />
          </button>
        </article>
      ))}
    </div>
  );
}

export default App;
