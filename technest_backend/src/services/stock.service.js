const ApiError = require('../utils/ApiError');

const CONFIRMING_STATUSES = new Set([
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
]);

const RELEASING_STATUSES = new Set(['cancelled', 'refunded']);

const aggregateItems = (items = []) => {
  const grouped = new Map();

  for (const item of items) {
    if (!item?.productId || !item?.variantSku || !Number.isFinite(Number(item.quantity))) {
      continue;
    }

    const key = `${item.productId}::${item.variantSku}`;
    const current = grouped.get(key) ?? {
      productId: item.productId,
      variantSku: item.variantSku,
      quantity: 0,
      name: item.name,
    };
    current.quantity += Number(item.quantity);
    grouped.set(key, current);
  }

  return [...grouped.values()].filter((item) => item.quantity > 0);
};

const findVariant = (product, sku) =>
  product?.variants?.find((variant) => variant.sku === sku);

const stockError = (item, available) =>
  new ApiError(
    409,
    `Not enough stock for ${item.name || item.variantSku} (${item.variantSku}). Only ${available} available.`
  );

// Validates every variant against its current stock. `db` can be Prisma or a
// transaction client so callers can use the same check inside writes.
const assertStockAvailable = async (db, items) => {
  const requested = aggregateItems(items);
  if (!requested.length) return requested;

  const productIds = [...new Set(requested.map((item) => item.productId))];
  const products = await db.product.findMany({
    where: { id: { in: productIds } },
    include: { variants: true },
  });
  const byId = new Map(products.map((product) => [product.id, product]));

  for (const item of requested) {
    const product = byId.get(item.productId);
    if (!product) {
      throw new ApiError(400, `Product ${item.productId} no longer exists`);
    }

    const variant = findVariant(product, item.variantSku);
    if (!variant) {
      throw new ApiError(400, `Variant ${item.variantSku} is no longer available`);
    }
    if (variant.stock < item.quantity) {
      throw stockError(item, variant.stock);
    }
  }

  return requested;
};

// Decrements stock exactly once per order. The guarded updateMany prevents
// overselling even when two payments are confirmed at the same time.
const applyStockForOrder = async (db, order, status = order.status) => {
  if (order.stockApplied) return false;

  const items = aggregateItems(order.items);
  if (!items.length) return false;

  for (const item of items) {
    const changed = await db.productVariant.updateMany({
      where: {
        productId: item.productId,
        sku: item.variantSku,
        stock: { gte: item.quantity },
      },
      data: { stock: { decrement: item.quantity } },
    });

    if (!changed.count) {
      const variant = await db.productVariant.findFirst({
        where: { productId: item.productId, sku: item.variantSku },
        select: { stock: true },
      });
      throw stockError(item, variant?.stock ?? 0);
    }

    await db.product.update({
      where: { id: item.productId },
      data: { soldCount: { increment: item.quantity } },
    });
  }

  await db.order.update({
    where: { id: order.id },
    data: { stockApplied: true },
  });

  await db.orderStatusHistory.create({
    data: {
      orderId: order.id,
      status,
      note: 'Stock reduced for order',
    },
  });

  return true;
};

// Restores stock exactly once per order, including soldCount analytics.
const restoreStockForOrder = async (db, order, status = order.status) => {
  if (!order.stockApplied) return false;

  const items = aggregateItems(order.items);
  if (!items.length) return false;

  for (const item of items) {
    await db.productVariant.updateMany({
      where: { productId: item.productId, sku: item.variantSku },
      data: { stock: { increment: item.quantity } },
    });

    const product = await db.product.findUnique({
      where: { id: item.productId },
      select: { soldCount: true },
    });
    if (product) {
      await db.product.update({
        where: { id: item.productId },
        data: { soldCount: Math.max(0, product.soldCount - item.quantity) },
      });
    }
  }

  await db.order.update({
    where: { id: order.id },
    data: { stockApplied: false },
  });

  await db.orderStatusHistory.create({
    data: {
      orderId: order.id,
      status,
      note: 'Stock restored for order',
    },
  });

  return true;
};

module.exports = {
  CONFIRMING_STATUSES,
  RELEASING_STATUSES,
  aggregateItems,
  assertStockAvailable,
  applyStockForOrder,
  restoreStockForOrder,
};
