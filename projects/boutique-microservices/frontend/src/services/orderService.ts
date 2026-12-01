import apiClient from './api';

export interface CheckoutAddress {
  fullName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface PlacedOrderItem {
  id: string;
  productId: string;
  productName: string;
  size?: string | null;
  quantity: number;
  price: number;
}

export interface PlacedOrder {
  id: string;
  items: PlacedOrderItem[];
  subtotalAmount?: number;
  shippingAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  currency?: string;
  status: string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  shippingAddress: CheckoutAddress;
  createdAt: string;
}

export const orderService = {
  /** Prices are worked out by the server from the catalog; only ids, sizes and quantities are sent. */
  createOrder: async (orderData: {
    items: { productId: string; quantity: number; size?: string }[];
    shippingAddress: CheckoutAddress;
    userId?: string;
  }): Promise<PlacedOrder> => {
    const response = await apiClient.post('/orders', orderData);
    return response.data.data;
  },

  getUserOrders: async (userId?: string): Promise<PlacedOrder[]> => {
    const response = await apiClient.get('/orders/my-orders', { params: userId ? { userId } : undefined });
    return response.data.data ?? response.data;
  },

  getOrderById: async (id: string): Promise<PlacedOrder> => {
    const response = await apiClient.get(`/orders/${id}`);
    return response.data.data;
  },

  updateOrderStatus: async (id: string, status: string) => {
    const response = await apiClient.patch(`/orders/${id}/status`, { status });
    return response.data.data;
  },
};
