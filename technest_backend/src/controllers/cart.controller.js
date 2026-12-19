const { prisma } = require('../config/db');
const { aggregateItems } = require('../services/stock.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { success } = require('../utils/ApiResponse');

const stockError = (name, sku, available) =>
  new ApiError(
    409,
    `Not enough stock for ${name} (${sku}). Only ${available} available.`
  );

const cartInclude = {
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          basePrice: true,
          variants: true,
          status: true,
        },
      },
    },
  },
};

const getOrCreateCart = async (userId, sessionId) => {
  if (!userId && !sessionId) {
    throw new ApiError(400, 'Cart session is required');
  }

  const where = userId ? { userId } : { sessionId };
  const existing = await prisma.cart.findFirst({ where });
  if (existing) return existing;

  return prisma.cart.create({ data: where });
};

const loadCart = (cartId) =>
  prisma.cart.findUnique({ where: { id: cartId }, include: cartInclude });

// Recalculate a coupon against the current cart. Invalid coupons are dropped
// so the stored discount can never be larger than the visible subtotal.
const resolveCoupon = async (cartId, code) => {
  if (!code) return { couponCode: null, discount: 0 };

  const coupon = await prisma.coupon.findFirst({
    where: { code: String(code).toUpperCase(), isActive: true },
  });
  if (!coupon) return { couponCode: null, discount: 0 };
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return { couponCode: null, discount: 0 };
  }
  if (coupon.maxUses && coupon.usesCount >= coupon.maxUses) {
    return { couponCode: null, discount: 0 };
  }

  const items = await prisma.cartItem.findMany({ where: { cartId } });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (subtotal < coupon.minOrder) return { couponCode: null, discount: 0 };

  const discount =
    coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  return { couponCode: coupon.code, discount: Math.min(discount, subtotal) };
};

exports.getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user?.id, req.headers['x-session-id']);
  const fullCart = await prisma.cart.findUnique({
    where: { id: cart.id },
    include: cartInclude,
  });

  success(res, 200, { cart: fullCart });
});

exports.addItem = asyncHandler(async (req, res) => {
  const { productId, variantSku, quantity } = req.validated.body;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: true },
  });
  if (!product) throw new ApiError(404, 'Product not found');

  const variant = product.variants.find((item) => item.sku === variantSku);
  if (!variant) throw new ApiError(400, 'Variant not found');

  const cart = await getOrCreateCart(req.user?.id, req.headers['x-session-id']);

  const existingItem = await prisma.cartItem.findUnique({
    where: { cartId_variantSku: { cartId: cart.id, variantSku } },
  });
  const requestedTotal = (existingItem?.quantity ?? 0) + quantity;
  if (variant.stock < requestedTotal) {
    throw stockError(product.name, variantSku, variant.stock);
  }

  await prisma.cartItem.upsert({
    where: { cartId_variantSku: { cartId: cart.id, variantSku } },
    create: {
      cartId: cart.id,
      productId,
      variantId: variant.id,
      variantSku,
      name: product.name,
      image: variant.images?.[0] ?? null,
      quantity,
      price: variant.price,
    },
    update: { quantity: { increment: quantity } },
  });

  const fullCart = await prisma.cart.findUnique({
    where: { id: cart.id },
    include: cartInclude,
  });

  success(res, 200, { cart: fullCart }, 'Added to cart');
});

// Replace the backend cart with the items the customer already has locally.
// Used once after login so coupon checks use the same subtotal the user sees.
// Duplicate variant rows are merged and stale quantities are clamped to stock.
exports.syncCart = asyncHandler(async (req, res) => {
  const { items, couponCode } = req.validated.body;
  const cart = await getOrCreateCart(req.user.id, req.headers['x-session-id']);

  const requested = aggregateItems(items);
  const productIds = [...new Set(requested.map((item) => item.productId))];
  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        include: { variants: true },
      })
    : [];
  const productMap = new Map(products.map((product) => [product.id, product]));

  const cartItems = [];
  for (const item of requested) {
    const product = productMap.get(item.productId);
    const variant = product?.variants.find((entry) => entry.sku === item.variantSku);
    if (!product || !variant) {
      throw new ApiError(400, `Invalid cart item: ${item.variantSku}`);
    }
    if (variant.stock <= 0) continue;

    cartItems.push({
      cartId: cart.id,
      productId: product.id,
      variantId: variant.id,
      variantSku: variant.sku,
      name: product.name,
      image: variant.images?.[0] ?? null,
      quantity: Math.min(item.quantity, variant.stock),
      price: variant.price,
    });
  }

  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
    ...(cartItems.length
      ? [prisma.cartItem.createMany({ data: cartItems })]
      : []),
  ]);

  const coupon = await resolveCoupon(cart.id, couponCode);
  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponCode: coupon.couponCode, discount: coupon.discount },
  });

  const fullCart = await loadCart(cart.id);
  success(res, 200, { cart: fullCart, ...coupon }, 'Cart synced');
});

exports.updateCartItem = asyncHandler(async (req, res) => {
  const { variantSku } = req.validated.params;
  const { quantity } = req.validated.body;
  const cart = await getOrCreateCart(req.user.id, req.headers['x-session-id']);

  const item = await prisma.cartItem.findUnique({
    where: { cartId_variantSku: { cartId: cart.id, variantSku } },
  });
  if (!item) throw new ApiError(404, 'Cart item not found');

  const product = await prisma.product.findUnique({
    where: { id: item.productId },
    include: { variants: true },
  });
  const variant = product?.variants.find((entry) => entry.sku === variantSku);
  if (!variant) throw new ApiError(400, `Invalid cart item: ${variantSku}`);
  if (quantity > variant.stock) {
    throw stockError(item.name, variantSku, variant.stock);
  }

  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  const fullCart = await loadCart(cart.id);
  const coupon = await resolveCoupon(cart.id, fullCart.couponCode);
  if (coupon.couponCode !== fullCart.couponCode || coupon.discount !== fullCart.discount) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: coupon.couponCode, discount: coupon.discount },
    });
  }

  success(res, 200, { cart: await loadCart(cart.id) }, 'Cart updated');
});

exports.removeCartItem = asyncHandler(async (req, res) => {
  const { variantSku } = req.validated.params;
  const cart = await getOrCreateCart(req.user.id, req.headers['x-session-id']);

  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id, variantSku },
  });
  const fullCart = await loadCart(cart.id);
  const coupon = await resolveCoupon(cart.id, fullCart.couponCode);
  if (coupon.couponCode !== fullCart.couponCode || coupon.discount !== fullCart.discount) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: coupon.couponCode, discount: coupon.discount },
    });
  }

  success(res, 200, { cart: await loadCart(cart.id) }, 'Item removed');
});

exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user.id, req.headers['x-session-id']);
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
    prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: null, discount: 0 },
    }),
  ]);

  success(res, 200, { cart: await loadCart(cart.id) }, 'Cart cleared');
});

exports.applyCoupon = asyncHandler(async (req, res) => {
  const { code } = req.validated.body;
  const coupon = await prisma.coupon.findFirst({
    where: { code: code.toUpperCase(), isActive: true },
  });
  if (!coupon) throw new ApiError(400, 'Invalid coupon code');
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    throw new ApiError(400, 'Coupon expired');
  }
  if (coupon.maxUses && coupon.usesCount >= coupon.maxUses) {
    throw new ApiError(400, 'Coupon usage limit reached');
  }

  const cart = await getOrCreateCart(req.user?.id, req.headers['x-session-id']);
  const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (subtotal < coupon.minOrder) {
    throw new ApiError(400, `Minimum order $${coupon.minOrder} required`);
  }

  const discount =
    coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  const cappedDiscount = Math.min(discount, subtotal);

  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponCode: coupon.code, discount: cappedDiscount },
  });

  success(
    res,
    200,
    { discount: cappedDiscount, couponCode: coupon.code },
    'Coupon applied'
  );
});
