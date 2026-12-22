
import crypto from "crypto";

const MAX_INIT_DATA_LENGTH = 16_384;
const MAX_AUTH_AGE_SECONDS = 3600;

export function verifyTelegramInitData(
  initData: string
): Record<string, string> | null {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;

    if (
      !token ||
      typeof initData !== "string" ||
      initData.length === 0 ||
      initData.length > MAX_INIT_DATA_LENGTH
    ) {
      return null;
    }

    const params = new URLSearchParams(initData);

    // Reject duplicated parameters.
    const entries = [...params.entries()];
    const keys = entries.map(([key]) => key);

    if (new Set(keys).size !== keys.length) {
      return null;
    }

    const receivedHash = params.get("hash");

    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
      return null;
    }

    const userData = params.get("user");

    if (!userData) {
      return null;
    }

    const telegramUser = JSON.parse(userData);

    if (
      !telegramUser ||
      typeof telegramUser !== "object" ||
      !Number.isSafeInteger(telegramUser.id) ||
      telegramUser.id <= 0
    ) {
      return null;
    }

    const dataCheckString = entries
      .filter(([key]) => key !== "hash")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(token)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest();

    const received = Buffer.from(receivedHash, "hex");

    if (
      received.length !== calculatedHash.length ||
      !crypto.timingSafeEqual(received, calculatedHash)
    ) {
      return null;
    }

    const authDate = Number(params.get("auth_date"));
    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isSafeInteger(authDate) ||
      authDate <= 0 ||
      authDate > now + 60 ||
      now - authDate > MAX_AUTH_AGE_SECONDS
    ) {
      return null;
    }

    return Object.fromEntries(entries);
  } catch {
    return null;
  }
}
