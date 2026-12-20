import { json, supabaseConfig, supabaseRequest } from "../lib/supabase.js";

async function authUser(token) {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
  if (!response.ok) return null;
  return response.json();
}

function productFields(input, partial = false) {
  const result = {};
  const fields = ["name", "slug", "sku", "short_description", "description", "image"];
  for (const field of fields) if (input[field] !== undefined) result[field] = String(input[field]).trim();
  for (const field of ["category_id", "price", "sale_price", "stock"]) {
    if (input[field] !== undefined) result[field] = input[field] === "" || input[field] === null ? null : Number(input[field]);
  }
  for (const field of ["manage_stock", "allow_backorders", "status"]) if (input[field] !== undefined) result[field] = Boolean(input[field]);
  if (!partial && (!result.name || !result.slug || !Number.isFinite(result.price) || result.price < 0)) throw new Error("اسم المنتج والرابط والثمن مطلوبين.");
  if (result.sale_price !== undefined && result.sale_price !== null && (!Number.isFinite(result.sale_price) || result.sale_price < 0)) throw new Error("ثمن التخفيض غير صالح.");
  return result;
}

export default async function handler(req, res) {
  const action = String(req.query.action || "");
  if (req.method === "POST" && action === "login") {
    try {
      const { url } = supabaseConfig();
      const anon = process.env.SUPABASE_ANON_KEY;
      if (!anon) return json(res, 503, { error: "Supabase anonymous key is not configured" });
      const login = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
        body: JSON.stringify({ email: String(req.body?.email || ""), password: String(req.body?.password || "") }),
      });
      const session = await login.json();
      if (!login.ok || !session.access_token) return json(res, 401, { error: "بيانات الدخول غير صحيحة." });
      const user = await authUser(session.access_token);
      const admins = user?.id ? await supabaseRequest(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1`) : [];
      if (!admins?.length) return json(res, 403, { error: "هذا الحساب ما عندوش صلاحية الإدارة." });
      return json(res, 200, { access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in, user: { email: user.email } });
    } catch (error) {
      console.error("Admin login error", error.message);
      return json(res, 503, { error: "تعذر الاتصال بخدمة تسجيل الدخول." });
    }
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return json(res, 401, { error: "خاصك تسجل الدخول." });
  try {
    const user = await authUser(token);
    if (!user?.id) return json(res, 401, { error: "انتهت جلسة الدخول." });
    const admins = await supabaseRequest(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1`);
    if (!admins?.length) return json(res, 403, { error: "ما عندكش صلاحية الإدارة." });

    if (action === "orders" && req.method === "GET") {
      const orders = await supabaseRequest("orders?select=*,order_items(*)&order=created_at.desc&limit=200");
      return json(res, 200, { orders: orders || [] });
    }
    if (action === "orders" && req.method === "PATCH") {
      const id = Number(req.body?.id); const status = String(req.body?.status || "");
      if (!Number.isInteger(id) || !["pending", "confirmed", "processing", "shipped", "completed", "cancelled"].includes(status)) return json(res, 422, { error: "حالة الطلب غير صالحة." });
      await supabaseRequest(`orders?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status }) });
      return json(res, 200, { ok: true });
    }
    if (action === "products" && req.method === "GET") {
      const products = await supabaseRequest("products?select=*&order=created_at.desc&limit=500");
      return json(res, 200, { products: products || [] });
    }
    if (action === "products" && req.method === "POST") {
      const product = productFields(req.body || {});
      const rows = await supabaseRequest("products", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(product) });
      return json(res, 201, { product: rows?.[0] });
    }
    if (action === "products" && req.method === "PATCH") {
      const id = Number(req.body?.id); if (!Number.isInteger(id)) return json(res, 422, { error: "معرّف المنتج غير صالح." });
      const product = productFields(req.body || {}, true);
      await supabaseRequest(`products?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(product) });
      return json(res, 200, { ok: true });
    }
    if (action === "products" && req.method === "DELETE") {
      const id = Number(req.body?.id); if (!Number.isInteger(id)) return json(res, 422, { error: "معرّف المنتج غير صالح." });
      await supabaseRequest(`products?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: "Unsupported admin action" });
  } catch (error) {
    console.error("Admin API error", error.message);
    return json(res, 400, { error: error.message || "تعذر تنفيذ العملية." });
  }
}
