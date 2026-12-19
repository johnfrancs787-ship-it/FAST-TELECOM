import "dotenv/config";
import { Telegraf, Markup } from "telegraf";

const token = process.env.TELEGRAM_BOT_TOKEN;
const webAppUrl = process.env.CLIENT_URL;
const adminUrl = process.env.ADMIN_URL;
const adminIds = new Set(
  (process.env.TELEGRAM_ADMIN_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
);

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN manquant dans les variables d’environnement.");
}

if (!webAppUrl || !webAppUrl.startsWith("https://")) {
  throw new Error("CLIENT_URL doit contenir l’adresse HTTPS de la Mini App.");
}

const bot = new Telegraf(token);
const appUrl = (page: string) => {
  const url = new URL(webAppUrl);
  url.searchParams.set("page", page);
  return url.toString();
};

const mainMenu = () =>
  Markup.inlineKeyboard([
    [Markup.button.webApp("⚡ Ouvrir mon espace", webAppUrl)],
    [
      Markup.button.callback("👤 Mon profil", "profile"),
      Markup.button.callback("🔗 Nos services", "services")
    ],
    [
      Markup.button.callback("💳 Soldes & rechargement", "recharge"),
      Markup.button.callback("📈 Activité", "stats")
    ],
    [
      Markup.button.callback("🎫 Mes licences", "licenses"),
      Markup.button.callback("🎧 Support", "support"),
      Markup.button.callback("👥 Agents", "agents")
    ]
  ]);

const startMenu = () =>
  Markup.inlineKeyboard([
    [Markup.button.webApp("📱 Continuer dans la Mini App", webAppUrl)],
    [Markup.button.callback("💬 Continuer dans le bot", "bot_continue")]
  ]);

const botMenu = () =>
  Markup.inlineKeyboard([
    [
      Markup.button.callback("👤 Mon profil", "profile"),
      Markup.button.callback("💰 Mes soldes", "recharge")
    ],
    [
      Markup.button.callback("🔗 Nos services", "services"),
      Markup.button.callback("📊 Statistiques", "stats")
    ],
    [
      Markup.button.callback("🎫 Mes licences", "licenses"),
      Markup.button.callback("👥 Agents support", "agents"),
      Markup.button.callback("🎧 Support", "support")
    ],
    [Markup.button.webApp("📱 Ouvrir la Mini App", webAppUrl)]
  ]);

bot.start(async (ctx) => {
  const firstName = ctx.from.first_name || "Utilisateur";

  await ctx.reply(
    `⚡✨ Bienvenue ${firstName} sur FST-CALL !\n\n` +
    "📡 Votre plateforme de communications.\n" +
    "💎 Gérez vos services depuis une seule interface.\n\n" +
    "🚀 Choisissez comment continuer : dans le bot ou la Mini App.",
    startMenu()
  );
});

bot.command("menu", async (ctx) => {
  await ctx.reply(
    "⚡ **FST-CALL — Menu principal**\n\nConsultez votre compte et les services disponibles :",
    {
      ...mainMenu(),
      parse_mode: "Markdown"
    }
  );
});

bot.command("id", async (ctx) => {
  await ctx.reply(
    `🆔 Votre identifiant Telegram :\n\n\`${ctx.from.id}\``,
    { parse_mode: "Markdown" }
  );
});

bot.command("admin", async (ctx) => {
  if (!adminIds.has(String(ctx.from.id))) {
    await ctx.reply("⛔ Cette commande est réservée aux administrateurs.");
    return;
  }

  if (!adminUrl || !adminUrl.startsWith("https://")) {
    await ctx.reply("⚠️ Le portail administrateur n’est pas encore configuré.");
    return;
  }

  await ctx.reply(
    "🔐 Portail d’administration FST-CALL\n\nConnecte-toi avec ton compte Telegram administrateur.",
    Markup.inlineKeyboard([[Markup.button.webApp("🛡️ Ouvrir le portail admin", adminUrl)]])
  );
});

bot.command("help", async (ctx) => {
  await ctx.reply(
    "✨ **Centre d’aide FST-CALL**\n\n" +
    "/start — Démarrer le bot\n" +
    "/menu — Afficher le menu principal\n" +
    "/stats — Statistiques du compte\n" +
    "/agents — Agents support\n" +
    "/admin — Portail administrateur\n" +
    "/id — Afficher votre identifiant Telegram\n" +
    "/help — Afficher cette aide",
    { parse_mode: "Markdown", ...mainMenu() }
  );
});

bot.action("bot_continue", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "💬 **Tu continues dans le bot FST-CALL.**\n\n" +
    "Choisis une rubrique ci-dessous. Tu peux aussi ouvrir la Mini App à tout moment.",
    { parse_mode: "Markdown", ...botMenu() }
  );
});

bot.action("profile", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "👤 **Mon profil**\n\nRetrouvez les informations de votre compte, vos soldes et l’état de vos licences dans votre espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("👤 Ouvrir mon profil", appUrl("profile"))]
      ])
    }
  );
});

bot.action("licenses", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "🎫 **Mes licences**\n\nConsulte l’état de tes licences dans ton espace client FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.webApp("🎫 Voir mes licences", appUrl("licenses"))]])
    }
  );
});

bot.action("services", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "🔗 **Services FST-CALL**\n\nConsultez les options de messagerie professionnelle et de téléphonie avec identités vérifiées. Les envois sont réservés aux destinataires autorisés.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("🔗 Découvrir les services", appUrl("services"))]
      ])
    }
  );
});

bot.action("recharge", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "💰 **Soldes & rechargement**\n\nConsulte tes soldes depuis ton profil. Pour connaître les modalités de rechargement disponibles, contacte l’assistance.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("💰 Voir mes soldes", appUrl("profile"))],
        [Markup.button.webApp("🎧 Contacter le support", appUrl("support"))]
      ])
    }
  );
});

bot.action("stats", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "📊 **Statistiques du compte**\n\nConsulte tes soldes, tes transactions, tes licences actives et tes demandes support dans ton espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.webApp("📊 Ouvrir mes statistiques", appUrl("stats"))]])
    }
  );
});

bot.action("agents", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "👥 **Agents support**\n\nRetrouve les informations de l’équipe support et ouvre un ticket depuis ton espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.webApp("👥 Voir les agents", appUrl("agents"))]])
    }
  );
});

bot.command("agents", async (ctx) => {
  await ctx.reply(
    "👥 **Agents support**\n\nRetrouve les informations de l’équipe support et ouvre un ticket depuis ton espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.webApp("👥 Voir les agents", appUrl("agents"))]])
    }
  );
});

bot.command("stats", async (ctx) => {
  await ctx.reply(
    "📊 **Statistiques du compte**\n\nConsulte tes soldes, tes transactions, tes licences actives et tes demandes support.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.webApp("📊 Ouvrir mes statistiques", appUrl("stats"))]])
    }
  );
});

bot.action("support", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "🎧 **Support FST-CALL**\n\nBesoin d’aide ? Ouvrez votre espace pour contacter l’équipe support au sujet de votre compte ou de vos services.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("🎧 Accéder au support", appUrl("support"))]
      ])
    }
  );
});

bot.action("help", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "✨ **Comment utiliser FST-CALL ?**\n\n" +
    "1. Ouvrez votre espace client.\n" +
    "2. Consultez votre profil, vos soldes et vos licences.\n" +
    "3. Retrouvez les services disponibles ou contactez le support.\n\n" +
    "Utilisez /menu pour revenir au menu principal.",
    { parse_mode: "Markdown", ...mainMenu() }
  );
});

bot.catch((error) => {
  console.error("Erreur du bot FST-CALL :", error);
});

async function startBot() {
  await bot.telegram.setMyCommands([
    { command: "start", description: "Démarrer FST-CALL" },
    { command: "menu", description: "Afficher le menu principal" },
    { command: "id", description: "Mon identifiant Telegram" },
    { command: "help", description: "Centre d’aide" },
    { command: "agents", description: "Agents support" },
    { command: "stats", description: "Statistiques du compte" },
    { command: "admin", description: "Portail administrateur" }
  ]);

  await bot.launch();
  console.log("FST-CALL Telegram Bot démarré.");
}

startBot().catch((error) => {
  console.error("Impossible de démarrer FST-CALL :", error);
  process.exit(1);
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
