import "dotenv/config";
import { Telegraf, Markup } from "telegraf";

const token = process.env.TELEGRAM_BOT_TOKEN;
const webAppUrl = process.env.CLIENT_URL;

if (!token) {
  throw new Error("❌ TELEGRAM_BOT_TOKEN manquant dans les variables Render.");
}

if (!webAppUrl || !webAppUrl.startsWith("https://")) {
  throw new Error("❌ CLIENT_URL doit contenir l'adresse HTTPS de la Mini App.");
}

const bot = new Telegraf(token);

// 🚀 Menu principal FST-CALL
const mainMenu = () =>
  Markup.inlineKeyboard([
    [Markup.button.webApp("🚀 Ouvrir FST-CALL", webAppUrl)],
    [
      Markup.button.callback("👤 Mon profil", "profile"),
      Markup.button.callback("📡 Services", "services")
    ],
    [
      Markup.button.callback("💳 Recharger", "recharge"),
      Markup.button.callback("📊 Statistiques", "stats")
    ],
    [
      Markup.button.callback("🎫 Support", "support"),
      Markup.button.callback("ℹ️ Aide", "help")
    ]
  ]);

// ✨ Message de bienvenue
bot.start(async (ctx) => {
  const firstName = ctx.from.first_name || "Utilisateur";

  await ctx.reply(
    `⚡✨ Bienvenue ${firstName} sur FST-CALL !\n\n` +
    `📡 Votre plateforme de communications.\n` +
    `💎 Gérez vos services depuis une seule interface.\n\n` +
    `🚀 Cliquez ci-dessous pour accéder à votre espace.`,
    mainMenu()
  );
});

// 🏠 Commande menu
bot.command("menu", async (ctx) => {
  await ctx.reply(
    "⚡ **FST-CALL — Menu principal**\n\nChoisissez une option :",
    {
      ...mainMenu(),
      parse_mode: "Markdown"
    }
  );
});

// 👤 Identifiant Telegram
bot.command("id", async (ctx) => {
  await ctx.reply(
    `🆔 Votre identifiant Telegram :\n\n\`${ctx.from.id}\``,
    { parse_mode: "Markdown" }
  );
});

// 📖 Aide
bot.command("help", async (ctx) => {
  await ctx.reply(
    "✨ **Centre d'aide FST-CALL**\n\n" +
    "🚀 /start — Démarrer le bot\n" +
    "🏠 /menu — Afficher le menu\n" +
    "🆔 /id — Votre identifiant Telegram\n" +
    "ℹ️ /help — Afficher cette aide",
    { parse_mode: "Markdown", ...mainMenu() }
  );
});

// 👤 Profil
bot.action("profile", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "👤 **Mon profil**\n\n" +
    "Consultez votre solde, vos licences et vos informations personnelles dans votre espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("👤 Voir mon profil", webAppUrl)]
      ])
    }
  );
});

// 📡 Services
bot.action("services", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "📡 **Services FST-CALL**\n\n" +
    "✨ Découvrez les services disponibles et leur configuration depuis votre Mini App.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("📡 Découvrir les services", webAppUrl)]
      ])
    }
  );
});

// 💳 Rechargement
bot.action("recharge", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "💎 **Rechargement du compte**\n\n" +
    "Consultez les options de paiement en cryptomonnaie dans votre espace sécurisé.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("💳 Recharger mon compte", webAppUrl)]
      ])
    }
  );
});

// 📊 Statistiques
bot.action("stats", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "📊 **Statistiques**\n\n" +
    "Retrouvez vos transactions et l'activité de votre compte dans FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("📊 Voir mes statistiques", webAppUrl)]
      ])
    }
  );
});

// 🎫 Support
bot.action("support", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "🎫 **Support FST-CALL**\n\n" +
    "Besoin d'aide ? Ouvrez votre espace pour consulter le support et vos demandes.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("🎫 Contacter le support", webAppUrl)]
      ])
    }
  );
});

// ℹ️ Aide depuis le menu
bot.action("help", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "✨ **Comment utiliser FST-CALL ?**\n\n" +
    "1️⃣ Ouvrez la Mini App.\n" +
    "2️⃣ Consultez votre profil et vos services.\n" +
    "3️⃣ Gérez vos rechargements et demandes de support.\n\n" +
    "⚡ Utilisez /menu pour revenir au menu principal.",
    { parse_mode: "Markdown", ...mainMenu() }
  );
});

// 🛡️ Gestion des erreurs
bot.catch((error) => {
  console.error("Erreur du bot FST-CALL :", error);
});

// 🚀 Démarrage
async function startBot() {
  await bot.telegram.setMyCommands([
    { command: "start", description: "🚀 Démarrer FST-CALL" },
    { command: "menu", description: "🏠 Menu principal" },
    { command: "id", description: "🆔 Mon identifiant Telegram" },
    { command: "help", description: "ℹ️ Aide" }
  ]);

  await bot.launch();
  console.log("⚡ FST-CALL Telegram Bot démarré !");
}

startBot().catch((error) => {
  console.error("❌ Impossible de démarrer FST-CALL :", error);
  process.exit(1);
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));