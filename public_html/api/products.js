import { json, supabaseRequest } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  try {
    const query = new URLSearchParams({
      select: "id,name,slug,sku,short_description,description,price,sale_price,image,status,category_id,product_images(id,image_path,alt_text,sort_order,is_primary),product_variants(id,size,color,volume_ml,price,sale_price,stock,manage_stock,status)",
      status: "eq.true",
      order: "created_at.desc",
    });
    if (req.query.id) query.set("id", `eq.${String(req.query.id).slice(0, 80)}`);
    if (req.query.category) query.set("category_id", `eq.${String(req.query.category).slice(0, 80)}`);
    const products = await supabaseRequest(`products?${query}`);
    return json(res, 200, { products: products || [] });
  } catch (error) {
    console.error("Products API error", error.message);
    return json(res, 503, { error: "Products are temporarily unavailable" });
  }
}
