import { json, supabaseRequest } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  try {
    const categories = await supabaseRequest("categories?select=id,parent_id,name,slug,description,image&status=eq.true&order=name.asc");
    return json(res, 200, { categories: categories || [] });
  } catch (error) {
    console.error("Categories API error", error.message);
    return json(res, 503, { error: "Categories are temporarily unavailable" });
  }
}
