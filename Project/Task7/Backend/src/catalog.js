const express = require('express');
const { pool } = require('./db');
const { asyncHandler } = require('./http');
const { positiveId, cleanString, integer, money, fail } = require('./validation');

const router = express.Router();
const FALLBACK_IMAGES = {
  1: '/assets/images/product-dumbbells.svg',
  2: '/assets/images/product-rope.svg',
  3: '/assets/images/product-bands.svg',
  4: '/assets/images/product-football.svg',
  5: '/assets/images/product-bottle.svg',
  6: '/assets/images/product-bag.svg',
  7: '/assets/images/product-gloves.svg',
  8: '/assets/images/product-roller.svg',
  9: '/assets/images/product-football.svg',
  10: '/assets/images/product-cones.svg'
};
function storefrontCategory(categoryName) {
  const name = String(categoryName || '').toLowerCase();
  if (/football|team sport/.test(name)) return 'Football & Team Sports';
  if (/running|sportswear|accessor|outdoor/.test(name)) return 'Running & Activewear';
  return 'Gym & Strength';
}
function sportForCategory(category) {
  if (category === 'Football & Team Sports') return 'Football';
  if (category === 'Running & Activewear') return 'Running';
  return 'Gym';
}
function publicImage(path, fallback) {
  if (!path) return fallback;
  const value = String(path).trim();
  if (/^https:\/\//i.test(value)) return value;
  if (value.startsWith('/assets/') || value.startsWith('/uploads/')) return value;
  if (value.startsWith('assets/') || value.startsWith('uploads/')) return `/${value}`;
  return fallback;
}

async function loadProductRows(whereSql = 'p.deleted_at IS NULL AND p.product_status <> \'Discontinued\'', params = [], orderSql = 'p.product_id DESC') {
  const [products] = await pool.execute(
    `SELECT p.product_id, p.category_id, c.category_name, p.sku, p.product_name, p.description, p.brand,
            p.price, p.stock_quantity, p.image_url, p.product_status, p.created_at, p.low_stock_threshold
     FROM products p JOIN categories c ON c.category_id = p.category_id
     WHERE ${whereSql} ORDER BY ${orderSql}`,
    params
  );
  if (!products.length) return [];
  const ids = products.map((item) => item.product_id);
  const marks = ids.map(() => '?').join(',');
  const [variants] = await pool.execute(
    `SELECT variant_id, product_id, variant_name, size, color, variant_sku, price, stock_quantity
     FROM product_variants WHERE is_active = 1 AND product_id IN (${marks}) ORDER BY variant_id ASC`, ids
  );
  const [images] = await pool.execute(
    `SELECT image_id, product_id, image_path, alt_text, is_main, sort_order
     FROM product_images WHERE product_id IN (${marks}) ORDER BY is_main DESC, sort_order ASC, image_id ASC`, ids
  );
  const [ratings] = await pool.execute(
    `SELECT product_id, AVG(rating) AS average_rating, COUNT(*) AS review_count
     FROM reviews WHERE is_verified_purchase = 1 AND product_id IN (${marks}) GROUP BY product_id`, ids
  );
  const byProduct = (rows) => rows.reduce((map, row) => {
    (map[row.product_id] ||= []).push(row);
    return map;
  }, Object.create(null));
  const variantMap = byProduct(variants);
  const imageMap = byProduct(images);
  const ratingMap = ratings.reduce((map, row) => { map[row.product_id] = row; return map; }, Object.create(null));

  return products.map((row) => {
    const category = storefrontCategory(row.category_name);
    const fallback = FALLBACK_IMAGES[row.category_id] || '/assets/images/hero-athlete.svg';
    const productImages = imageMap[row.product_id] || [];
    const gallery = productImages.map((image) => ({
      src: publicImage(image.image_path, fallback), alt: image.alt_text || row.product_name
    }));
    const mainImage = productImages.find((image) => image.is_main) || productImages[0];
    const variantRows = variantMap[row.product_id] || [];
    const review = ratingMap[row.product_id] || {};
    const image = publicImage(mainImage?.image_path || row.image_url, fallback);
    return {
      id: String(row.product_id),
      name: row.product_name,
      category,
      sport: sportForCategory(category),
      price: Number(row.price),
      stock: Number(row.stock_quantity),
      rating: Number(review.average_rating || 0),
      reviews: Number(review.review_count || 0),
      tag: Number(row.stock_quantity) <= Number(row.low_stock_threshold) && Number(row.stock_quantity) > 0
        ? 'LOW STOCK' : Number(row.stock_quantity) > 0 ? 'IN STOCK' : 'SOLD OUT',
      image,
      alt: row.product_name,
      description: row.description || '',
      variants: variantRows.map((variant) => variant.variant_name),
      variantOptions: variantRows.map((variant) => ({
        id: Number(variant.variant_id), name: variant.variant_name, size: variant.size,
        color: variant.color, sku: variant.variant_sku,
        price: Number(variant.price), stock: Number(variant.stock_quantity)
      })),
      sku: row.sku,
      createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : '',
      gallery: gallery.length ? gallery : [{ src: image, alt: row.product_name }]
    };
  });
}

router.get('/products', asyncHandler(async (req, res) => {
  const products = await loadProductRows();
  res.set('Cache-Control', 'no-store');
  res.json(products);
}));

router.get('/products/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) throw fail('Invalid product id.', 400);
  const products = await loadProductRows('p.product_id = ? AND p.deleted_at IS NULL AND p.product_status <> \'Discontinued\'', [id], 'p.product_id ASC');
  if (!products.length) throw fail('Product not found.', 404);
  res.json(products[0]);
}));

router.get('/products/:id/reviews', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.', 400);
  const [summaryRows] = await pool.execute(
    `SELECT COALESCE(AVG(CAST(rating AS DECIMAL(10,2))), 0) AS average_rating, COUNT(*) AS review_count
     FROM reviews WHERE product_id = ? AND is_verified_purchase = 1`, [productId]
  );
  const [rows] = await pool.execute(
    `SELECT TOP (30) rating, review_text, review_date
     FROM reviews WHERE product_id = ? AND is_verified_purchase = 1
     ORDER BY review_date DESC, review_id DESC`, [productId]
  );
  res.set('Cache-Control', 'no-store');
  res.json({
    summary: { averageRating: Number(summaryRows[0]?.average_rating || 0), reviewCount: Number(summaryRows[0]?.review_count || 0) },
    reviews: rows.map((row) => ({ rating: Number(row.rating), reviewText: row.review_text || '', reviewDate: row.review_date, reviewerLabel: 'Verified buyer' }))
  });
}));

module.exports = { router, loadProductRows };
