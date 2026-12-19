const router = require('express').Router();
const {
  getCart,
  addItem,
  syncCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  applyCoupon,
} = require('../controllers/cart.controller');
const { protect } = require('../middleware/auth.middleware');
const validate = require('../validation/validate');
const {
  addItemSchema,
  applyCouponSchema,
  syncCartSchema,
  updateCartItemSchema,
  variantSkuParamSchema,
} = require('../validation/schemas');

router.get('/', protect, getCart);
router.post('/add', protect, validate({ body: addItemSchema }), addItem);
router.post('/sync', protect, validate({ body: syncCartSchema }), syncCart);
router.put(
  '/items/:variantSku',
  protect,
  validate({ params: variantSkuParamSchema, body: updateCartItemSchema }),
  updateCartItem
);
router.delete(
  '/items/:variantSku',
  protect,
  validate({ params: variantSkuParamSchema }),
  removeCartItem
);
router.delete('/', protect, clearCart);
router.post('/coupon', protect, validate({ body: applyCouponSchema }), applyCoupon);

module.exports = router;
