
import {
  Activity,
  Bot,
  CreditCard,
  Globe,
  Phone,
  RadioTower,
  Settings,
  ClipboardList,
} from "lucide-react";

import type { AdminPage } from "./AdminNavigation";

type Props = {
  page: AdminPage;
};

type ServiceConfig = {
  title: string;
  description: string;
  icon: typeof Phone;
  sections: string[];
};

const servicePages: Record<
  Exclude<AdminPage, "overview" | "clients" | "tickets">,
  ServiceConfig
> = {
  sip: {
    title: "Gestion des comptes SIP",
    description:
      "Fournisseurs, identifiants, état d'enregistrement et disponibilité des lignes.",
    icon: Phone,
    sections: [
      "Comptes SIP des clients",
      "État REGISTER et disponibilité",
      "Fournisseurs et connexions",
      "Historique des erreurs",
    ],
  },

  campaigns: {
    title: "Gestion des campagnes",
    description:
      "Supervision des campagnes et suivi des appels autorisés.",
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
    description:
      "Configuration et supervision des campagnes avec consentement des destinataires.",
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
    description:
      "Catalogue, commandes, attribution et suivi des numéros.",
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
    description:
      "Suivi des paiements, transactions et opérations des comptes clients.",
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
    description:
      "Supervision du bot et de ses connexions avec la mini-application.",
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
    description:
      "Configuration générale et sécurité de la plateforme.",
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
    description:
      "Traçabilité des actions administratives et événements système.",
    icon: ClipboardList,
    sections: [
      "Actions administratives",
      "Événements API",
      "Erreurs système",
      "Historique de sécurité",
    ],
  },
};

export default function AdminServicePages({ page }: Props) {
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
          <span className="admin-eyebrow">
            FST-CALL / ADMINISTRATION
          </span>

          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>

        <span className="admin-service-icon">
          <Icon size={24} />
        </span>
      </div>

      <div className="admin-service-grid">
        {config.sections.map((section) => (
          <article
            className="admin-service-card"
            key={section}
          >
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
          <strong>Connexion aux services</strong>

          <p>
            Cette rubrique est préparée. Les données et les actions
            seront activées après le raccordement de son service API.
          </p>
        </div>
      </div>
    </section>
  );
}
