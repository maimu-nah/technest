const {
  aggregateItems,
  assertStockAvailable,
  applyStockForOrder,
  restoreStockForOrder,
} = require('../src/services/stock.service');

const orderItems = [
  { productId: 'p1', variantSku: 's1', name: 'Phone', quantity: 2 },
  { productId: 'p1', variantSku: 's1', name: 'Phone', quantity: 1 },
];

describe('aggregateItems', () => {
  it('merges duplicate product/variant rows', () => {
    expect(
      aggregateItems([
        ...orderItems,
        { productId: 'p1', variantSku: 's2', name: 'Phone', quantity: 1 },
      ])
    ).toEqual([
      { productId: 'p1', variantSku: 's1', name: 'Phone', quantity: 3 },
      { productId: 'p1', variantSku: 's2', name: 'Phone', quantity: 1 },
    ]);
  });

  it('ignores invalid and non-positive rows', () => {
    expect(
      aggregateItems([
        { productId: 'p1', variantSku: 's1', quantity: 0 },
        { productId: 'p1', quantity: 1 },
        { variantSku: 's1', quantity: 1 },
        { productId: 'p1', variantSku: 's1', quantity: '2' },
      ])
    ).toEqual([
      { productId: 'p1', variantSku: 's1', name: undefined, quantity: 2 },
    ]);
  });
});

describe('assertStockAvailable', () => {
  const makeDb = (variants) => ({
    product: {
      findMany: jest.fn().mockResolvedValue([{ id: 'p1', variants }]),
    },
  });

  it('validates the aggregated quantity', async () => {
    const db = makeDb([{ sku: 's1', stock: 5 }]);

    const result = await assertStockAvailable(db, orderItems);

    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
    expect(db.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['p1'] } } })
    );
  });

  it('rejects when aggregated quantity exceeds stock', async () => {
    const db = makeDb([{ sku: 's1', stock: 2 }]);

    await expect(assertStockAvailable(db, orderItems)).rejects.toMatchObject({
      statusCode: 409,
    });
  });
});

describe('applyStockForOrder', () => {
  const order = { id: 'o1', status: 'confirmed', stockApplied: false, items: orderItems };
  const makeDb = (count = 1) => ({
    productVariant: {
      updateMany: jest.fn().mockResolvedValue({ count }),
      findFirst: jest.fn().mockResolvedValue({ stock: 0 }),
    },
    product: { update: jest.fn().mockResolvedValue({}) },
    order: { update: jest.fn().mockResolvedValue({}) },
    orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
  });

  it('decrements once and marks the order', async () => {
    const db = makeDb();

    await expect(applyStockForOrder(db, order)).resolves.toBe(true);

    expect(db.productVariant.updateMany).toHaveBeenCalledTimes(1);
    expect(db.productVariant.updateMany).toHaveBeenCalledWith({
      where: { productId: 'p1', sku: 's1', stock: { gte: 3 } },
      data: { stock: { decrement: 3 } },
    });
    expect(db.product.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { soldCount: { increment: 3 } },
    });
    expect(db.order.update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { stockApplied: true },
    });
    expect(db.orderStatusHistory.create).toHaveBeenCalledTimes(1);

    await expect(
      applyStockForOrder(db, { ...order, stockApplied: true })
    ).resolves.toBe(false);
    expect(db.productVariant.updateMany).toHaveBeenCalledTimes(1);
  });

  it('throws when the guarded decrement cannot be made', async () => {
    const db = makeDb(0);

    await expect(applyStockForOrder(db, order)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(db.order.update).not.toHaveBeenCalled();
  });
});

describe('restoreStockForOrder', () => {
  const order = { id: 'o1', status: 'cancelled', stockApplied: true, items: orderItems };
  const makeDb = (soldCount = 5) => ({
    productVariant: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    product: {
      findUnique: jest.fn().mockResolvedValue({ soldCount }),
      update: jest.fn().mockResolvedValue({}),
    },
    order: { update: jest.fn().mockResolvedValue({}) },
    orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
  });

  it('restores once and clears the flag', async () => {
    const db = makeDb();

    await expect(restoreStockForOrder(db, order)).resolves.toBe(true);

    expect(db.productVariant.updateMany).toHaveBeenCalledTimes(1);
    expect(db.productVariant.updateMany).toHaveBeenCalledWith({
      where: { productId: 'p1', sku: 's1' },
      data: { stock: { increment: 3 } },
    });
    expect(db.product.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { soldCount: 2 },
    });
    expect(db.order.update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { stockApplied: false },
    });
    expect(db.orderStatusHistory.create).toHaveBeenCalledTimes(1);

    await expect(
      restoreStockForOrder(db, { ...order, stockApplied: false })
    ).resolves.toBe(false);
    expect(db.productVariant.updateMany).toHaveBeenCalledTimes(1);
  });
});
