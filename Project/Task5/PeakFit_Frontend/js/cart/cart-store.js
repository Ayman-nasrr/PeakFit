const STORAGE_KEY = "peakfit-mini-cart-v1";
let items = readStored();
let usesAccountCart = false;
let initializationPromise = null;
let initializationError = null;

function keyFor(productId, variantId, variant) {
  const option = variantId != null ? String(variantId) : String(variant || "");
  return encodeURIComponent(String(productId)) + "::" + encodeURIComponent(option);
}
function normalize(raw) {
  if (!raw || typeof raw !== "object") return null;
  const productId = String(raw.productId || "").trim();
  const productName = String(raw.productName || "").trim();
  const unitPrice = Number(raw.unitPrice);
  const quantity = Number(raw.quantity);
  const stockValue = Number(raw.availableStock);
  const availableStock = Number.isInteger(stockValue) && stockValue >= 0 ? stockValue : Number.MAX_SAFE_INTEGER;
  const variant = String(raw.variant || raw.variantName || "");
  const variantIdValue = Number(raw.variantId);
  const variantId = raw.variantId != null && Number.isSafeInteger(variantIdValue) && variantIdValue > 0 ? variantIdValue : null;
  if (!productId || !productName || !Number.isFinite(unitPrice) || unitPrice < 0 ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > availableStock) return null;
  return {
    key: keyFor(productId, variantId, variant), productId, productName, unitPrice, quantity,
    variant, variantId, image: String(raw.image || ""), sku: String(raw.sku || ""), availableStock
  };
}
function readStored() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data.map(normalize).filter(Boolean) : [];
  } catch (error) {
    console.warn("PeakFit cart storage could not be read:", error);
    return [];
  }
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); return true; }
  catch (error) { console.warn("PeakFit cart could not be saved:", error); return false; }
}
function summary() {
  return {
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  };
}
function publish(persistent = true) {
  window.dispatchEvent(new CustomEvent("pf:cart-updated", {
    detail: { items: getCart(), summary: summary(), persistent }
  }));
}
function requestJson(url, options = {}) {
  return fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  }).then(async response => {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || payload.message || "The cart request could not be completed.");
    return payload;
  });
}
function applyAccountCart(payload) {
  const serverItems = payload?.cart?.items;
  items = Array.isArray(serverItems) ? serverItems.map(normalize).filter(Boolean) : [];
  publish(true);
}
function guestLine(item) {
  return {
    productId: Number(item.productId),
    variantId: item.variantId,
    variant: item.variant,
    sku: item.sku,
    quantity: item.quantity
  };
}

export function initializeCart() {
  if (initializationPromise) return initializationPromise;
  initializationPromise = (async () => {
    try {
      const sessionResponse = await fetch("/api/auth/me", {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (!sessionResponse.ok) {
        usesAccountCart = false;
        items = readStored();
        publish(true);
        return { ok: true, accountCart: false };
      }
      const session = await sessionResponse.json();
      if (session?.user?.role !== "Customer") {
        usesAccountCart = false;
        items = readStored();
        publish(true);
        return { ok: true, accountCart: false };
      }

      usesAccountCart = true;
      const guestItems = readStored();
      if (guestItems.length) {
        const merged = await requestJson("/api/account/cart/merge", {
          method: "POST",
          body: JSON.stringify({ items: guestItems.map(guestLine) })
        });
        applyAccountCart(merged);
        try { localStorage.removeItem(STORAGE_KEY); } catch (error) { console.warn("Guest cart cleanup failed:", error); }
      } else {
        const accountCart = await requestJson("/api/account/cart");
        applyAccountCart(accountCart);
      }
      return { ok: true, accountCart: true };
    } catch (error) {
      initializationError = error;
      console.error("PeakFit cart initialization failed:", error);
      if (!usesAccountCart) {
        items = readStored();
        publish(true);
      }
      return { ok: false, message: error.message, accountCart: usesAccountCart };
    }
  })();
  return initializationPromise;
}

export function getCart() { return items.map(item => ({ ...item })); }
export function getCartSummary() { return summary(); }

export async function addCartItem(raw) {
  const ready = await initializeCart();
  if (!ready.ok && usesAccountCart) return { ok: false, message: ready.message };
  if (initializationError && usesAccountCart) return { ok: false, message: initializationError.message };
  const incoming = normalize(raw);
  if (!incoming || incoming.availableStock < 1) return { ok: false, message: "This product is currently unavailable." };

  if (usesAccountCart) {
    try {
      const result = await requestJson("/api/account/cart/items", {
        method: "POST",
        body: JSON.stringify(guestLine(incoming))
      });
      applyAccountCart(result);
      return { ok: true, persistent: true };
    } catch (error) { return { ok: false, message: error.message }; }
  }

  const index = items.findIndex(item => item.key === incoming.key);
  const current = index >= 0 ? items[index].quantity : 0;
  const next = current + incoming.quantity;
  if (next > incoming.availableStock) {
    return { ok: false, message: "Only " + Math.max(0, incoming.availableStock - current) + " more units are available for this option." };
  }
  if (index >= 0) items[index] = { ...items[index], ...incoming, quantity: next };
  else items.push(incoming);
  const persistent = persist();
  publish(persistent);
  return { ok: true, persistent };
}

export async function updateCartItem(key, quantity) {
  const ready = await initializeCart();
  if (!ready.ok && usesAccountCart) return { ok: false, message: ready.message };
  if (initializationError && usesAccountCart) return { ok: false, message: initializationError.message };
  const item = items.find(entry => entry.key === key);
  const value = Number(quantity);
  if (!item) return { ok: false, message: "Cart item was not found." };
  if (!Number.isInteger(value) || value < 1) return { ok: false, message: "Quantity must be a whole number of at least 1." };
  if (value > item.availableStock) return { ok: false, message: "Only " + item.availableStock + " units are available." };

  if (usesAccountCart) {
    if (!item.variantId) return { ok: false, message: "This cart option needs to be refreshed. Remove it and add it again." };
    try {
      const result = await requestJson("/api/account/cart/items/" + encodeURIComponent(item.variantId), {
        method: "PATCH", body: JSON.stringify({ quantity: value })
      });
      applyAccountCart(result);
      return { ok: true, persistent: true };
    } catch (error) { return { ok: false, message: error.message }; }
  }

  item.quantity = value;
  const persistent = persist();
  publish(persistent);
  return { ok: true, persistent };
}

export async function removeCartItem(key) {
  const ready = await initializeCart();
  if (!ready.ok && usesAccountCart) return { ok: false, message: ready.message };
  if (initializationError && usesAccountCart) return { ok: false, message: initializationError.message };
  const item = items.find(entry => entry.key === key);
  if (!item) return { ok: false, message: "Cart item was not found." };
  if (usesAccountCart) {
    if (!item.variantId) return { ok: false, message: "This cart option needs to be refreshed. Remove it and add it again." };
    try {
      const result = await requestJson("/api/account/cart/items/" + encodeURIComponent(item.variantId), { method: "DELETE" });
      applyAccountCart(result);
      return { ok: true, persistent: true };
    } catch (error) { return { ok: false, message: error.message }; }
  }
  items = items.filter(entry => entry.key !== key);
  const persistent = persist();
  publish(persistent);
  return { ok: true, persistent };
}

export async function clearCart() {
  const ready = await initializeCart();
  if (!ready.ok && usesAccountCart) return { ok: false, message: ready.message };
  if (initializationError && usesAccountCart) return { ok: false, message: initializationError.message };
  if (usesAccountCart) {
    try {
      const result = await requestJson("/api/account/cart", { method: "DELETE" });
      applyAccountCart(result);
      return { ok: true, persistent: true };
    } catch (error) { return { ok: false, message: error.message }; }
  }
  items = [];
  const persistent = persist();
  publish(persistent);
  return { ok: true, persistent };
}

export function syncCartFromStorage() {
  if (usesAccountCart) return;
  items = readStored();
  publish(true);
}
export function formatCartPrice(amount) {
  return "EGP " + Number(amount).toLocaleString("en-EG", { maximumFractionDigits: 0 });
}
export const CART_STORAGE_KEY = STORAGE_KEY;
