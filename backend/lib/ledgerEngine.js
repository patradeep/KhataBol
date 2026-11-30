const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function normalizeIndicDigits(value) {
  const bengali = '০১২৩৪৫৬৭৮৯';
  const devanagari = '०१२३४५६७८९';
  return value.replace(/[০-৯०-९]/g, (ch) => {
    const bnIdx = bengali.indexOf(ch);
    if (bnIdx !== -1) return String(bnIdx);
    const hiIdx = devanagari.indexOf(ch);
    return hiIdx !== -1 ? String(hiIdx) : ch;
  });
}

const normalizeText = (value) =>
  normalizeIndicDigits(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const compactText = (value) =>
  normalizeIndicDigits(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '');

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function matchProduct(query, products, explicitId) {
  if (explicitId) {
    const byId = products.find((p) => p.id === explicitId);
    if (byId) return byId;
  }
  const qNorm = normalizeText(query || '');
  const qCompact = compactText(query || '');
  if (!qNorm) return null;

  for (const p of products) {
    if (normalizeText(p.name) === qNorm || compactText(p.name) === qCompact) return p;
    for (const alias of p.aliases ?? []) {
      if (normalizeText(alias) === qNorm || compactText(alias) === qCompact) return p;
    }
  }

  const substringHits = products
    .filter((p) => {
      const pNorm = normalizeText(p.name);
      if (pNorm.length >= 2 && (pNorm.includes(qNorm) || qNorm.includes(pNorm))) return true;
      return (p.aliases ?? []).some((a) => {
        const aNorm = normalizeText(a);
        return aNorm.length >= 2 && (aNorm.includes(qNorm) || qNorm.includes(aNorm));
      });
    })
    .sort((a, b) => b.name.length - a.name.length);
  if (substringHits.length > 0) return substringHits[0];

  let bestProduct = null;
  let bestScore = Infinity;
  for (const p of products) {
    const candidates = [p.name, ...(p.aliases ?? [])];
    for (const c of candidates) {
      const cCompact = compactText(c);
      if (!cCompact) continue;
      const dist = levenshtein(qCompact, cCompact);
      const maxLen = Math.max(qCompact.length, cCompact.length);
      if (dist / maxLen <= 0.38 && dist < bestScore) {
        bestScore = dist;
        bestProduct = p;
      }
    }
  }
  return bestProduct;
}

export function formatCustomerLabel(c) {
  if (!c.tag_or_location) return c.name;
  const tagLower = c.tag_or_location.toLowerCase();
  const isLocation =
    tagLower.includes('road') ||
    tagLower.includes('market') ||
    tagLower.includes('nagar') ||
    tagLower.includes('gali') ||
    tagLower.includes('chowk') ||
    tagLower.includes('station');
  return isLocation ? `${c.name} from ${c.tag_or_location}` : `${c.name} ${c.tag_or_location}`;
}

export function findMatchingCustomers(rawName, rawTag, customers, resolvedId) {
  if (resolvedId) {
    const exact = customers.find((c) => c.id === resolvedId);
    return exact ? [exact] : [];
  }
  const nameNorm = normalizeText(rawName ?? '');
  const tagNorm = normalizeText(rawTag ?? '');
  if (!nameNorm) return [];

  const combinedMatches = customers.filter((c) => {
    const full = normalizeText(`${c.name} ${c.tag_or_location ?? ''}`);
    const fullWithFrom = normalizeText(`${c.name} from ${c.tag_or_location ?? ''}`);
    return (
      full === nameNorm ||
      fullWithFrom === nameNorm ||
      (c.tag_or_location &&
        nameNorm.includes(normalizeText(c.name)) &&
        nameNorm.includes(normalizeText(c.tag_or_location)))
    );
  });
  if (combinedMatches.length > 0) return combinedMatches;

  let nameMatches = customers.filter((c) => {
    const cName = normalizeText(c.name);
    if (cName === nameNorm) return true;
    if (nameNorm.startsWith(cName + ' ') || cName.startsWith(nameNorm + ' ')) return true;
    return levenshtein(cName, nameNorm) <= 1 && nameNorm.length >= 3;
  });

  if (tagNorm && nameMatches.length > 0) {
    const tagged = nameMatches.filter((c) => {
      const cTag = normalizeText(c.tag_or_location ?? '');
      return cTag && (cTag.includes(tagNorm) || tagNorm.includes(cTag));
    });
    if (tagged.length > 0) nameMatches = tagged;
  }

  return nameMatches;
}

const formatINR = (amount) =>
  `₹${Math.abs(round2(amount)).toLocaleString('en-IN')}`;

function parseIndianDate(text) {
  const monthMap = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
  };
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const now = new Date();
  const currentYear = now.getFullYear();

  const mdy = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?\b/i
  );
  if (mdy) {
    const month = monthMap[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const year = mdy[3] ? Number(mdy[3]) : currentYear;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const dmy = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s*(20\d{2}))?\b/i
  );
  if (dmy) {
    const day = Number(dmy[1]);
    const month = monthMap[dmy[2].toLowerCase()];
    const year = dmy[3] ? Number(dmy[3]) : currentYear;
    if (month && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  if (/\btomorrow\b|\bkal\b|\bagle\s+din\b/i.test(text)) {
    const d = new Date(now.getTime() + 86400000);
    return d.toISOString().slice(0, 10);
  }
  return null;
}

const cleanNumber = (raw) => Number(String(raw).replace(/,/g, ''));

export function parseCommandHeuristic(transcript, products, customers) {
  const text = normalizeIndicDigits(transcript.trim());
  const lower = text.toLowerCase();

  const detectCustomer = () => {
    for (const c of customers) {
      if (c.tag_or_location) {
        const tagLower = c.tag_or_location.toLowerCase();
        const nameLower = c.name.toLowerCase();
        if (lower.includes(nameLower) && lower.includes(tagLower)) {
          return { name: c.name, tag: c.tag_or_location };
        }
      }
    }
    for (const c of customers) {
      const re = new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(text)) {
        return { name: c.name, tag: null };
      }
    }
    const leadingName = text.match(
      /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:bought|took|purchased|paid|deposited|gave|wants|needs|ko|ne)\b/
    );
    if (leadingName) {
      const parts = leadingName[1].trim().split(/\s+/);
      return { name: parts[0], tag: parts.slice(1).join(' ') || null };
    }
    const forName = text.match(/(?:for|to|does|from)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/);
    if (forName) {
      const parts = forName[1].trim().split(/\s+/);
      return { name: parts[0], tag: parts.slice(1).join(' ') || null };
    }
    return { name: null, tag: null };
  };

  // 1. Read-only queries
  if (
    /(?:how much|how many|left|remaining|stock|kitna|bacha|koto|pending dates?|dues?|balance|udhaar|udhar|hisab|কত|বাকি আছে|হিসাব|আছে)/i.test(
      lower
    ) &&
    !/(?:bought|took|sold|add|restock|deposited|paid|credit|due\s+[a-z]+\s+\d|নিয়েছে|কিনেছে|জমা|দিয়েছে)/i.test(
      lower
    )
  ) {
    if (/(?:pending|dates?|due|balance|udhaar|udhar|owes|advance|hisab|বাকি|ধার|হিসাব)/i.test(lower)) {
      const cust = detectCustomer();
      if (cust.name) {
        return {
          intent: 'QUERY_CUSTOMER',
          customer_name: cust.name,
          customer_tag: cust.tag,
          raw_transcript: text,
        };
      }
    }
    for (const p of products) {
      const candidates = [p.name, ...(p.aliases ?? [])];
      if (candidates.some((c) => lower.includes(c.toLowerCase()))) {
        return {
          intent: 'QUERY_STOCK',
          query_product_name: p.name,
          raw_transcript: text,
        };
      }
    }
  }

  // 2. Advance Deposit
  if (
    /(?:advance|jama|অ্যাডভান্স|জমা)/i.test(lower) &&
    /(?:deposit|deposited|gave|added|diya|rakha|দিয়েছে|দিয়েছে|রেখেছে|করেছে)/i.test(lower)
  ) {
    const cust = detectCustomer();
    const amtMatch = text.match(/(?:₹|rs\.?|inr|টাকা)?\s*(\d[\d,]*(?:\.\d+)?)/i);
    return {
      intent: 'ADVANCE_DEPOSIT',
      customer_name: cust.name,
      customer_tag: cust.tag,
      deposit_amount: amtMatch ? cleanNumber(amtMatch[1]) : 0,
      raw_transcript: text,
    };
  }

  // 3. Restock
  if (/^\s*(?:add|restock|received|stock\s+in|brought|যোগ|স্টক)/i.test(lower)) {
    const qtyMatch = text.match(
      /(\d+(?:\.\d+)?)\s*(?:units?|pcs|pieces?|kg|kilo|l|litres?|liters?|packets?|packs?|কেজি|পিস|লিটার)?(?:\s+of)?\s+([\p{L}\p{N}\s]+?)(?:\s+(?:at|@|for|worth|₹|rs|টাকা)|$)/iu
    );
    const priceEachMatch = text.match(/(?:at|@)\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:each|per|\/)?/i);
    const totalMatch = text.match(/(?:for|worth)\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)/i);
    if (qtyMatch) {
      const quantity = cleanNumber(qtyMatch[1]);
      const productName = qtyMatch[2].trim();
      const unitPrice = priceEachMatch
        ? cleanNumber(priceEachMatch[1])
        : totalMatch && quantity > 0
          ? cleanNumber(totalMatch[1]) / quantity
          : null;
      return {
        intent: 'RESTOCK',
        items: [{ product_name: productName, quantity, unit_price: unitPrice }],
        raw_transcript: text,
      };
    }
  }

  // 4. Credit Settlement
  if (
    /(?:paid|settled|cleared|returned|diya|chukaya|দিয়েছে|দিয়েছে|শোধ)/i.test(lower) &&
    !/(?:bought|took|purchased|units?|pcs|kg|rice|oil|নিয়েছে|কিনেছে|কেজি|চাল|তেল)/i.test(lower)
  ) {
    const cust = detectCustomer();
    const amtMatch = text.match(/(?:₹|rs\.?|inr|টাকা)?\s*(\d[\d,]*(?:\.\d+)?)/i);
    if (cust.name && amtMatch) {
      return {
        intent: 'CREDIT_SETTLEMENT',
        customer_name: cust.name,
        customer_tag: cust.tag,
        amount_paid_now: cleanNumber(amtMatch[1]),
        raw_transcript: text,
      };
    }
  }

  // 5. Multi-item Order
  const cust = detectCustomer();
  const dueDate = parseIndianDate(text);
  const isCredit = /(?:credit|udhaar|udhar|baaki|baki|due|later|বাকি|ধার|উধার)/i.test(lower);
  const paidMatch = text.match(/(?:paid|নগদ)\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)/i);

  const normalizedSeparators = text.replace(/(\d),(?=\d{3}\b)/g, '$1');
  const segments = normalizedSeparators.split(/,|\band\b|\bএবং\b|\bআর\b/i);
  const items = [];

  for (const seg of segments) {
    const m = seg.match(
      /(\d+(?:\.\d+)?)\s*(?:units?|pcs|pieces?|kg|kilo|l|litres?|liters?|packets?|packs?|কেজি|পিস|লিটার)?\s*(?:of\s+)?([\p{L}][\p{L}\p{N}\s]{0,28}?)(?:\s+(?:for|at|@|দাম|টাকায়)\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?))?(?:\s+on\s+credit|\s+due\b|\s+বাকি|\s+ধার|$)/iu
    );
    if (!m) continue;
    const qty = cleanNumber(m[1]);
    const prodText = m[2]
      .replace(/\b(on\s+credit|due.*|paid.*|bought|took)\b/gi, '')
      .trim();
    if (!prodText) continue;
    const matched = matchProduct(prodText, products);
    if (!matched && prodText.split(/\s+/).length > 3) continue;

    const priceNum = m[3] ? cleanNumber(m[3]) : null;
    const isPerUnit = /\b(?:at|@|each|per)\b/i.test(seg);
    items.push({
      product_id: matched?.id ?? null,
      product_name: matched?.name ?? prodText,
      quantity: qty,
      line_total: priceNum !== null ? (isPerUnit ? round2(priceNum * qty) : priceNum) : null,
      unit_price: priceNum !== null && isPerUnit ? priceNum : null,
    });
  }

  if (items.length > 0) {
    const amountPaidNow = paidMatch ? cleanNumber(paidMatch[1]) : null;
    const paymentMode =
      amountPaidNow !== null && amountPaidNow > 0
        ? 'PARTIAL'
        : isCredit || dueDate
          ? 'CREDIT'
          : 'PAID';
    return {
      intent: 'CREATE_ORDER',
      customer_name: cust.name,
      customer_tag: cust.tag,
      payment_mode: paymentMode,
      amount_paid_now: amountPaidNow,
      due_date: dueDate,
      items,
      raw_transcript: text,
    };
  }

  return { intent: 'UNKNOWN', raw_transcript: text };
}

async function recomputeCustomerPendingState(store, customer) {
  const allOrders = await store.getOrders();
  const openCreditOrders = allOrders.filter(
    (o) =>
      o.customer_id === customer.id &&
      !o.is_cleared &&
      o.credit_added > 0 &&
      (o.type === 'SALE_CREDIT' || o.type === 'SALE_PARTIAL')
  );
  const dueDates = openCreditOrders
    .map((o) => o.due_date)
    .filter(Boolean)
    .sort();
  const pendingCount = customer.signed_balance < 0 ? openCreditOrders.length : 0;
  const nextDue = customer.signed_balance < 0 ? dueDates[0] ?? null : null;

  return store.updateCustomer(customer.id, {
    pending_dates_count: pendingCount,
    next_due_date: nextDue,
  });
}

export async function previewVoicePayload(payload, store) {
  const [products, customers] = await Promise.all([
    store.getProducts(),
    store.getCustomers(),
  ]);

  const enrichedItems = (payload.items ?? []).map((item) => {
    const matched = matchProduct(item.product_name, products, item.product_id);
    const qty = round2(item.quantity || 1);
    const unitPrice =
      item.unit_price && item.unit_price > 0
        ? round2(item.unit_price)
        : item.line_total && item.line_total > 0 && qty > 0
          ? round2(item.line_total / qty)
          : matched
            ? round2(matched.default_price)
            : 0;
    const lineTotal =
      item.line_total && item.line_total > 0
        ? round2(item.line_total)
        : round2(qty * unitPrice);
    return {
      product_id: matched?.id ?? item.product_id ?? null,
      product_name: matched?.name ?? item.product_name,
      quantity: qty,
      unit_price: unitPrice,
      line_total: lineTotal,
    };
  });

  const customerMatches = findMatchingCustomers(
    payload.customer_name,
    payload.customer_tag,
    customers,
    payload.resolved_customer_id
  );

  const enrichedPayload = {
    ...payload,
    resolved_customer_id:
      customerMatches.length === 1
        ? customerMatches[0].id
        : payload.resolved_customer_id ?? null,
    discount_amount: round2(payload.discount_amount ?? 0),
    items: enrichedItems,
  };

  const reply =
    customerMatches.length >= 2
      ? `Heard: "${payload.raw_transcript}". Please verify the text, choose which ${payload.customer_name}, and confirm prices/discount.`
      : 'Please verify the transcribed command and prices before saving.';

  return {
    status: 'PREVIEW_CONFIRM',
    transcript: payload.raw_transcript,
    spoken_reply: reply,
    candidates: customerMatches.length >= 2 ? customerMatches : undefined,
    customer: customerMatches.length === 1 ? customerMatches[0] : null,
    pending_payload: enrichedPayload,
  };
}

export async function executeVoicePayload(payload, store) {
  const [products, customers] = await Promise.all([
    store.getProducts(),
    store.getCustomers(),
  ]);
  const transcript = payload.raw_transcript;

  if (payload.intent === 'UNKNOWN') {
    return {
      status: 'ERROR',
      transcript,
      spoken_reply:
        "Sorry, I couldn't understand that command. Try saying: Ram Sharma bought 2 units of XYZ on credit, or How much XYZ is left?",
      error_message: 'Unrecognized command intent',
    };
  }

  // 1. Read-only Stock Query
  if (payload.intent === 'QUERY_STOCK') {
    const queryName =
      payload.query_product_name ?? payload.items?.[0]?.product_name ?? '';
    const product = matchProduct(queryName, products, payload.items?.[0]?.product_id);
    if (!product) {
      return {
        status: 'READ_ONLY_ANSWER',
        transcript,
        spoken_reply: `I could not find "${queryName || 'that product'}" in your stock list.`,
      };
    }
    const lowNote =
      product.stock_quantity <= product.low_stock_threshold
        ? ' Stock is running low.'
        : '';
    return {
      status: 'READ_ONLY_ANSWER',
      transcript,
      spoken_reply: `You have ${product.stock_quantity} ${product.unit} of ${product.name} left in stock.${lowNote}`,
    };
  }

  // 2. Read-only Customer Query
  if (payload.intent === 'QUERY_CUSTOMER') {
    const matches = findMatchingCustomers(
      payload.customer_name,
      payload.customer_tag,
      customers,
      payload.resolved_customer_id
    );
    if (matches.length >= 2) {
      const labels = matches.map(formatCustomerLabel).join(' and ');
      return {
        status: 'DISAMBIGUATE_CUSTOMER',
        transcript,
        spoken_reply: `You have ${matches.length === 2 ? 'two' : matches.length} customers named ${payload.customer_name}: ${labels}. Which one?`,
        candidates: matches,
        pending_payload: payload,
      };
    }
    if (matches.length === 0) {
      return {
        status: 'READ_ONLY_ANSWER',
        transcript,
        spoken_reply: `I couldn't find any customer named ${payload.customer_name || 'that'} in your ledger.`,
      };
    }
    const c = matches[0];
    const label = formatCustomerLabel(c);
    let balanceText = 'has a settled account with ₹0 balance';
    if (c.signed_balance < 0) balanceText = `owes ${formatINR(c.signed_balance)}`;
    else if (c.signed_balance > 0) balanceText = `has ${formatINR(c.signed_balance)} advance balance`;
    const pendingText =
      c.pending_dates_count > 0
        ? ` with ${c.pending_dates_count} pending due date${c.pending_dates_count > 1 ? 's' : ''}${c.next_due_date ? ` (next due ${c.next_due_date})` : ''}`
        : '';
    return {
      status: 'READ_ONLY_ANSWER',
      transcript,
      customer: c,
      spoken_reply: `${label} ${balanceText}${pendingText}.`,
    };
  }

  // 3. Restock Inventory
  if (payload.intent === 'RESTOCK') {
    const rawItems = payload.items ?? [];
    if (rawItems.length === 0) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: 'Please mention the product name and quantity to restock.',
        error_message: 'Missing restock items',
      };
    }

    const resolvedItems = [];
    for (const item of rawItems) {
      if (!item.quantity || item.quantity <= 0) continue;
      let product = matchProduct(item.product_name, products, item.product_id);
      const inferredUnitPrice =
        item.unit_price && item.unit_price > 0
          ? item.unit_price
          : item.line_total && item.line_total > 0
            ? round2(item.line_total / item.quantity)
            : undefined;

      if (!product) {
        product = await store.createProduct({
          name: item.product_name.trim(),
          aliases: [item.product_name.trim().toLowerCase()],
          unit: 'pcs',
          default_price: inferredUnitPrice ?? 0,
          stock_quantity: 0,
          low_stock_threshold: 5,
        });
        products.push(product);
      }

      const unitPrice = inferredUnitPrice ?? product.default_price;
      const lineTotal =
        item.line_total && item.line_total > 0
          ? round2(item.line_total)
          : round2(item.quantity * unitPrice);

      resolvedItems.push({
        product,
        quantity: round2(item.quantity),
        lineTotal,
        newUnitPrice: inferredUnitPrice,
      });
    }

    if (resolvedItems.length === 0) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: 'Please specify a valid quantity to add to stock.',
        error_message: 'Invalid restock quantity',
      };
    }

    for (const entry of resolvedItems) {
      const updatedQty = round2(entry.product.stock_quantity + entry.quantity);
      entry.product = await store.updateProduct(entry.product.id, {
        stock_quantity: updatedQty,
        ...(entry.newUnitPrice ? { default_price: entry.newUnitPrice } : {}),
      });
    }

    const subtotal = round2(resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0));
    const invoiceNumber = await store.getNextInvoiceNumber();
    const order = await store.createOrder(
      {
        invoice_number: invoiceNumber,
        customer_id: null,
        type: 'RESTOCK',
        subtotal_amount: subtotal,
        discount_amount: 0,
        advance_used: 0,
        amount_paid_now: subtotal,
        credit_added: 0,
        due_date: null,
        is_cleared: true,
        raw_voice_transcript: transcript,
      },
      resolvedItems.map((i) => ({
        product_id: i.product.id,
        product_name_snapshot: i.product.name,
        quantity: i.quantity,
        line_total: i.lineTotal,
      }))
    );

    const summary = resolvedItems
      .map((i) => `${i.quantity} ${i.product.unit} of ${i.product.name} (now ${i.product.stock_quantity} ${i.product.unit})`)
      .join(', ');

    return {
      status: 'SUCCESS',
      transcript,
      order,
      spoken_reply: `Added ${summary} to stock.`,
    };
  }

  // Commands below require customer resolution
  const customerMatches = findMatchingCustomers(
    payload.customer_name,
    payload.customer_tag,
    customers,
    payload.resolved_customer_id
  );

  if (customerMatches.length >= 2) {
    const labels = customerMatches.map(formatCustomerLabel).join(' and ');
    return {
      status: 'DISAMBIGUATE_CUSTOMER',
      transcript,
      spoken_reply: `You have ${customerMatches.length === 2 ? 'two' : customerMatches.length} customers named ${payload.customer_name}: ${labels}. Which one?`,
      candidates: customerMatches,
      pending_payload: payload,
    };
  }

  let customer = customerMatches[0] ?? null;
  let customerWasCreated = false;
  if (!customer) {
    const newName = (payload.customer_name ?? '').trim();
    if (!newName) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: 'Please mention the customer name for this entry.',
        error_message: 'Missing customer name',
      };
    }
    const customerCode = await store.getNextCustomerCode();
    customer = await store.createCustomer({
      customer_code: customerCode,
      name: newName,
      tag_or_location: payload.customer_tag?.trim() || null,
      phone_number: null,
      signed_balance: 0,
      next_due_date: null,
      pending_dates_count: 0,
    });
    customerWasCreated = true;
  }

  // 4. Advance Deposit
  if (payload.intent === 'ADVANCE_DEPOSIT') {
    const amount = round2(payload.deposit_amount ?? payload.amount_paid_now ?? 0);
    if (amount <= 0) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: 'Please specify the advance deposit amount.',
        error_message: 'Invalid deposit amount',
      };
    }
    const newBalance = round2(customer.signed_balance + amount);
    let updatedCustomer = await store.updateCustomer(customer.id, {
      signed_balance: newBalance,
    });
    if (newBalance >= 0) {
      await store.updateOrdersForCustomer(customer.id, { is_cleared: true }, true);
      updatedCustomer = await store.updateCustomer(customer.id, {
        pending_dates_count: 0,
        next_due_date: null,
      });
    }
    const invoiceNumber = await store.getNextInvoiceNumber();
    const order = await store.createOrder(
      {
        invoice_number: invoiceNumber,
        customer_id: updatedCustomer.id,
        type: 'ADVANCE_DEPOSIT',
        subtotal_amount: amount,
        discount_amount: 0,
        advance_used: 0,
        amount_paid_now: amount,
        credit_added: 0,
        due_date: null,
        is_cleared: true,
        raw_voice_transcript: transcript,
      },
      []
    );
    const label = formatCustomerLabel(updatedCustomer);
    const balPhrase =
      newBalance >= 0
        ? `Advance balance is now ${formatINR(newBalance)}.`
        : `Remaining udhaar is ${formatINR(newBalance)}.`;
    return {
      status: 'SUCCESS',
      transcript,
      order: { ...order, customer: updatedCustomer },
      customer: updatedCustomer,
      spoken_reply: `Recorded ${formatINR(amount)} deposit from ${label}. ${balPhrase}`,
    };
  }

  // 5. Credit Settlement
  if (payload.intent === 'CREDIT_SETTLEMENT') {
    const amount = round2(payload.amount_paid_now ?? payload.deposit_amount ?? 0);
    if (amount <= 0) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: 'Please specify how much the customer paid.',
        error_message: 'Invalid settlement amount',
      };
    }
    const newBalance = round2(customer.signed_balance + amount);
    let updatedCustomer = await store.updateCustomer(customer.id, {
      signed_balance: newBalance,
    });
    if (newBalance >= 0) {
      await store.updateOrdersForCustomer(customer.id, { is_cleared: true }, true);
      updatedCustomer = await store.updateCustomer(customer.id, {
        pending_dates_count: 0,
        next_due_date: null,
      });
    } else {
      updatedCustomer = await recomputeCustomerPendingState(store, updatedCustomer);
    }

    const invoiceNumber = await store.getNextInvoiceNumber();
    const order = await store.createOrder(
      {
        invoice_number: invoiceNumber,
        customer_id: updatedCustomer.id,
        type: 'CREDIT_SETTLEMENT',
        subtotal_amount: amount,
        discount_amount: 0,
        advance_used: 0,
        amount_paid_now: amount,
        credit_added: 0,
        due_date: null,
        is_cleared: true,
        raw_voice_transcript: transcript,
      },
      []
    );
    const label = formatCustomerLabel(updatedCustomer);
    const statusText =
      newBalance === 0
        ? 'All dues are now cleared.'
        : newBalance > 0
          ? `Dues cleared and ${formatINR(newBalance)} is now in advance.`
          : `Remaining udhaar is ${formatINR(newBalance)}.`;
    return {
      status: 'SUCCESS',
      transcript,
      order: { ...order, customer: updatedCustomer },
      customer: updatedCustomer,
      spoken_reply: `Received ${formatINR(amount)} from ${label}. ${statusText}`,
    };
  }

  // 6. Multi-Item Order
  const rawItems = payload.items ?? [];
  if (rawItems.length === 0) {
    return {
      status: 'ERROR',
      transcript,
      spoken_reply: 'Please mention which items and quantities were bought.',
      error_message: 'No order items found',
    };
  }

  const matchedItems = [];
  for (const item of rawItems) {
    const product = matchProduct(item.product_name, products, item.product_id);
    if (!product) {
      return {
        status: 'ERROR',
        transcript,
        spoken_reply: `Product "${item.product_name}" was not found in your stock. Please add it in Stock first.`,
        error_message: `Unknown product: ${item.product_name}`,
      };
    }
    const qty = round2(item.quantity || 0);
    if (qty <= 0) continue;
    const lineTotal =
      item.line_total !== null && item.line_total !== undefined && item.line_total > 0
        ? round2(item.line_total)
        : item.unit_price !== null && item.unit_price !== undefined && item.unit_price > 0
          ? round2(qty * item.unit_price)
          : round2(qty * product.default_price);
    matchedItems.push({ product, quantity: qty, lineTotal });
  }

  if (matchedItems.length === 0) {
    return {
      status: 'ERROR',
      transcript,
      spoken_reply: 'No valid item quantities were found in your command.',
      error_message: 'Empty items',
    };
  }

  const requestedByProduct = new Map();
  for (const entry of matchedItems) {
    const prev = requestedByProduct.get(entry.product.id);
    requestedByProduct.set(entry.product.id, {
      product: entry.product,
      requested: round2((prev?.requested ?? 0) + entry.quantity),
    });
  }

  const insufficient = [];
  for (const { product, requested } of requestedByProduct.values()) {
    if (product.stock_quantity < requested) {
      insufficient.push({
        product_id: product.id,
        product_name: product.name,
        requested_quantity: requested,
        available_quantity: product.stock_quantity,
        unit: product.unit,
      });
    }
  }

  if (insufficient.length > 0) {
    const first = insufficient[0];
    return {
      status: 'INSUFFICIENT_STOCK',
      transcript,
      insufficient_items: insufficient,
      spoken_reply: `Not enough ${first.product_name} in stock. Requested ${first.requested_quantity} ${first.unit}, but only ${first.available_quantity} ${first.unit} left. Do you want to sell the available ${first.available_quantity} ${first.unit} instead?`,
    };
  }

  for (const { product, requested } of requestedByProduct.values()) {
    await store.updateProduct(product.id, {
      stock_quantity: round2(product.stock_quantity - requested),
    });
  }

  const subtotalAmount = round2(matchedItems.reduce((sum, i) => sum + i.lineTotal, 0));
  const discountAmount = round2(
    Math.min(subtotalAmount, Math.max(0, payload.discount_amount ?? 0))
  );
  const finalPayable = round2(Math.max(0, subtotalAmount - discountAmount));

  const explicitPaid = payload.amount_paid_now ?? 0;
  let cashPaidNow = 0;
  if (payload.payment_mode === 'PAID') {
    cashPaidNow = explicitPaid > 0 ? Math.min(finalPayable, round2(explicitPaid)) : finalPayable;
  } else if (payload.payment_mode === 'PARTIAL') {
    cashPaidNow = Math.min(finalPayable, Math.max(0, round2(explicitPaid)));
  }

  const unpaidBeforeAdvance = round2(Math.max(0, finalPayable - cashPaidNow));
  const advanceAvailable = Math.max(0, round2(customer.signed_balance));
  const advanceUsed = round2(Math.min(advanceAvailable, unpaidBeforeAdvance));
  const creditAdded = round2(Math.max(0, unpaidBeforeAdvance - advanceUsed));

  const orderType =
    creditAdded === 0
      ? 'SALE_PAID'
      : cashPaidNow > 0 || advanceUsed > 0
        ? 'SALE_PARTIAL'
        : 'SALE_CREDIT';

  const newBalance = round2(customer.signed_balance - advanceUsed - creditAdded);
  const dueDate = creditAdded > 0 ? payload.due_date ?? null : null;
  const isCleared = creditAdded === 0;

  const invoiceNumber = await store.getNextInvoiceNumber();
  const createdOrder = await store.createOrder(
    {
      invoice_number: invoiceNumber,
      customer_id: customer.id,
      type: orderType,
      subtotal_amount: subtotalAmount,
      discount_amount: discountAmount,
      advance_used: advanceUsed,
      amount_paid_now: cashPaidNow,
      credit_added: creditAdded,
      due_date: dueDate,
      is_cleared: isCleared,
      raw_voice_transcript: transcript,
    },
    matchedItems.map((i) => ({
      product_id: i.product.id,
      product_name_snapshot: i.product.name,
      quantity: i.quantity,
      line_total: i.lineTotal,
    }))
  );

  let nextPendingCount = customer.pending_dates_count;
  let nextDueDate = customer.next_due_date;
  if (creditAdded > 0) {
    nextPendingCount += 1;
    if (dueDate) {
      nextDueDate = !nextDueDate || dueDate < nextDueDate ? dueDate : nextDueDate;
    }
  } else if (newBalance >= 0) {
    nextPendingCount = 0;
    nextDueDate = null;
  }

  const updatedCustomer = await store.updateCustomer(customer.id, {
    signed_balance: newBalance,
    pending_dates_count: nextPendingCount,
    next_due_date: nextDueDate,
  });

  const label = formatCustomerLabel(updatedCustomer);
  const createdPrefix = customerWasCreated ? `Added new customer ${label}. ` : '';
  const advanceNote =
    advanceUsed > 0 ? ` ${formatINR(advanceUsed)} deducted from advance.` : '';
  const creditNote =
    creditAdded > 0
      ? ` ${formatINR(creditAdded)} added to udhaar${dueDate ? ` due ${dueDate}` : ''}.`
      : ' Fully settled.';
  const discountNote =
    discountAmount > 0
      ? ` After ${formatINR(discountAmount)} discount, final bill is ${formatINR(finalPayable)}.`
      : '';

  return {
    status: 'SUCCESS',
    transcript,
    order: { ...createdOrder, customer: updatedCustomer },
    customer: updatedCustomer,
    spoken_reply: `${createdPrefix}Created bill ${invoiceNumber} for ${label} totaling ${formatINR(finalPayable)}.${discountNote}${advanceNote}${creditNote}`,
  };
}

export async function executeUndoLast(store) {
  const orders = await store.getOrders();
  if (orders.length === 0) {
    return {
      success: false,
      spoken_reply: 'There are no recent transactions to undo.',
    };
  }

  const sorted = [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const latest = sorted[0];
  const [products, customers] = await Promise.all([
    store.getProducts(),
    store.getCustomers(),
  ]);

  const items = latest.items ?? [];
  if (latest.type === 'RESTOCK') {
    for (const item of items) {
      if (!item.product_id) continue;
      const prod = products.find((p) => p.id === item.product_id);
      if (prod) {
        await store.updateProduct(prod.id, {
          stock_quantity: round2(Math.max(0, prod.stock_quantity - item.quantity)),
        });
      }
    }
  } else if (
    latest.type === 'SALE_PAID' ||
    latest.type === 'SALE_CREDIT' ||
    latest.type === 'SALE_PARTIAL'
  ) {
    for (const item of items) {
      if (!item.product_id) continue;
      const prod = products.find((p) => p.id === item.product_id);
      if (prod) {
        await store.updateProduct(prod.id, {
          stock_quantity: round2(prod.stock_quantity + item.quantity),
        });
      }
    }
  }

  await store.deleteOrder(latest.id);

  if (latest.customer_id) {
    const cust = customers.find((c) => c.id === latest.customer_id);
    if (cust) {
      let restoredBalance = cust.signed_balance;
      if (
        latest.type === 'SALE_PAID' ||
        latest.type === 'SALE_CREDIT' ||
        latest.type === 'SALE_PARTIAL'
      ) {
        restoredBalance = round2(
          cust.signed_balance + latest.advance_used + latest.credit_added
        );
      } else if (
        latest.type === 'ADVANCE_DEPOSIT' ||
        latest.type === 'CREDIT_SETTLEMENT'
      ) {
        restoredBalance = round2(cust.signed_balance - latest.amount_paid_now);
        if (latest.type === 'CREDIT_SETTLEMENT' && restoredBalance < 0) {
          await store.updateOrdersForCustomer(cust.id, { is_cleared: false }, false);
        }
      }

      const updatedCust = await store.updateCustomer(cust.id, {
        signed_balance: restoredBalance,
      });
      await recomputeCustomerPendingState(store, updatedCust);
    }
  }

  return {
    success: true,
    reverted_invoice_number: latest.invoice_number,
    spoken_reply: `Undid transaction ${latest.invoice_number} and restored stock and customer balances.`,
  };
}
 