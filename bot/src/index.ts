import "dotenv/config";
import { Telegraf, Markup } from "telegraf";

const token = process.env.TELEGRAM_BOT_TOKEN;
const webAppUrl = process.env.CLIENT_URL;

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
      Markup.button.callback("🎧 Support", "support"),
      Markup.button.callback("❔ Aide", "help")
    ]
  ]);

bot.start(async (ctx) => {
  const firstName = ctx.from.first_name || "Utilisateur";

  await ctx.reply(
    `⚡ Bienvenue ${firstName} sur FST-CALL !\n\n` +
    "Votre espace de communications professionnelles : consultez votre compte, vos licences et l’assistance depuis une seule interface.\n\n" +
    "Choisissez une option pour continuer.",
    mainMenu()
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

bot.command("help", async (ctx) => {
  await ctx.reply(
    "✨ **Centre d’aide FST-CALL**\n\n" +
    "/start — Démarrer le bot\n" +
    "/menu — Afficher le menu principal\n" +
    "/id — Afficher votre identifiant Telegram\n" +
    "/help — Afficher cette aide",
    { parse_mode: "Markdown", ...mainMenu() }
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
    "💳 **Soldes & rechargement**\n\nConsultez vos soldes et contactez l’assistance pour connaître les modalités de rechargement disponibles.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("💳 Contacter le support", appUrl("support"))]
      ])
    }
  );
});

bot.action("stats", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    "📈 **Activité du compte**\n\nRetrouvez les informations de votre compte et l’état de vos services dans votre espace FST-CALL.",
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("📈 Voir mon activité", appUrl("history"))]
      ])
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
    { command: "help", description: "Centre d’aide" }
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
