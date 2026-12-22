
import {
  Activity,
  LayoutDashboard,
  Users,
  Wallet,
  Phone,
  RadioTower,
  Headphones,
  Globe,
  CreditCard,
  Bot,
  Settings,
  ClipboardList,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";

export type AdminPage =
  | "overview"
  | "clients"
  | "tickets"
  | "sip"
  | "campaigns"
  | "p1"
  | "did"
  | "finances"
  | "bot"
  | "settings"
  | "logs";

type Props = {
  activePage: AdminPage;
  onNavigate: (page: AdminPage) => void;
  openTickets?: number;
  totalClients?: number;
};

const sections = [
  {
    title: "GÉNÉRAL",
    items: [
      { id: "overview", label: "Tableau de bord", icon: LayoutDashboard },
      { id: "clients", label: "Clients", icon: Users },
      { id: "finances", label: "Finances", icon: Wallet },
    ],
  },
  {
    title: "TÉLÉPHONIE",
    items: [
      { id: "sip", label: "Comptes SIP", icon: Phone },
      { id: "campaigns", label: "Campagnes", icon: RadioTower },
      { id: "p1", label: "Press 1", icon: Activity },
      { id: "did", label: "Numéros DID", icon: Globe },
    ],
  },
  {
    title: "SERVICES",
    items: [
      { id: "tickets", label: "Support", icon: Headphones },
      { id: "bot", label: "Bot Telegram", icon: Bot },
      { id: "settings", label: "Paramètres", icon: Settings },
      { id: "logs", label: "Journal d'activité", icon: ClipboardList },
    ],
  },
] as const;

export default function AdminNavigation({
  activePage,
  onNavigate,
  openTickets = 0,
  totalClients = 0,
}: Props) {
  return (
    <nav className="admin-nav" aria-label="Navigation administrateur">
      {sections.map((section) => (
        <div className="admin-nav-section" key={section.title}>
          <p className="admin-section-caption">{section.title}</p>

          {section.items.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;

            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav-item${active ? " active" : ""}`}
                onClick={() => onNavigate(item.id as AdminPage)}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.id === "clients" && totalClients > 0 && (
                  <span className="nav-count">{totalClients}</span>
                )}

                {item.id === "tickets" && openTickets > 0 && (
                  <span className="nav-count alert-count">
                    {openTickets}
                  </span>
                )}

                {active && <ChevronRight size={15} />}
              </button>
            );
          })}
        </div>
      ))}

      <div className="admin-navigation-security">
        <ShieldCheck size={16} />
        <span>Accès superadministrateur</span>
      </div>
    </nav>
  );
}
