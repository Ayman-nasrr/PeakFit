const ORDER_STATUSES = Object.freeze(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']);

const ORDER_STATUS_TRANSITIONS = Object.freeze({
  Pending: Object.freeze(['Processing', 'Cancelled']),
  Processing: Object.freeze(['Shipped', 'Cancelled']),
  Shipped: Object.freeze(['Delivered']),
  Delivered: Object.freeze([]),
  Cancelled: Object.freeze([])
});

function canTransitionOrderStatus(currentStatus, nextStatus) {
  if (!ORDER_STATUSES.includes(currentStatus) || !ORDER_STATUSES.includes(nextStatus)) return false;
  return ORDER_STATUS_TRANSITIONS[currentStatus].includes(nextStatus);
}

function nextOrderStatuses(currentStatus) {
  return [...(ORDER_STATUS_TRANSITIONS[currentStatus] || [])];
}

module.exports = { ORDER_STATUSES, ORDER_STATUS_TRANSITIONS, canTransitionOrderStatus, nextOrderStatuses };
