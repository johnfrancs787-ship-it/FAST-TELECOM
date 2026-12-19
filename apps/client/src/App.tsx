
import { useState } from "react";

type Page = "home" | "profile" | "services" | "licenses" | "support";

export default function App() {
  const [page, setPage] = useState<Page>("home");

  const user = {
    name: "fastch",
    role: "Client",
    mainBalance: "0.00",
    smsBalance: "0.00",
    phoneBalance: "Licence requise",
    telegramId: "7767329349",
  };

  const menu = [
    { id: "home", icon: "🏠", label: "Accueil" },
    { id: "services", icon: "⚡", label: "Services" },
    { id: "licenses", icon: "🎫", label: "Licences" },
    { id: "profile", icon: "👤", label: "Profil" },
    { id: "support", icon: "💬", label: "Support" },
  ] as const;

  return (
    <div className="app-container">
      <header className="top-header">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          <div>
            <h1>FST-CALL</h1>
            <small>TELECOM PLATFORM</small>
          </div>
        </div>
        <span className="online-status">
          <span className="status-dot" /> ONLINE
        </span>
      </header>

      <main className="main-content">
        {page === "home" && (
          <>
            <section className="hero">
              <p>Bienvenue sur FST-CALL 👋</p>
              <h2>Bonjour, {user.name} !</h2>
              <span>Votre espace télécom personnel</span>
            </section>

            <section className="main-balance">
              <span>💰 SOLDE PRINCIPAL</span>
              <h2>{user.mainBalance} €</h2>
              <small>Votre portefeuille FST-CALL</small>
              <div className="balance-actions">
                <button onClick={() => setPage("services")}>
                  ⚡ Services
                </button>
                <button onClick={() => setPage("profile")}>
                  👤 Mon profil
                </button>
              </div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <span>📨</span>
                <small>Solde SMS</small>
                <strong>{user.smsBalance} €</strong>
              </div>
              <div className="stat-card">
                <span>☎️</span>
                <small>Téléphone</small>
                <strong>Non activé</strong>
              </div>
              <div className="stat-card">
                <span>📊</span>
                <small>SMS envoyés</small>
                <strong>0</strong>
              </div>
              <div className="stat-card">
                <span>🎫</span>
                <small>Licences</small>
                <strong>0 active</strong>
              </div>
            </section>

            <section className="menu-section">
              <h3>🚀 Accès rapide</h3>
              <div className="menu-grid">
                {menu.filter((item) => item.id !== "home").map((item) => (
                  <button
                    className="menu-button"
                    key={item.id}
                    onClick={() => setPage(item.id)}
                  >
                    <span>{item.icon}</span>
                    <strong>{item.label}</strong>
                    <small>Accéder →</small>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {page === "profile" && (
          <section className="content-panel">
            <h2>👤 Mon profil</h2>
            <p>Informations de votre compte</p>
            <div className="info-row"><span>Compte</span><strong>{user.name}</strong></div>
            <div className="info-row"><span>Rôle</span><strong>{user.role}</strong></div>
            <div className="info-row"><span>ID Telegram</span><strong>{user.telegramId}</strong></div>
            <div className="info-row"><span>Solde principal</span><strong>{user.mainBalance} €</strong></div>
            <div className="info-row"><span>Solde SMS</span><strong>{user.smsBalance} €</strong></div>
            <div className="info-row"><span>Téléphone</span><strong>{user.phoneBalance}</strong></div>
          </section>
        )}

        {page === "services" && (
          <section className="content-panel">
            <h2>⚡ Nos services</h2>
            <p>Découvrez les services disponibles sur FST-CALL.</p>
            <div className="service-item">
              <span>📨</span>
              <div><strong>SMS professionnel</strong><small>Messagerie pour destinataires autorisés et consentants.</small></div>
            </div>
            <div className="service-item">
              <span>☎️</span>
              <div><strong>Téléphonie</strong><small>Appels via lignes et identités vérifiées.</small></div>
            </div>
            <div className="service-item">
              <span>🎫</span>
              <div><strong>Licences</strong><small>Gestion de vos licences et abonnements.</small></div>
            </div>
          </section>
        )}

        {page === "licenses" && (
          <section className="content-panel">
            <h2>🎫 Mes licences</h2>
            <p>État actuel de vos licences</p>
            <div className="service-item">
              <span>📨</span>
              <div><strong>Sender SMS</strong><small>Non activée</small></div>
              <span>🔒</span>
            </div>
            <div className="service-item">
              <span>☎️</span>
              <div><strong>Téléphonie</strong><small>Non activée</small></div>
              <span>🔒</span>
            </div>
          </section>
        )}

        {page === "support" && (
          <section className="content-panel">
            <h2>💬 Support</h2>
            <p>Besoin d'aide ? Notre équipe est là pour vous accompagner.</p>
            <div className="service-item">
              <span>🎧</span>
              <div><strong>Assistance client</strong><small>Contactez notre équipe depuis Telegram.</small></div>
            </div>
            <p className="support-note">Un système de tickets sera ajouté prochainement.</p>
          </section>
        )}
      </main>

      <nav className="bottom-nav">
        {menu.map((item) => (
          <button
            key={item.id}
            className={page === item.id ? "nav-item active" : "nav-item"}
            onClick={() => setPage(item.id)}
          >
            <span>{item.icon}</span>
            <small>{item.label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
