
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CreditCard,
  ShieldCheck,
  Phone,
  Radio,
  Headphones,
  Settings,
  Activity,
  Menu,
  X,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  TrendingUp,
  Server,
  FileText
} from "lucide-react";
import "./App.css";

type Page =
  | "dashboard"
  | "clients"
  | "wallets"
  | "payments"
  | "licenses"
  | "services"
  | "calls"
  | "support"
  | "admins"
  | "logs"
  | "settings";

const navigation = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "wallets", label: "Portefeuilles", icon: Wallet },
  { id: "payments", label: "Paiements", icon: CreditCard },
  { id: "licenses", label: "Licences", icon: ShieldCheck },
  { id: "services", label: "Services", icon: Server },
  { id: "calls", label: "Appels en direct", icon: Phone },
  { id: "support", label: "Support", icon: Headphones },
  { id: "admins", label: "Administrateurs", icon: ShieldCheck },
  { id: "logs", label: "Journal d'activité", icon: FileText },
  { id: "settings", label: "Paramètres", icon: Settings }
] as const;

const stats = [
  { label: "Clients inscrits", value: "0", change: "Comptes enregistrés", icon: Users },
  { label: "Revenus", value: "0,00 €", change: "Paiements confirmés", icon: TrendingUp },
  { label: "Appels actifs", value: "0", change: "Appels en cours", icon: Phone },
  { label: "Services actifs", value: "0", change: "Services disponibles", icon: Radio }
];

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [dark, setDark] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");

  const currentPage = navigation.find((item) => item.id === page);

  return (
    <div className={`admin-app ${dark ? "dark" : "light"}`}>
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">⚡</div>
          <div>
            <strong>FST-CALL</strong>
            <span>ADMINISTRATION</span>
          </div>
          <button className="close-sidebar" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">MENU PRINCIPAL</div>

        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? "active" : ""}`}
                onClick={() => {
                  setPage(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.id === "calls" && <i className="live-dot" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-avatar">A</div>
          <div className="admin-info">
            <strong>Administrateur</strong>
            <span>Accès administration</span>
          </div>
          <LogOut size={17} />
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebarOpen(true)}>
            <Menu />
          </button>

          <div className="breadcrumb">
            <span>FST-CALL</span>
            <b>/</b>
            <strong>{currentPage?.label}</strong>
          </div>

          <div className="top-actions">
            <div className="search-box">
              <Search size={17} />
              <input
                placeholder="Rechercher..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <button className="icon-button" onClick={() => setDark(!dark)}>
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button className="icon-button notification">
              <Bell size={19} />
            </button>
            <div className="top-avatar">A</div>
          </div>
        </header>

        <section className="page-content">
          <div className="welcome">
            <div>
              <span className="eyebrow">CENTRE DE CONTRÔLE</span>
              <h1>{currentPage?.label}</h1>
              <p>Bienvenue dans ton espace d'administration FST-CALL.</p>
            </div>
            <div className="system-status">
              <span className="status-dot" />
              Système opérationnel
            </div>
          </div>

          {page === "dashboard" ? (
            <>
              <div className="stats-grid">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <article className="stat-card" key={stat.label}>
                      <div className="stat-top">
                        <span>{stat.label}</span>
                        <div className="stat-icon"><Icon size={20} /></div>
                      </div>
                      <h2>{stat.value}</h2>
                      <p>{stat.change}</p>
                    </article>
                  );
                })}
              </div>

              <div className="dashboard-grid">
                <article className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Activité récente</h3>
                      <p>Les derniers événements de la plateforme</p>
                    </div>
                    <Activity size={20} />
                  </div>
                  <div className="empty-state">
                    <Activity size={34} />
                    <strong>Aucune activité pour le moment</strong>
                    <span>Les nouvelles opérations apparaîtront ici.</span>
                  </div>
                </article>

                <article className="panel quick-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Accès rapides</h3>
                      <p>Gestion de la plateforme</p>
                    </div>
                  </div>
                  {[
                    { label: "Gérer les clients", page: "clients" as Page, icon: Users },
                    { label: "Vérifier les paiements", page: "payments" as Page, icon: CreditCard },
                    { label: "Gérer les licences", page: "licenses" as Page, icon: ShieldCheck },
                    { label: "Voir les appels", page: "calls" as Page, icon: Phone }
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        className="quick-link"
                        key={item.page}
                        onClick={() => setPage(item.page)}
                      >
                        <Icon size={18} />
                        {item.label}
                        <span>→</span>
                      </button>
                    );
                  })}
                </article>
              </div>
            </>
          ) : (
            <article className="panel section-panel">
              <div className="empty-state">
                <div className="empty-icon">
                  {currentPage && <currentPage.icon size={32} />}
                </div>
                <h3>{currentPage?.label}</h3>
                <p>
                  Ce module est créé dans l'interface. La connexion aux données
                  et les actions de gestion seront ajoutées dans les prochaines étapes.
                </p>
              </div>
            </article>
          )}
        </section>
      </main>
    </div>
  );
}
