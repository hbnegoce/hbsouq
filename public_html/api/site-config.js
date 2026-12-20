import { json, supabaseRequest } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  try {
    const settings = await supabaseRequest("site_settings?select=site_name,logo,phone,email,address,facebook,instagram,tiktok,footer_description&limit=1");
    const tracking = await supabaseRequest("ad_trackings?select=platform,pixel_id,conversion_id,conversion_label&order=id.asc");
    return json(res, 200, { settings: settings?.[0] || {}, tracking: tracking || [] });
  } catch (error) {
    console.error("Site config API error", error.message);
    return json(res, 200, { settings: {}, tracking: [] });
  }
}
