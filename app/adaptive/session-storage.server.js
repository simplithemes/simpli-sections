import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
const prefix = "simpli.enc.v1.";
export function protectRow(row, mode, encodedKey) {
  const result = { ...row },
    key = encodedKey ? Buffer.from(encodedKey, "base64") : null;
  if (key && key.length !== 32)
    throw Error("Session encryption requires a base64-encoded 32-byte key.");
  for (const field of ["accessToken", "refreshToken"]) {
    const token = row[field];
    if (!token) continue;
    const context = Buffer.from(JSON.stringify([row.shop, row.id, field]));
    if (mode === "seal" && key) {
      const nonce = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key, nonce);
      cipher.setAAD(context);
      const ciphertext = Buffer.concat([
        cipher.update(token, "utf8"),
        cipher.final(),
      ]);
      result[field] =
        prefix +
        Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString(
          "base64",
        );
    }
    if (mode === "open" && token.startsWith(prefix)) {
      if (!key) throw Error("Session decryption key is unavailable.");
      const bytes = Buffer.from(token.slice(prefix.length), "base64");
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        bytes.subarray(0, 12),
      );
      decipher.setAAD(context);
      decipher.setAuthTag(bytes.subarray(12, 28));
      result[field] = Buffer.concat([
        decipher.update(bytes.subarray(28)),
        decipher.final(),
      ]).toString("utf8");
    }
  }
  return result;
}
export class ProtectedSessionStorage extends PrismaSessionStorage {
  sessionToRow(session) {
    return protectRow(
      super.sessionToRow(session),
      "seal",
      process.env.SESSION_ENCRYPTION_KEY,
    );
  }
  rowToSession(row) {
    return super.rowToSession(
      protectRow(row, "open", process.env.SESSION_ENCRYPTION_KEY),
    );
  }
}
