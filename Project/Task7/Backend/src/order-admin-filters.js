const { cleanString, fail } = require('./validation');
const { ORDER_STATUSES } = require('./order-workflow');

function validDateFilter(value, label) {
  const date = cleanString(value, 10);
  if (!date) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw fail(`${label} must use YYYY-MM-DD format.`);
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw fail(`${label} must be a valid calendar date.`);
  }
  return date;
}

function orderFilterParts(query, { canViewPii = false, canViewFinancials = false } = {}) {
  const conditions = [];
  const params = [];
  const search = cleanString(query.q, 100);
  if (search) {
    const like = `%${search}%`;
    if (canViewPii) {
      conditions.push('(CONVERT(NVARCHAR(20), o.order_id) LIKE ? OR c.full_name LIKE ? OR c.email LIKE ?)');
      params.push(like, like, like);
    } else {
      // Do not allow unauthorized roles to probe customer names or emails.
      conditions.push('CONVERT(NVARCHAR(20), o.order_id) LIKE ?');
      params.push(like);
    }
  }

  const status = cleanString(query.status, 20);
  if (status && status !== 'All') {
    if (!ORDER_STATUSES.includes(status)) throw fail('Choose a valid order status.');
    conditions.push('o.order_status = ?');
    params.push(status);
  }

  const paymentStatus = cleanString(query.paymentStatus, 20);
  if (paymentStatus && paymentStatus !== 'All') {
    if (!canViewFinancials) throw fail('Payment filters are restricted to authorized finance roles.', 403);
    const allowedPaymentStatuses = ['Pending', 'Paid', 'Failed', 'Refunded', 'Unpaid'];
    if (!allowedPaymentStatuses.includes(paymentStatus)) throw fail('Choose a valid payment status.');
    const latestPaymentStatus = `(SELECT TOP (1) p.payment_status FROM payments p WHERE p.order_id = o.order_id ORDER BY p.created_at DESC, p.payment_id DESC)`;
    conditions.push(paymentStatus === 'Unpaid' ? `${latestPaymentStatus} IS NULL` : `${latestPaymentStatus} = ?`);
    if (paymentStatus !== 'Unpaid') params.push(paymentStatus);
  }

  const dateFrom = validDateFilter(query.dateFrom, 'Start date');
  const dateTo = validDateFilter(query.dateTo, 'End date');
  if (dateFrom && dateTo && dateFrom > dateTo) throw fail('Start date cannot be after end date.');
  if (dateFrom) { conditions.push('o.order_date >= ?'); params.push(dateFrom); }
  if (dateTo) { conditions.push('o.order_date < DATEADD(day, 1, ?)'); params.push(dateTo); }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}


module.exports = { validDateFilter, orderFilterParts };

