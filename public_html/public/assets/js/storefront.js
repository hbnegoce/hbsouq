const app = document.querySelector("#app");
const dialog = document.querySelector("#order-dialog");
const dialogContent = document.querySelector("#order-dialog-content");
const productsPromise = fetch("/api/products").then(async (r) => {
  if (!r.ok) throw new Error("catalogue");
  const data = await r.json();
  return Array.isArray(data.products) ? data.products : [];
});
let products = [];
let categories = [];
let siteSettings = {};
let trackers = [];
const money = (amount) => `${Number(amount || 0).toLocaleString("fr-MA", { maximumFractionDigits: 2 })} DH`;
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const imageUrl = (value) => {
  if (!value) return "media/banner1.png";
  const driveId = String(value).match(/drive\.google\.com\/file\/d\/([^/]+)/)?.[1];
  if (driveId) return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveId)}`;
  if (/^(https?:\/\/|\/)/i.test(value)) return value;
  return "media/banner1.png";
};
const activePrice = (p) => Number(p.sale_price) > 0 ? Number(p.sale_price) : Number(p.price || 0);

function loadPixels(records) {
  for (const t of records || []) {
    if (t.platform === "meta" && t.pixel_id && !window.fbq) {
      !(function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=true;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=true;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)})(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
    }
    if (t.platform === "meta" && t.pixel_id && window.fbq) window.fbq("init", t.pixel_id);
    if (t.platform === "tiktok" && t.pixel_id && !window.ttq) {
      !function(w,d,n){w.TiktokAnalyticsObject=n;const q=w[n]=w[n]||[];q.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];q.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(let i=0;i<q.methods.length;i++)q.setAndDefer(q,q.methods[i]);q.load=function(e){const s=d.createElement("script");s.async=true;s.src=`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${e}&lib=${n}`;d.head.appendChild(s)};q.load(t.pixel_id)}(window,document,"ttq");
    }
    if (t.platform === "google_ads" && t.conversion_id && !window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      const script = document.createElement("script"); script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(t.conversion_id)}`;
      document.head.appendChild(script);
    }
    if (t.platform === "google_ads" && t.conversion_id && window.gtag) window.gtag("config", t.conversion_id);
  }
  trackPageView();
}

let lastTrackedPath = "";
function trackPageView() {
  const current = location.hash || "#/";
  if (current === lastTrackedPath) return;
  lastTrackedPath = current;
  if (window.fbq) window.fbq("track", "PageView");
  if (window.ttq) window.ttq.page();
}

function firePurchase(order) {
  const value = Number(order.total || 0);
  const item = order.product_name || "Commande";
  if (window.fbq) window.fbq("track", "Purchase", { value, currency: "MAD", content_name: item });
  if (window.ttq) window.ttq.track("CompletePayment", { value, currency: "MAD", content_name: item });
  for (const t of trackers) {
    if (t.platform === "google_ads" && t.conversion_id && t.conversion_label && window.gtag) {
      window.gtag("event", "conversion", { send_to: `${t.conversion_id}/${t.conversion_label}`, value, currency: "MAD" });
    }
  }
}

function productCard(p) {
  const pictures = (p.product_images || []).slice().sort((a,b) => Number(b.is_primary)-Number(a.is_primary) || Number(a.sort_order)-Number(b.sort_order));
  const image = pictures[0]?.image_path || p.image;
  const oldPrice = Number(p.sale_price) > 0 ? `<span class="old-price">${money(p.price)}</span>` : "";
  return `<article class="product-card"><a class="product-image" href="#/produit/${encodeURIComponent(p.id)}"><img src="${esc(imageUrl(image))}" alt="${esc(p.name)}" loading="lazy"></a><div class="product-content"><h3>${esc(p.name)}</h3><p>${esc(p.short_description || "Découvrez ce produit dans notre boutique.")}</p><div class="price">${money(activePrice(p))}${oldPrice}</div><div class="product-cta"><a class="small-link" href="#/produit/${encodeURIComponent(p.id)}">Voir le produit →</a></div></div></article>`;
}

function homePage() {
  const featured = products.slice(0, 8);
  return `<section class="hero"><div class="hero-inner"><span class="eyebrow">HB-Souq · Boutique en ligne</span><h1>Des produits choisis pour vous.</h1><p>Découvrez notre sélection et commandez facilement. Nous vous livrons partout au Maroc avec paiement à la réception.</p><a class="button" href="#/produits">Explorer les produits <span>→</span></a></div></section><section class="feature-band"><div class="feature"><span class="feature-icon">⌂</span><div><strong>Livraison au Maroc</strong><p>Nous livrons votre commande chez vous.</p></div></div><div class="feature"><span class="feature-icon">✓</span><div><strong>Paiement à la livraison</strong><p>Réglez votre commande à sa réception.</p></div></div><div class="feature"><span class="feature-icon">♡</span><div><strong>Service client</strong><p>Nous sommes là pour vous accompagner.</p></div></div></section>${categories.length ? `<section class="section category-strip"><div class="section-head"><div><span class="section-kicker">Explorez</span><h2>Nos catégories</h2></div></div><div class="category-list">${categories.filter((c) => !c.parent_id).map((c) => `<a href="#/produits?category=${encodeURIComponent(c.id)}">${esc(c.name)} <span>→</span></a>`).join("")}</div></section>` : ""}<section class="section"><div class="section-head"><div><span class="section-kicker">Notre sélection</span><h2>Produits populaires</h2></div><a class="small-link" href="#/produits">Voir tous les produits →</a></div>${featured.length ? `<div class="product-grid">${featured.map(productCard).join("")}</div>` : `<div class="empty-state">Les produits seront bientôt disponibles. Revenez nous voir prochainement.</div>`}</section>`;
}

function catalogPage() {
  return `<section class="inner-hero"><span class="section-kicker">La boutique</span><h1>Nos produits</h1><p>Parcourez notre sélection et trouvez votre prochain coup de cœur.</p></section><section class="section"><div class="catalog-tools"><input id="product-search" type="search" placeholder="Rechercher un produit…" aria-label="Rechercher un produit"><select id="product-category" aria-label="Catégorie"><option value="">Toutes les catégories</option>${categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select><select id="product-sort" aria-label="Trier les produits"><option value="recent">Plus récents</option><option value="price-up">Prix croissant</option><option value="price-down">Prix décroissant</option></select></div><div id="catalog-grid" class="product-grid"></div></section>`;
}

function renderCatalog() {
  const grid = document.querySelector("#catalog-grid"); if (!grid) return;
  const search = (document.querySelector("#product-search")?.value || "").toLowerCase().trim();
  const sort = document.querySelector("#product-sort")?.value || "recent";
  const category = document.querySelector("#product-category")?.value || new URLSearchParams(location.hash.split("?")[1] || "").get("category") || "";
  let list = products.filter((p) => `${p.name} ${p.short_description || ""}`.toLowerCase().includes(search) && (!category || String(p.category_id) === String(category)));
  if (sort === "price-up") list.sort((a,b) => activePrice(a)-activePrice(b));
  if (sort === "price-down") list.sort((a,b) => activePrice(b)-activePrice(a));
  grid.innerHTML = list.length ? list.map(productCard).join("") : `<div class="empty-state">Aucun produit ne correspond à votre recherche.</div>`;
}

function detailPage(id) {
  const p = products.find((product) => String(product.id) === String(id));
  if (!p) return `<section class="section"><div class="empty-state">Ce produit n’est pas disponible.</div><p><a class="small-link" href="#/produits">← Retour aux produits</a></p></section>`;
  const images = (p.product_images || []).slice().sort((a,b) => Number(b.is_primary)-Number(a.is_primary) || Number(a.sort_order)-Number(b.sort_order));
  const variants = (p.product_variants || []).filter((v) => v.status !== false);
  const options = variants.map((v) => `<option value="${esc(v.id)}" data-price="${esc(Number(v.sale_price)>0?v.sale_price:v.price)}" data-stock="${esc(v.stock)}" data-manage="${String(v.manage_stock)}">${esc([v.size,v.color,v.volume_ml ? `${v.volume_ml} ml` : ""].filter(Boolean).join(" · ") || `Option ${v.id}`)} — ${money(Number(v.sale_price)>0?v.sale_price:v.price)}</option>`).join("");
  return `<section class="section"><p><a class="small-link" href="#/produits">← Tous les produits</a></p><div class="detail-layout"><div class="detail-photo"><img src="${esc(imageUrl(images[0]?.image_path || p.image))}" alt="${esc(p.name)}"></div><div class="detail-info"><span class="section-kicker">HB-Souq</span><h1>${esc(p.name)}</h1><div class="price" id="detail-price">${money(activePrice(p))}</div><div class="description">${esc(p.description || p.short_description || "Découvrez ce produit de notre boutique.").replace(/\n/g,"<br>")}</div>${variants.length ? `<label for="variant-select">Choisir une option</label><select id="variant-select"><option value="">Choisir…</option>${options}</select>` : ""}<label for="detail-quantity">Quantité</label><input class="field" style="max-width:130px" id="detail-quantity" type="number" min="1" max="100" value="1"><button class="button" id="buy-button" type="button">Commander maintenant</button><p class="privacy-note">Paiement à la livraison · Vos informations servent uniquement au traitement de la commande.</p></div></div></section>`;
}

function simplePage(route) {
  const pages = {
    "/a-propos": ["À propos", `<p>HB-Souq vous accompagne pour découvrir et commander des produits en ligne au Maroc. Notre équipe veille à rendre votre expérience simple, claire et pratique, de la sélection à la livraison.</p><p>Pour toute question concernant un produit ou une commande, contactez notre équipe.</p>`],
    "/contact": ["Contact", `<div class="contact-card"><p>Une question sur un produit ou une commande ? Notre équipe est à votre disposition.</p>${siteSettings.phone ? `<p><strong>Téléphone :</strong> <a href="tel:${esc(siteSettings.phone)}">${esc(siteSettings.phone)}</a></p>` : ""}${siteSettings.email ? `<p><strong>E-mail :</strong> <a href="mailto:${esc(siteSettings.email)}">${esc(siteSettings.email)}</a></p>` : ""}${siteSettings.address ? `<p><strong>Adresse :</strong> ${esc(siteSettings.address)}</p>` : ""}</div>`],
    "/faq": ["Questions fréquentes", `<div class="faq-list"><details class="faq-item"><summary>Comment passer une commande ?</summary><p>Choisissez un produit, sélectionnez ses options si nécessaire, puis remplissez le formulaire de commande.</p></details><details class="faq-item"><summary>Comment payer ma commande ?</summary><p>Le paiement s’effectue à la livraison de votre commande.</p></details><details class="faq-item"><summary>Livrez-vous partout au Maroc ?</summary><p>Oui, nous proposons la livraison partout au Maroc.</p></details><details class="faq-item"><summary>Comment suivre ma commande ?</summary><p>Notre équipe peut vous contacter au numéro indiqué dans le formulaire.</p></details></div>`],
    "/conditions": ["Conditions générales de vente", `<p>Les commandes sont enregistrées après validation du formulaire. Le client doit fournir des coordonnées exactes afin de permettre le traitement et la livraison.</p><h2>Prix et paiement</h2><p>Les prix sont affichés en dirhams marocains. Le paiement se fait à la réception, sauf indication contraire.</p><h2>Livraison et contact</h2><p>Les informations communiquées lors d’une commande sont utilisées pour la traiter et contacter le client au sujet de sa livraison.</p>`],
  };
  const [title, html] = pages[route] || pages["/a-propos"];
  return `<section class="inner-hero"><span class="section-kicker">HB-Souq</span><h1>${title}</h1></section><section class="section"><div class="text-content">${html}</div></section>`;
}

async function adminRequest(action, method = "GET", body = null) {
  const token = sessionStorage.getItem("hb_admin_token");
  const response = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "تعذر تنفيذ العملية.");
  return result;
}

async function adminPage() {
  if (!sessionStorage.getItem("hb_admin_token")) {
    app.innerHTML = `<section class="inner-hero"><span class="section-kicker">HB-Souq</span><h1>Administration</h1></section><section class="section"><form id="admin-login" class="order-form contact-card"><h2>Connexion administrateur</h2><label for="admin-email">E-mail</label><input class="field" id="admin-email" type="email" required autocomplete="username"><label for="admin-password">Mot de passe</label><input class="field" id="admin-password" type="password" required autocomplete="current-password"><button class="button" type="submit">Se connecter</button></form></section>`;
    document.querySelector("#admin-login").addEventListener("submit", async (event) => {
      event.preventDefault(); const form = event.currentTarget; const button = form.querySelector("button"); button.disabled = true;
      try {
        const result = await adminRequest("login", "POST", { email: form.querySelector("#admin-email").value, password: form.querySelector("#admin-password").value });
        sessionStorage.setItem("hb_admin_token", result.access_token); await adminPage();
      } catch (error) { showToast(error.message); button.disabled = false; }
    });
    return;
  }
  app.innerHTML = `<section class="inner-hero admin-heading"><div><span class="section-kicker">Espace sécurisé</span><h1>Administration</h1></div><button id="admin-logout" class="button button-light">Déconnexion</button></section><section class="section"><div class="admin-tabs"><button class="admin-tab selected" data-panel="orders">Commandes</button><button class="admin-tab" data-panel="products">Produits</button></div><div id="admin-panel"><div class="loading">Chargement…</div></div></section>`;
  document.querySelector("#admin-logout").addEventListener("click", () => { sessionStorage.removeItem("hb_admin_token"); adminPage(); });
  document.querySelectorAll(".admin-tab").forEach((tab) => tab.addEventListener("click", () => {
    document.querySelectorAll(".admin-tab").forEach((item) => item.classList.toggle("selected", item === tab));
    loadAdminPanel(tab.dataset.panel);
  }));
  await loadAdminPanel("orders");
}

async function loadAdminPanel(panel) {
  const target = document.querySelector("#admin-panel"); if (!target) return;
  target.innerHTML = `<div class="loading">Chargement…</div>`;
  try {
    if (panel === "orders") {
      const { orders } = await adminRequest("orders");
      target.innerHTML = orders.length ? `<div class="table-wrap"><table class="admin-table"><thead><tr><th>Référence / date</th><th>Client</th><th>Produits</th><th>Total</th><th>État</th></tr></thead><tbody>${orders.map((o) => `<tr><td><strong>${esc(o.order_number)}</strong><small>${new Date(o.created_at).toLocaleString("fr-MA")}</small></td><td>${esc(o.customer_name)}<small>${esc(o.phone)}${o.address ? `<br>${esc(o.address)}` : ""}</small></td><td>${(o.order_items || []).map((i) => `${esc(i.product_name)} × ${i.quantity}`).join("<br>")}</td><td>${money(o.total)}</td><td><select class="order-status" data-id="${o.id}"><option value="pending" ${o.status==="pending"?"selected":""}>Nouvelle</option><option value="confirmed" ${o.status==="confirmed"?"selected":""}>Confirmée</option><option value="processing" ${o.status==="processing"?"selected":""}>En préparation</option><option value="shipped" ${o.status==="shipped"?"selected":""}>Expédiée</option><option value="completed" ${o.status==="completed"?"selected":""}>Terminée</option><option value="cancelled" ${o.status==="cancelled"?"selected":""}>Annulée</option></select><small>${o.sheet_synced ? "Google Sheet : synchronisé" : "Google Sheet : non confirmé"}</small><button class="small-link save-order-status" data-id="${o.id}">Enregistrer</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">Aucune commande pour le moment.</div>`;
      target.querySelectorAll(".save-order-status").forEach((button) => button.addEventListener("click", async () => {
        const select = target.querySelector(`.order-status[data-id="${button.dataset.id}"]`);
        try { await adminRequest("orders", "PATCH", { id: Number(button.dataset.id), status: select.value }); showToast("État de la commande mis à jour."); }
        catch (error) { showToast(error.message); }
      }));
    } else {
      const { products: adminProducts } = await adminRequest("products");
      target.innerHTML = `<form id="product-create" class="admin-product-form"><h2>Ajouter un produit</h2><div><input class="field" name="name" placeholder="Nom du produit" required><input class="field" name="slug" placeholder="Lien (slug)" required><input class="field" name="price" type="number" min="0" step="0.01" placeholder="Prix DH" required><input class="field" name="sale_price" type="number" min="0" step="0.01" placeholder="Prix promotionnel"></div><input class="field" name="image" type="url" placeholder="Lien image Google Drive"><div class="upload-row"><input class="field" id="drive-image-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><button class="button button-light" id="drive-upload-button" type="button">رفع الصورة إلى Drive</button></div><textarea class="field" name="description" placeholder="Description"></textarea><button class="button" type="submit">Ajouter le produit</button></form><div class="table-wrap"><table class="admin-table"><thead><tr><th>Produit</th><th>Prix</th><th>État</th><th></th></tr></thead><tbody>${adminProducts.map((p) => `<tr><td><strong>${esc(p.name)}</strong><small>${esc(p.slug)}</small></td><td>${money(p.price)}</td><td>${p.status ? "Actif" : "Masqué"}</td><td><button class="small-link toggle-product" data-id="${p.id}" data-status="${p.status}">${p.status ? "Masquer" : "Activer"}</button> · <button class="small-link delete-product" data-id="${p.id}">Supprimer</button></td></tr>`).join("")}</tbody></table></div>`;
      const form = target.querySelector("#product-create");
      form.querySelector("[name=name]").addEventListener("input", (event) => { const slug = form.querySelector("[name=slug]"); if (!slug.dataset.edited) slug.value = event.target.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); });
      form.querySelector("[name=slug]").addEventListener("input", (event) => event.target.dataset.edited = "true");
      target.querySelector("#drive-upload-button").addEventListener("click", async (event) => {
        const file = target.querySelector("#drive-image-file").files[0];
        if (!file) return showToast("اختار صورة أولاً.");
        if (file.size > 3 * 1024 * 1024) return showToast("حجم الصورة خاصو يكون أقل من 3 MB.");
        const button = event.currentTarget; button.disabled = true; button.textContent = "جاري الرفع…";
        try {
          const base64 = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(file); });
          const response = await fetch("/api/drive-upload", { method:"POST", headers:{"Content-Type":"application/json",Authorization:`Bearer ${sessionStorage.getItem("hb_admin_token")}`}, body:JSON.stringify({name:file.name,mimeType:file.type,data:base64}) });
          const result = await response.json(); if (!response.ok || !result.ok) throw new Error(result.error || "فشل رفع الصورة.");
          form.querySelector("[name=image]").value = result.url; showToast("ترفعات الصورة فـGoogle Drive.");
        } catch(error) { showToast(error.message || "فشل رفع الصورة."); }
        finally { button.disabled = false; button.textContent = "رفع الصورة إلى Drive"; }
      });
      form.addEventListener("submit", async (event) => { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); data.price=Number(data.price); data.sale_price=data.sale_price ? Number(data.sale_price) : null; try { await adminRequest("products","POST",data); showToast("Produit ajouté."); await loadAdminPanel("products"); } catch(error) { showToast(error.message); } });
      target.querySelectorAll(".toggle-product").forEach((button) => button.addEventListener("click", async () => { try { await adminRequest("products","PATCH",{id:Number(button.dataset.id),status:button.dataset.status!=="true"}); await loadAdminPanel("products"); } catch(error) { showToast(error.message); } }));
      target.querySelectorAll(".delete-product").forEach((button) => button.addEventListener("click", async () => { if (!confirm("Supprimer ce produit ?")) return; try { await adminRequest("products","DELETE",{id:Number(button.dataset.id)}); await loadAdminPanel("products"); } catch(error) { showToast(error.message); } }));
    }
  } catch (error) {
    if (/انتهت جلسة|تسجل الدخول|صلاحية/.test(error.message)) sessionStorage.removeItem("hb_admin_token");
    target.innerHTML = `<div class="error-state">${esc(error.message)}</div>`;
  }
}

function showToast(message) {
  const toast = document.querySelector("#toast"); toast.textContent = message; toast.classList.add("visible");
  setTimeout(() => toast.classList.remove("visible"), 2800);
}

function openOrder(productId) {
  const p = products.find((item) => String(item.id) === String(productId)); if (!p) return;
  const variant = document.querySelector("#variant-select")?.selectedOptions[0];
  const variantId = variant?.value || "";
  if ((p.product_variants || []).some((v) => v.status !== false) && !variantId) return showToast("Choisissez une option du produit.");
  const qty = Math.max(1, Number(document.querySelector("#detail-quantity")?.value || 1));
  const unit = variant?.dataset.price ? Number(variant.dataset.price) : activePrice(p);
  dialogContent.innerHTML = `<form id="order-form" class="order-form"><h2>Finaliser la commande</h2><p>Veuillez indiquer vos coordonnées pour la livraison.</p><div class="order-summary"><strong>${esc(p.name)}</strong>${variant?.textContent ? ` · ${esc(variant.textContent.split(" — ")[0])}` : ""}<br>Quantité : ${qty} · Total : <strong>${money(unit*qty)}</strong></div><label for="customer-name">Nom complet *</label><input class="field" id="customer-name" name="name" required minlength="2" maxlength="255" autocomplete="name"><label for="customer-phone">Téléphone *</label><input class="field" id="customer-phone" name="phone" required inputmode="tel" autocomplete="tel" placeholder="0612345678"><label for="customer-address">Adresse de livraison</label><textarea class="field" id="customer-address" name="address" maxlength="2000" autocomplete="street-address"></textarea><button class="button" type="submit">Confirmer la commande · ${money(unit*qty)}</button><p class="privacy-note">Paiement à la livraison. Vos coordonnées restent privées.</p></form>`;
  dialog.showModal();
  document.querySelector("#order-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget; const button = form.querySelector("button[type=submit]");
    const phone = form.elements.phone.value.trim();
    if (!/^(0[5-7][0-9]{8}|\+212[5-7][0-9]{8}|00212[5-7][0-9]{8})$/.test(phone)) return showToast("Saisissez un numéro marocain valide.");
    button.disabled = true; button.textContent = "Enregistrement…";
    try {
      const response = await fetch("/api/orders", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ name:form.elements.name.value.trim(), phone, address:form.elements.address.value.trim(), product_id:Number(p.id), variant_id:variantId ? Number(variantId) : null, quantity:qty }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Order failed");
      firePurchase({ total: result.total, product_name: p.name });
      dialogContent.innerHTML = `<div class="success-panel"><div class="success-mark">✓</div><h2>Merci pour votre commande !</h2><p>Votre commande a été enregistrée. Notre équipe vous contactera pour la livraison.</p><div class="order-summary">Référence : <strong>${esc(result.order_number)}</strong></div><button class="button" type="button" id="done-button">Continuer la visite</button></div>`;
      document.querySelector("#done-button").addEventListener("click", () => dialog.close());
    } catch (error) {
      button.disabled = false; button.textContent = `Confirmer la commande · ${money(unit*qty)}`;
      showToast(error.message || "Impossible d’enregistrer la commande.");
    }
  });
}

async function render() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const [route, id] = hash.split("?")[0].split("/").filter(Boolean);
  const path = route ? `/${route}` : "/";
  app.innerHTML = `<div class="loading">Chargement…</div>`;
  try { [products, categories] = await Promise.all([productsPromise, fetch("/api/categories").then((r) => r.ok ? r.json() : {categories:[]}).then((data) => data.categories || [])]); } catch { products = []; categories = []; }
  if (path === "/") app.innerHTML = homePage();
  else if (path === "/produits") { app.innerHTML = catalogPage(); renderCatalog(); document.querySelector("#product-search").addEventListener("input", renderCatalog); document.querySelector("#product-category").addEventListener("change", renderCatalog); document.querySelector("#product-sort").addEventListener("change", renderCatalog); }
  else if (path === "/produit") app.innerHTML = detailPage(id);
  else if (path === "/admin") { await adminPage(); return; }
  else app.innerHTML = simplePage(path);
  if (path === "/produit") {
    const p = products.find((x) => String(x.id) === String(id));
    document.querySelector("#variant-select")?.addEventListener("change", (event) => { const option = event.target.selectedOptions[0]; document.querySelector("#detail-price").textContent = money(option?.dataset.price || activePrice(p)); });
    document.querySelector("#buy-button")?.addEventListener("click", () => openOrder(id));
  }
  document.querySelectorAll(".main-nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${hash}`));
  document.querySelector(".main-nav").classList.remove("open"); document.querySelector(".menu-toggle").setAttribute("aria-expanded","false");
  window.scrollTo(0,0);
  trackPageView();
}

document.querySelector(".menu-toggle").addEventListener("click", (event) => {
  const nav = document.querySelector(".main-nav"); const open = nav.classList.toggle("open"); event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
window.addEventListener("hashchange", render);
document.querySelector("#year").textContent = new Date().getFullYear();
fetch("/api/site-config").then((r) => r.json()).then((data) => {
  siteSettings = data.settings || {}; trackers = data.tracking || []; loadPixels(trackers);
  if (siteSettings.site_name) document.title = `${siteSettings.site_name} | Boutique en ligne`;
  if (siteSettings.footer_description) document.querySelector("#footer-description").textContent = siteSettings.footer_description;
  if (siteSettings.phone || siteSettings.email) document.querySelector("#footer-contact").textContent = [siteSettings.phone,siteSettings.email].filter(Boolean).join(" · ");
  const social = document.querySelector("#social-links");
  for (const key of ["facebook","instagram","tiktok"]) if (siteSettings[key]) { const a = document.createElement("a"); a.href = siteSettings[key]; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = key[0].toUpperCase()+key.slice(1); social.append(a); }
}).catch(() => {});
render();
