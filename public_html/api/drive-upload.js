import { createSign, randomUUID } from "node:crypto";
import { json, supabaseConfig, supabaseRequest } from "../lib/supabase.js";

async function accessToken(credentials) {
  const oauth = {
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID,
    client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN,
    grant_type: "refresh_token",
  };
  if (oauth.client_id && oauth.client_secret && oauth.refresh_token) {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(oauth),
    });
    const token = await response.json();
    if (!response.ok || !token.access_token) throw new Error("Google Drive OAuth refresh failed");
    return token.access_token;
  }
  if (!credentials?.client_email || !credentials?.private_key) throw new Error("Google Drive credentials are not configured");
  const issuedAt = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: credentials.client_email,
    scope: "https://www.googleapis.com/auth/drive.file",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600,
  })}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const assertion = `${unsigned}.${signer.sign(credentials.private_key, "base64url")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const token = await response.json();
  if (!response.ok || !token.access_token) throw new Error("Google Drive authentication failed");
  return token.access_token;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  const bearer = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!bearer) return json(res, 401, { error: "خاصك تسجل الدخول." });
  try {
    const { url, key } = supabaseConfig();
    const userResponse = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${bearer}` } });
    const user = userResponse.ok ? await userResponse.json() : null;
    if (!user?.id) return json(res, 401, { error: "انتهت جلسة الدخول." });
    const admin = await supabaseRequest(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1`);
    if (!admin?.length) return json(res, 403, { error: "ما عندكش صلاحية الإدارة." });

    const { name, mimeType, data } = req.body || {};
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
    if (!allowedTypes.has(mimeType) || typeof data !== "string" || !data || data.length > 4_200_000) {
      return json(res, 422, { error: "اختار صورة JPG أو PNG أو WebP أو GIF أصغر من 3 MB." });
    }
    const bytes = Buffer.from(data, "base64");
    if (!bytes.length || bytes.length > 3_100_000) return json(res, 422, { error: "حجم الصورة كبير؛ الحد 3 MB." });

    const serviceCredentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");
    const token = await accessToken(serviceCredentials);
    const boundary = `hb-souq-${randomUUID()}`;
    const metadata = { name: String(name || `product-${Date.now()}`).slice(0, 180), mimeType, ...(process.env.GOOGLE_DRIVE_FOLDER_ID ? { parents: [process.env.GOOGLE_DRIVE_FOLDER_ID] } : {}) };
    const payload = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const uploaded = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
      body: payload,
    });
    const file = await uploaded.json();
    if (!uploaded.ok || !file.id) throw new Error("Google Drive upload failed");
    const permission = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/permissions?supportsAllDrives=true`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ type: "anyone", role: "reader" }),
    });
    if (!permission.ok) throw new Error("Could not make the product image publicly viewable");
    return json(res, 201, { ok: true, id: file.id, url: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view` });
  } catch (error) {
    console.error("Drive upload error", error.message);
    return json(res, 503, { error: "تعذر رفع الصورة إلى Google Drive. راجع إعدادات Drive في Vercel." });
  }
}
