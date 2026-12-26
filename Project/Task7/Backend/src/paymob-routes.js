const express = require('express');
const { asyncHandler } = require('./http');
const { processPaymobCallback } = require('./paymob');

const router = express.Router();
router.post('/paymob/webhook', asyncHandler(async (req, res) => {
  const result = await processPaymobCallback(req.body, String(req.query.hmac || ''));
  res.status(200).json(result);
}));

module.exports = { router };
