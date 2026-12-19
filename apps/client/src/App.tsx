
import { useState } from "react";

type Page = "home" | "profile" | "services" | "licenses" | "support";

export default function App() {
  const [page, setPage] = useState<Page>("home");

  const titles: Record<Page, string> = {
    home: "Bienvenue sur FST-CALL",
    profile: "Mon profil",
    services: "Mes services",
    licenses: "Mes licences",
    support: "Centre de support"
  };

  return (
    <div className="app">
      <header className="header">
        <div className="logo animated">⚡</div>
        <div>
          <h1>FST-CALL</h1>
          <p>📡 Trinity Communications</p>
        </div>
        <span className="online"><span /> En ligne</span>
      </header>

      <main>
        <div className="welcome">
          <span className="eyebrow">✨ YOUR COMMUNICATION SPACE</span>
          <h2>{titles[page]}</h2>
          <p>🚀 La qualité au cœur de vos communications.</p>
        </div>

        {page === "home" && (
          <>
            <section className="balance-card">
              <div className="balance-top">
                <span>💎 SOLDE PRINCIPAL</span>
                <span className="pulse">● ACTIF</span>
              </div>
              <div className="balance">0.00 €</div>
              <p>Votre espace financier FST-CALL</p>
              <button onClick={() => setPage("profile")}>
                👤 Mon compte →
              </button>
            </section>

            <div className="stats">
              <div className="stat-card">
                <span>📨</span>
                <strong>0.00 €</strong>
                <small>Solde SMS</small>
              </div>
              <div className="stat-card">
                <span>☎️</span>
                <strong>0.00 €</strong>
                <small>Solde téléphone</small>
              </div>
            </div>

            <h3>✨ Accès rapide</h3>
            <div className="menu-grid">
              <button onClick={() => setPage("services")}>
                <span>📡</span>Services
              </button>
              <button onClick={() => setPage("licenses")}>
                <span>💎</span>Licences
              </button>
              <button onClick={() => setPage("profile")}>
                <span>👤</span>Profil
              </button>
              <button onClick={() => setPage("support")}>
                <span>🎫</span>Support
              </button>
            </div>
          </>
        )}

        {page === "profile" && (
          <section className="panel">
            <h3>👤 Informations du compte</h3>
            <p>Compte : <strong>Client FST-CALL</strong></p>
            <p>💰 Solde principal : 0.00 €</p>
            <p>📨 Solde SMS : 0.00 €</p>
            <p>☎️ Solde téléphone : 0.00 €</p>
            <p>🛡️ Statut : Compte actif</p>
          </section>
        )}

        {page === "services" && (
          <section className="panel">
            <h3>📡 Nos services</h3>
            <div className="service-item">📨 SMS professionnels</div>
            <div className="service-item">☎️ Téléphonie autorisée</div>
            <div className="service-item">🌍 Solutions internationales</div>
          </section>
        )}

        {page === "licenses" && (
          <section className="panel">
            <h3>💎 Mes licences</h3>
            <div className="service-item">
              📨 Licence Sender SMS
              <span className="status">Non activée</span>
            </div>
            <div className="service-item">
              ☎️ Licence téléphonie
              <span className="status">Non activée</span>
            </div>
          </section>
        )}

        {page === "support" && (
          <section className="panel">
            <h3>🎫 Centre de support</h3>
            <p>Notre équipe est là pour vous aider ! ✨</p>
            <p>📩 Les demandes de support seront disponibles prochainement.</p>
          </section>
        )}
      </main>

      <nav className="bottom-nav">
        <button className={page === "home" ? "selected" : ""} onClick={() => setPage("home")}>
          <span>🏠</span>Accueil
        </button>
        <button className={page === "services" ? "selected" : ""} onClick={() => setPage("services")}>
          <span>📡</span>Services
        </button>
        <button className={page === "licenses" ? "selected" : ""} onClick={() => setPage("licenses")}>
          <span>💎</span>Licences
        </button>
        <button className={page === "profile" ? "selected" : ""} onClick={() => setPage("profile")}>
          <span>👤</span>Profil
        </button>
      </nav>
    </div>
  );
}
