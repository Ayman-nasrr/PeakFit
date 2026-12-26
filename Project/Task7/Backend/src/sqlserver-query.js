/*
 * SQL Server compatibility adapter for the existing parameterized queries.
 * It keeps the backend's simple execute/query call surface (returning
 * [rows, metadata]) while translating positional ? parameters and INSERT identity
 * retrieval to syntax supported by Microsoft SQL Server.
 */
const IDENTITY_COLUMNS = Object.freeze({
  customers: 'customer_id',
  carts: 'cart_id',
  addresses: 'address_id',
  password_reset_tokens: 'reset_id',
  products: 'product_id',
  product_variants: 'variant_id',
  product_images: 'image_id',
  categories: 'category_id',
  stock_movements: 'movement_id',
  roles: 'role_id',
  admins: 'admin_id',
  reviews: 'review_id',
  orders: 'order_id',
  order_items: 'order_item_id',
  payments: 'payment_id'
});

function addIdentityOutput(statement) {
  const match = statement.match(/(\bINSERT\s+INTO\s+(?:\[dbo\]\.)?\[?([a-zA-Z_][\w]*)\]?\s*\([\s\S]*?\))\s*(VALUES\b)/i);
  if (!match || /\bOUTPUT\b/i.test(statement)) return statement;
  const identityColumn = IDENTITY_COLUMNS[match[2].toLowerCase()];
  if (!identityColumn) return statement;
  return statement.replace(match[0], `${match[1]} OUTPUT INSERTED.${identityColumn} AS insertId ${match[3]}`);
}

function replaceQuestionMarks(statement) {
  let output = '';
  let count = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let i = 0; i < statement.length; i += 1) {
    const char = statement[i];
    const next = statement[i + 1];

    if (lineComment) {
      output += char;
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      output += char;
      if (char === '*' && next === '/') {
        output += next;
        i += 1;
        blockComment = false;
      }
      continue;
    }
    if (quote) {
      output += char;
      if (char === quote) {
        // SQL escapes a quote by doubling it ('' / "" / ]]).
        if (next === quote) {
          output += next;
          i += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (char === '-' && next === '-') {
      output += char + next;
      i += 1;
      lineComment = true;
      continue;
    }
    if (char === '/' && next === '*') {
      output += char + next;
      i += 1;
      blockComment = true;
      continue;
    }
    if (char === "'" || char === '"' || char === '[') {
      quote = char === '[' ? ']' : char;
      output += char;
      continue;
    }
    if (char === '?') {
      output += `@p${count}`;
      count += 1;
      continue;
    }
    output += char;
  }

  return { text: output, count };
}

function convertStatement(statement, values = []) {
  let text = String(statement);
  const params = Array.isArray(values) ? [...values] : [];

  // Convert the original MySQL pagination pair and preserve its [limit, offset] argument order.
  if (/\bLIMIT\s+\?\s+OFFSET\s+\?\s*;?\s*$/i.test(text)) {
    text = text.replace(/\bLIMIT\s+\?\s+OFFSET\s+\?\s*;?\s*$/i, 'OFFSET ? ROWS FETCH NEXT ? ROWS ONLY');
    if (params.length >= 2) {
      const limit = params[params.length - 2];
      const offset = params[params.length - 1];
      params.splice(params.length - 2, 2, offset, limit);
    }
  }

  // Legacy MySQL expressions retained in a few original statements.
  text = text.replace(/\bUTC_TIMESTAMP\s*\(\s*\)/gi, 'SYSUTCDATETIME()');
  text = text.replace(/\bTRUE\b/gi, '1').replace(/\bFALSE\b/gi, '0');
  text = text.replace(/\bWITH\s+RECURSIVE\b/gi, 'WITH');
  text = text.replace(/\s+FOR\s+UPDATE\b/gi, '');

  const converted = replaceQuestionMarks(text);
  if (converted.count !== params.length) {
    throw new Error(`SQL parameter mismatch: statement has ${converted.count} placeholder(s), received ${params.length} value(s).`);
  }

  return {
    text: addIdentityOutput(converted.text),
    params
  };
}

module.exports = { convertStatement, addIdentityOutput, replaceQuestionMarks };
