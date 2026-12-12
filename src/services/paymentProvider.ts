// SNS Wholesale Commerce OS — Modular Payment Gateway Abstraction

export interface PaymentInitiationResult {
  orderId: string;
  gatewayOrderId?: string;
  amount: number;
  currency: string;
  gatewayKey?: string;
}

export interface PaymentVerificationResult {
  success: boolean;
  gatewayPaymentId: string;
  error?: string;
}

export interface PaymentGatewayProvider {
  name: string;
  initiatePayment(orderId: string, amount: number, customerInfo: { name: string; phone: string; email?: string }): Promise<PaymentInitiationResult>;
  verifyPayment(payload: { orderId: string; paymentId: string; signature?: string }): Promise<PaymentVerificationResult>;
}

export class RazorpayGatewayProvider implements PaymentGatewayProvider {
  name = 'Razorpay';
  private keyId: string;

  constructor(keyId?: string) {
    this.keyId = keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_snswholesale123';
  }

  async initiatePayment(orderId: string, amount: number): Promise<PaymentInitiationResult> {
    // Modular order creation
    return {
      orderId,
      gatewayOrderId: `rzp_ord_${Date.now()}`,
      amount: Math.round(amount * 100), // amount in paise
      currency: 'INR',
      gatewayKey: this.keyId,
    };
  }

  async verifyPayment(payload: { orderId: string; paymentId: string; signature?: string }): Promise<PaymentVerificationResult> {
    // In production with backend, verify HMAC signature with RAZORPAY_KEY_SECRET
    return {
      success: true,
      gatewayPaymentId: payload.paymentId || `pay_${Date.now()}`,
    };
  }
}

// Default configured provider instance
export const activePaymentGateway: PaymentGatewayProvider = new RazorpayGatewayProvider();
