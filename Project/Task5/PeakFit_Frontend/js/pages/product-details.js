import { getProduct, formatEGP } from "../data/product-repository.js";

const pathProductId = window.location.pathname.match(/^\/products\/(\d+)\/[^/]+\/?$/)?.[1];
const productId = pathProductId || new URLSearchParams(window.location.search).get("id") || "2003";
const el = (selector) => document.querySelector(selector);
const ui = {
  name: el("[data-product-name]"), category: el("[data-product-category]"),
  price: el("[data-product-price]"), stock: el("[data-product-stock]"),
  description: el("[data-product-description]"), rating: el("[data-product-rating]"),
  sku: el("[data-product-sku]"), mainImage: el("[data-gallery-main]"),
  thumbs: el("[data-gallery-thumbs]"), caption: el("[data-gallery-caption]"),
  variants: el("[data-product-variants]"), quantity: el("[data-product-quantity]"),
  decrease: el("[data-quantity-decrease]"), increase: el("[data-quantity-increase]"),
  hint: el("[data-quantity-hint]"), quantityError: el("[data-quantity-error]"),
  addButton: el("[data-add-to-cart]"), feedback: el("[data-add-feedback]"),
  loading: el("[data-product-loading]"), errorPanel: el("[data-product-error]"),
  errorMessage: el("[data-product-error-message]"), retry: el("[data-product-retry]"),
  layout: el(".pf-product-layout"), reviews: el(".pf-reviews"),
  reviewSummary: el("[data-review-summary]"), reviewList: el("[data-review-list]"),
  reviewEligibility: el("[data-review-eligibility-message]"), reviewSignin: el("[data-review-signin]"),
  reviewForm: el("[data-review-form]"), reviewFormTitle: el("[data-review-form-title]"),
  reviewFormStatus: el("[data-review-form-status]")
};
let product;
let selectedVariant = null;

function toast(title, message, type = "info") {
  window.dispatchEvent(new CustomEvent("pf:toast", { detail: { title, message, type } }));
}
function setProductState(name, message = "") {
  ui.loading.hidden = name !== "loading";
  ui.errorPanel.hidden = name !== "error";
  ui.layout.hidden = name !== "ready";
  ui.reviews.hidden = name !== "ready";
  if (name === "error") ui.errorMessage.textContent = message || "Please check your connection and try again.";
}
function showGalleryImage(index, gallery) {
  const image = gallery[index];
  if (!image) return;
  ui.mainImage.fetchPriority = "high";
  ui.mainImage.decoding = "async";
  ui.mainImage.loading = "eager";
  ui.mainImage.src = image.src;
  ui.mainImage.alt = image.alt || product.alt;
  ui.thumbs.querySelectorAll("button").forEach((button) => {
    const active = Number(button.dataset.galleryIndex) === index;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  ui.caption.textContent = "Image " + (index + 1) + " of " + gallery.length;
}
function renderGallery(item) {
  const gallery = Array.isArray(item.gallery) && item.gallery.length
    ? item.gallery : [{ src: item.image, alt: item.alt }];
  ui.thumbs.replaceChildren();
  gallery.forEach((image, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pf-gallery-thumb" + (index === 0 ? " is-active" : "");
    button.dataset.galleryIndex = String(index);
    button.setAttribute("aria-label", "Show product image " + (index + 1));
    button.setAttribute("aria-pressed", String(index === 0));
    const img = document.createElement("img");
    img.src = image.src; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.width = 80; img.height = 64;
    button.append(img);
    button.addEventListener("click", () => showGalleryImage(index, gallery));
    ui.thumbs.append(button);
  });
  showGalleryImage(0, gallery);
}

function renderReviewCards(reviews) {
  ui.reviewList.replaceChildren();
  if (!reviews.length) {
    const empty = document.createElement("p");
    empty.className = "pf-review-empty";
    empty.textContent = "No verified reviews yet. Be the first eligible buyer to share feedback.";
    ui.reviewList.append(empty);
    return;
  }
  reviews.forEach((review) => {
    const card = document.createElement("article");
    card.className = "pf-review-card";
    const heading = document.createElement("div");
    heading.className = "pf-review-card-heading";
    const rating = document.createElement("strong");
    rating.textContent = "★".repeat(Number(review.rating)) + "☆".repeat(5 - Number(review.rating));
    const verified = document.createElement("span");
    verified.textContent = "Verified buyer";
    heading.append(rating, verified);
    const date = document.createElement("small");
    const parsed = new Date(review.reviewDate);
    date.textContent = Number.isNaN(parsed.getTime()) ? "Verified purchase" : parsed.toLocaleDateString("en-EG", { dateStyle: "medium" });
    const body = document.createElement("p");
    body.textContent = review.reviewText || "The customer left a rating without a written comment.";
    card.append(heading, date, body);
    ui.reviewList.append(card);
  });
}
async function loadVerifiedReviews() {
  try {
    const response = await fetch(`/api/catalog/products/${encodeURIComponent(productId)}/reviews`, { headers: { Accept: "application/json" }, cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Reviews could not be loaded.");
    const summary = payload.summary || { averageRating: 0, reviewCount: 0 };
    ui.reviewSummary.textContent = `★ ${Number(summary.averageRating).toFixed(1)} (${Number(summary.reviewCount)} verified reviews)`;
    ui.rating.textContent = `★ ${Number(summary.averageRating).toFixed(1)} (${Number(summary.reviewCount)} customer ratings)`;
    renderReviewCards(Array.isArray(payload.reviews) ? payload.reviews : []);
  } catch (error) {
    ui.reviewList.textContent = "Verified reviews are temporarily unavailable.";
  }

  try {
    const sessionResponse = await fetch("/api/auth/me", { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const session = sessionResponse.ok ? await sessionResponse.json() : null;
    if (!session?.user || session.user.role !== "Customer") {
      ui.reviewEligibility.textContent = "Sign in with a customer account to check verified-purchase eligibility.";
      ui.reviewSignin.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
      ui.reviewSignin.hidden = false;
      return;
    }
    const eligibilityResponse = await fetch(`/api/account/products/${encodeURIComponent(productId)}/review-eligibility`, { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const eligibility = await eligibilityResponse.json().catch(() => ({}));
    if (!eligibilityResponse.ok) throw new Error(eligibility.error || "Review eligibility could not be checked.");
    if (!eligibility.canReview) {
      ui.reviewEligibility.textContent = "You can review this product after an order containing it has been delivered.";
      return;
    }
    ui.reviewEligibility.textContent = "Verified purchase confirmed. You can submit or update your review.";
    ui.reviewForm.hidden = false;
    if (eligibility.review) {
      ui.reviewFormTitle.textContent = "Update your review";
      ui.reviewForm.elements.rating.value = String(eligibility.review.rating);
      ui.reviewForm.elements.reviewText.value = eligibility.review.review_text || "";
    }
  } catch (error) {
    ui.reviewEligibility.textContent = error.message;
  }
}
async function submitVerifiedReview(event) {
  event.preventDefault();
  const form = ui.reviewForm;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  ui.reviewFormStatus.textContent = "Submitting your verified review…";
  try {
    const response = await fetch(`/api/account/products/${encodeURIComponent(productId)}/reviews`, {
      method: "POST", credentials: "same-origin",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ rating: form.elements.rating.value, reviewText: form.elements.reviewText.value })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Your review could not be submitted.");
    ui.reviewFormStatus.textContent = payload.message || "Your review was saved.";
    await loadVerifiedReviews();
    toast("Review saved", payload.message || "Your verified review was saved.", "success");
  } catch (error) {
    ui.reviewFormStatus.textContent = error.message;
    toast("Review not saved", error.message, "error");
  } finally { submit.disabled = false; }
}

function clearError() {
  ui.quantityError.hidden = true;
  ui.quantityError.textContent = "";
  ui.quantity.classList.remove("is-invalid");
  ui.quantity.removeAttribute("aria-invalid");
}
function quantityError(message) {
  ui.quantityError.textContent = message;
  ui.quantityError.hidden = false;
  ui.quantity.classList.add("is-invalid");
  ui.quantity.setAttribute("aria-invalid", "true");
  ui.quantity.focus();
  toast("Check quantity", message, "error");
}
function validateQuantity() {
  const raw = ui.quantity.value.trim();
  const value = Number(raw);
  if (!raw || !Number.isInteger(value) || value < 1) {
    quantityError("Enter a whole-number quantity of at least 1.");
    return null;
  }
  const availableStock = Number(selectedVariant?.stock ?? product.stock);
  if (value > availableStock) {
    quantityError(selectedVariant?.stock == null
      ? "Only " + availableStock + " units are available."
      : "Only " + availableStock + " units are available for this option.");
    return null;
  }
  clearError();
  return value;
}
function updateQuantityButtons() {
  const value = Number(ui.quantity.value);
  const availableStock = Number(selectedVariant?.stock ?? product.stock);
  ui.decrease.disabled = !Number.isInteger(value) || value <= 1;
  ui.increase.disabled = !Number.isInteger(value) || value >= availableStock;
}
function initializeQuantity() {
  const availableStock = Number(selectedVariant?.stock ?? product.stock);
  ui.quantity.min = "1";
  ui.quantity.max = String(availableStock);
  ui.quantity.step = "1";
  ui.quantity.value = availableStock > 0 ? "1" : "0";
  ui.quantity.disabled = availableStock <= 0;
  ui.decrease.disabled = availableStock <= 0;
  ui.increase.disabled = availableStock <= 0;
  ui.addButton.disabled = availableStock <= 0;
  ui.hint.textContent = availableStock > 0
    ? "Maximum " + availableStock + " units for this option." : "This option is out of stock.";
  clearError();
  updateQuantityButtons();
}
ui.quantity.addEventListener("input", () => { clearError(); updateQuantityButtons(); });
ui.quantity.addEventListener("change", updateQuantityButtons);
ui.decrease.addEventListener("click", () => {
  const value = Number(ui.quantity.value);
  if (Number.isInteger(value) && value > 1) {
    ui.quantity.value = String(value - 1); clearError(); updateQuantityButtons();
  }
});
ui.increase.addEventListener("click", () => {
  const value = Number(ui.quantity.value);
  const availableStock = Number(selectedVariant?.stock ?? product.stock);
  if (Number.isInteger(value) && value < availableStock) {
    ui.quantity.value = String(value + 1); clearError(); updateQuantityButtons();
  }
});
async function addToCartPreview() {
  const quantity = validateQuantity();
  if (quantity === null) return;
  const variant = selectedVariant?.name || ui.variants.value || "";
  const availableStock = Number(selectedVariant?.stock ?? product.stock);
  const item = {
    productId: product.id, productName: product.name,
    unitPrice: Number(selectedVariant?.price ?? product.price), quantity, variant,
    variantId: selectedVariant?.id || null, image: product.image,
    sku: selectedVariant?.sku || product.sku, availableStock
  };

  const originalLabel = ui.addButton.textContent;
  ui.addButton.disabled = true;
  ui.addButton.textContent = "Adding…";
  try {
    const result = await new Promise(resolve => {
      window.dispatchEvent(new CustomEvent("pf:add-to-cart", { detail: { ...item, onResult: resolve } }));
    });
    if (!result?.ok) throw new Error(result?.message || "The item could not be added to your cart.");
    const message = quantity + " × " + product.name +
      (variant ? " (" + variant + ")" : "") + " added to your cart.";
    ui.feedback.textContent = message;
    ui.feedback.hidden = false;
    toast("Added to cart", message, "success");
  } catch (error) {
    ui.feedback.textContent = error.message;
    ui.feedback.hidden = false;
    toast("Could not add item", error.message, "error");
  } finally {
    ui.addButton.textContent = originalLabel;
    ui.addButton.disabled = availableStock <= 0;
  }
}
async function loadProductDetails({ announceSuccess = false } = {}) {
  setProductState("loading");
  ui.addButton.disabled = true;
  try {
    product = await getProduct(productId);
    if (!product) throw new Error("This product could not be found in the catalogue.");
    const slug = String(product.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const canonicalUrl = new URL(`/products/${encodeURIComponent(product.id)}/${encodeURIComponent(slug)}`, window.location.origin);
    document.title = `${product.name} | PeakFit Sports`;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = `${product.name} — ${product.description}`.slice(0, 155);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.append(canonical); }
    canonical.href = canonicalUrl.href;
    const schema = {
      "@context": "https://schema.org", "@type": "Product", name: product.name,
      description: product.description, image: [new URL(product.image, window.location.origin).href],
      sku: String(product.sku || product.id), category: product.category,
      offers: { "@type": "Offer", priceCurrency: "EGP", price: Number(product.price).toFixed(2),
        availability: Number(product.stock) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: canonicalUrl.href }
    };
    const schemaNode = document.getElementById("product-jsonld") || Object.assign(document.createElement("script"), { id: "product-jsonld", type: "application/ld+json" });
    schemaNode.textContent = JSON.stringify(schema);
    if (!schemaNode.isConnected) document.head.append(schemaNode);
    ui.name.textContent = product.name;
    ui.category.textContent = product.category;
    ui.price.textContent = formatEGP(product.price);
    ui.stock.textContent = product.stock > 0 ? product.stock + " units available" : "Currently out of stock";
    ui.description.textContent = product.description;
    ui.rating.textContent = "★ " + product.rating + " (" + product.reviews + " customer ratings)";
    ui.sku.textContent = "SKU: " + product.sku;
    renderGallery(product);
    await loadVerifiedReviews();

    const variantOptions = Array.isArray(product.variantOptions) && product.variantOptions.length
      ? product.variantOptions : (product.variants || []).map((name) => ({ name }));
    ui.variants.replaceChildren(...variantOptions.map((variant) => {
      const option = document.createElement("option");
      option.value = variant.id != null ? String(variant.id) : variant.name;
      option.textContent = variant.name;
      return option;
    }));
    ui.variants.disabled = !variantOptions.length;
    const updateSelectedVariant = () => {
      selectedVariant = variantOptions.find((variant) => String(variant.id ?? variant.name) === ui.variants.value) || null;
      if (selectedVariant) {
        ui.price.textContent = formatEGP(selectedVariant.price ?? product.price);
        ui.stock.textContent = Number(selectedVariant.stock ?? product.stock) > 0
          ? selectedVariant.stock + " units available for this option" : "This option is out of stock";
      } else {
        ui.price.textContent = formatEGP(product.price);
        ui.stock.textContent = product.stock > 0 ? product.stock + " units available" : "Currently out of stock";
      }
      initializeQuantity();
    };
    ui.variants.onchange = updateSelectedVariant;
    updateSelectedVariant();
    setProductState("ready");
    if (announceSuccess) toast("Product loaded", "Product details are ready.", "success");
  } catch (error) {
    console.error("Product details could not be loaded:", error);
    setProductState("error", "We could not load this product. Check your connection and try again.");
    toast("Product unavailable", "We could not load this product. Please try again.", "error");
  }
}

ui.retry.addEventListener("click", () => loadProductDetails({ announceSuccess: true }));
ui.addButton.addEventListener("click", addToCartPreview);
ui.reviewForm.addEventListener("submit", submitVerifiedReview);
loadProductDetails();
