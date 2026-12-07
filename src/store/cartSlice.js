import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { orderApi } from '../services/index.js';

// سلة المستخدم في كل طلب جماعي على حدة. لا نخلطها بين الطلبات.
export const fetchCart = createAsyncThunk('cart/fetch', async (orderId) => {
  const cart = await orderApi.cart(orderId);
  return { orderId, cart };
});

const cartSlice = createSlice({
  name: 'cart',
  // الخطأ محفوظ لكل طلب، حتى لا يختفي خطأ طلب بسبب نجاح طلب آخر.
  initialState: { byOrder: {}, errorByOrder: {} },
  reducers: {
    clearCart(state, action) {
      delete state.byOrder[action.payload];
      delete state.errorByOrder[action.payload];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state, action) => {
        delete state.errorByOrder[action.meta.arg];
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.byOrder[action.payload.orderId] = action.payload.cart;
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.errorByOrder[action.meta.arg] = action.error.message ?? 'تعذر تحميل السلة.';
      });
  },
});

export const { clearCart } = cartSlice.actions;
export const selectCartForOrder = (orderId) => (state) => state.cart.byOrder[orderId] ?? null;
export const selectCartErrorForOrder = (orderId) => (state) => state.cart.errorByOrder[orderId] ?? null;
export default cartSlice.reducer;
