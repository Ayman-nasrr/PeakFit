/* Database-backed catalogue adapter. The JSON fixture remains available when Sections 5–6
   are launched with the simple static-file server instead of the Section 7 backend. */
const PRODUCTS_URL = new URL('../../assets/data/products.json', import.meta.url);
let productsPromise = null;
let catalogueSource = 'unknown';

async function loadStaticCatalogue() {
  const response = await fetch(PRODUCTS_URL, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('The local catalogue fixture could not be loaded.');
  const data = await response.json();
  if (!Array.isArray(data)) throw new TypeError('The local product catalogue must be a JSON array.');
  catalogueSource = 'static';
  return data;
}

export async function loadProducts({ refresh = false } = {}) {
  if (refresh || !productsPromise) {
    productsPromise = fetch('/api/catalog/products', {
      headers: { Accept: 'application/json' }, cache: 'no-store'
    }).then(async (response) => {
      if (response.status === 404) return loadStaticCatalogue();
      if (!response.ok) throw new Error('The database catalogue request failed with status ' + response.status + '.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new TypeError('The database catalogue response must be an array.');
      catalogueSource = 'database';
      return data;
    }).catch(async (error) => {
      // A network error means the older static preview server is probably being used.
      if (error instanceof TypeError) return loadStaticCatalogue();
      productsPromise = null;
      throw error;
    });
  }
  return productsPromise;
}

export async function getProduct(id) {
  const products = await loadProducts();
  return products.find((product) => String(product.id) === String(id))
    || products.find((product) => product.id === 'bands')
    || products[0]
    || null;
}

export function getCatalogueSource() { return catalogueSource; }

export function formatEGP(amount) {
  return 'EGP ' + Number(amount).toLocaleString('en-EG', { maximumFractionDigits: 2 });
}
