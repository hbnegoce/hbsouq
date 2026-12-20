import { json, supabaseConfig, supabaseRequest } from "../lib/supabase.js";

const phonePattern = /^(0[5-7][0-9]{8}|\+212[5-7][0-9]{8}|00212[5-7][0-9]{8})$/;

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  const forwarded = req.headers["x-forwarded-for"] || "unknown";
  const ip = String(forwarded).split(",")[0].trim();
  const now = Date.now();
  globalThis.orderRateLimits ||= new Map();
  if (globalThis.orderRateLimits.size > 5000) {
    for (const [key, value] of globalThis.orderRateLimits) if (value.expires < now) globalThis.orderRateLimits.delete(key);
  }
  const bucket = globalThis.orderRateLimits.get(ip) || { count: 0, expires: now + 60_000 };
  if (bucket.expires < now) { bucket.count = 0; bucket.expires = now + 60_000; }
  if (++bucket.count > 8) return json(res, 429, { error: "حاول مرة أخرى بعد قليل." });
  globalThis.orderRateLimits.set(ip, bucket);

  const input = req.body || {};
  const name = String(input.name || "").trim();
  const phone = String(input.phone || "").trim();
  const address = String(input.address || "").trim();
  const productId = Number(input.product_id);
  const variantId = input.variant_id ? Number(input.variant_id) : null;
  const quantity = Number(input.quantity);
  if (name.length < 2 || name.length > 255 || !phonePattern.test(phone) || address.length > 2000 || !Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || (variantId !== null && !Number.isInteger(variantId))) {
    return json(res, 422, { error: "راجع الاسم ورقم الهاتف والمنتج والكمية." });
  }

  try {
    const orderResult = await supabaseRequest("rpc/create_store_order", {
      method: "POST",
      body: JSON.stringify({ p_name: name, p_phone: phone, p_address: address || null, p_product_id: productId, p_variant_id: variantId, p_quantity: quantity }),
    });
    const order = Array.isArray(orderResult) ? orderResult[0] : orderResult;
    if (!order?.order_number) throw new Error("Order function returned no order number");

    let sheetSynced = false;
    const webhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
    const token = process.env.ORDER_WEBHOOK_TOKEN;
    if (webhook && token) {
      try {
        const sheetResponse = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            token,
            name,
            phone,
            address,
            product: `${order.product_name} — الكمية: ${quantity}`,
          }),
        });
        const result = await sheetResponse.json();
        sheetSynced = Boolean(result?.ok);
      } catch (error) {
        console.error("Google Sheets sync failed", error.message);
      }
    }
    if (order.id) {
      try {
        await supabaseRequest(`orders?id=eq.${encodeURIComponent(order.id)}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ sheet_synced: sheetSynced }),
        });
      } catch (error) {
        console.error("Could not save Google Sheets sync status", error.message);
      }
    }
    return json(res, 201, { ok: true, order_number: order.order_number, total: order.total, product_name: order.product_name, sheet_synced: sheetSynced });
  } catch (error) {
    console.error("Order API error", error.message);
    return json(res, 400, { error: "تعذر تسجيل الطلب. تأكد من توفر المنتج وحاول مرة أخرى." });
  }
}
