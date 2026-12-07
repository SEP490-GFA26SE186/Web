// Cau hinh chung cho stack E2E chay local (xem e2e/README.md).
// Moi cong / duong dan doi duoc bang bien moi truong de khong dung hang voi stack dev (3000 / 5173 / 8000).
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const E2E = {
  webPort: Number(process.env.E2E_WEB_PORT || 5174),
  apiPort: Number(process.env.E2E_API_PORT || 3100),
  payosPort: Number(process.env.E2E_PAYOS_PORT || 3199),
  aiProxyPort: Number(process.env.E2E_AI_PROXY_PORT || 8011),
  // ai/ chay mock (LLM / TTS / anh), vd: docker run -p 8010:8000 storyweaver-ai (README)
  aiUrl: process.env.E2E_AI_URL || "http://localhost:8010",
  // Thu muc api/ cua repo BE
  beApiDir: process.env.E2E_BE_API_DIR || path.resolve(here, "../../../StoryWeaverBE/BE/api"),
  // DB rieng cho E2E: global-setup XOA SACH roi seed lai, nen ten DB bat buoc chua "e2e"
  databaseUrl: process.env.E2E_DATABASE_URL || "postgresql://postgres:postgres@localhost:55432/storyweaver_e2e",
  redisUrl: process.env.E2E_REDIS_URL || "redis://localhost:56379/5",
  internalToken: process.env.E2E_INTERNAL_TOKEN || "e2e-internal-token",
  // Khoa payOS gia: chi dung giua api va fake-payos.mjs
  payos: { clientId: "e2e-client", apiKey: "e2e-api-key", checksumKey: "e2e-checksum-key" },
};

export const webUrl = `http://localhost:${E2E.webPort}`;
export const apiUrl = `http://localhost:${E2E.apiPort}/api/v1`;
export const payosUrl = `http://localhost:${E2E.payosPort}`;
export const aiProxyUrl = `http://localhost:${E2E.aiProxyPort}`;

/** Env cho api + worker cua BE (ghi de api/.env: dotenv khong de bien da co). */
export const beEnv = () => ({
  ...process.env,
  NODE_ENV: "development",
  PORT: String(E2E.apiPort),
  DATABASE_URL: E2E.databaseUrl,
  DIRECT_URL: E2E.databaseUrl,
  REDIS_URL: E2E.redisUrl,
  JWT_SECRET: "e2e-only-secret",
  CORS_ORIGIN: webUrl,
  WEB_URL: webUrl,
  APP_URL: webUrl,
  // Cron (cap credit, dong don qua han, mo khoa doanh thu) chay moi 6 giay thay vi 15 phut
  BILLING_CYCLE_MINUTES: "0.1",
  AI_SERVICE_URL: aiProxyUrl,
  INTERNAL_TOKEN: E2E.internalToken,
  // Khong gui email that: Brevo / SMTP rong -> BE in mail ra log
  BREVO_API_KEY: "",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  // payOS gia
  PAYOS_BASE_URL: payosUrl,
  PAYOS_CLIENT_ID: E2E.payos.clientId,
  PAYOS_API_KEY: E2E.payos.apiKey,
  PAYOS_CHECKSUM_KEY: E2E.payos.checksumKey,
  // Cloudinary gia: chi de BE tra link co chu ky (anh khong tai duoc, nhung <img> co src -> test thay cho anh)
  CLOUDINARY_CLOUD_NAME: "e2e-cloud",
  CLOUDINARY_API_SECRET: "e2e-secret",
  CLOUDINARY_FOLDER: "e2e",
});
