// SNS Wholesale Commerce OS — Unified Shipping Service & Provider Registry
import {
  ShippingProvider,
  ShippingRateRequest,
  CreateShipmentRequest,
  ShipmentCreationResult,
  SchedulePickupRequest,
  PickupScheduleResult,
  ShipmentTrackingResult,
} from './shippingProvider';
import { MockShippingProvider } from './mockShippingProvider';
import { ShiprocketProvider } from './shiprocketProvider';
import { DelhiveryProvider } from './delhiveryProvider';
import { ShippingRateQuote, OrderItem, HydratedProductVariant } from '../../types/database';

class ShippingService {
  private providers: Map<string, ShippingProvider> = new Map();
  private primaryProviderId: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK' = 'MOCK';
  private fallbackProviderId: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK' = 'MOCK';

  constructor() {
    this.registerProvider(new MockShippingProvider());
    this.registerProvider(new ShiprocketProvider());
    this.registerProvider(new DelhiveryProvider());
  }

  registerProvider(provider: ShippingProvider) {
    this.providers.set(provider.id, provider);
  }

  setPrimaryProvider(id: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK') {
    this.primaryProviderId = id;
  }

  setFallbackProvider(id: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK') {
    this.fallbackProviderId = id;
  }

  getProvider(id?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'): ShippingProvider {
    if (id && this.providers.has(id)) {
      return this.providers.get(id)!;
    }
    return this.providers.get(this.primaryProviderId) || this.providers.get('MOCK')!;
  }

  async checkServiceability(
    pincode: string,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ) {
    const provider = this.getProvider(providerId);
    try {
      const result = await provider.checkServiceability(pincode);
      if (!result.serviceable && this.fallbackProviderId !== provider.id) {
        const fallback = this.getProvider(this.fallbackProviderId);
        const fallbackRes = await fallback.checkServiceability(pincode);
        if (fallbackRes.serviceable) {
          return {
            ...fallbackRes,
            fallbackUsed: true,
            message: `${provider.name} unserviceable. Serviceable via ${fallback.name}.`,
          };
        }
      }
      return result;
    } catch {
      const fallback = this.getProvider('MOCK');
      return fallback.checkServiceability(pincode);
    }
  }

  async getRates(quoteRequest: ShippingRateRequest): Promise<ShippingRateQuote[]> {
    // Collect quotes across all registered providers for comprehensive comparison
    const quotes: ShippingRateQuote[] = [];
    for (const provider of this.providers.values()) {
      try {
        const rates = await provider.getRates(quoteRequest);
        quotes.push(...rates);
      } catch (err) {
        console.warn(`Failed getting quotes from ${provider.name}:`, err);
      }
    }
    // Return sorted by price ascending
    return quotes.sort((a, b) => a.rate - b.rate);
  }

  async createShipment(
    request: CreateShipmentRequest,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ): Promise<ShipmentCreationResult> {
    const provider = this.getProvider(providerId);
    return provider.createShipment(request);
  }

  async generateLabel(
    shipmentId: string,
    awb: string,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ) {
    const provider = this.getProvider(providerId);
    return provider.generateLabel(shipmentId, awb);
  }

  async schedulePickup(
    request: SchedulePickupRequest,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ): Promise<PickupScheduleResult> {
    const provider = this.getProvider(providerId);
    return provider.schedulePickup(request);
  }

  async trackShipment(
    awb: string,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ): Promise<ShipmentTrackingResult> {
    const provider = this.getProvider(providerId);
    return provider.trackShipment(awb);
  }

  async cancelShipment(
    shipmentId: string,
    awb: string,
    providerId?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK'
  ) {
    const provider = this.getProvider(providerId);
    return provider.cancelShipment(shipmentId, awb);
  }

  // Calculate estimated total weight from order items pack size
  calculateEstimatedPackageWeight(
    items: Array<{ quantity: number; variant?: HydratedProductVariant }>
  ): number {
    let totalKg = 0;
    for (const item of items) {
      if (!item.variant) continue;
      const name = (item.variant.variant_name || '').toLowerCase();
      let unitWeightKg = 1.0;

      // Extract weight from variant name e.g. "25kg", "50kg", "5kg", "10kg", "15L", "1L"
      if (name.includes('50kg')) unitWeightKg = 50.0;
      else if (name.includes('25kg')) unitWeightKg = 25.0;
      else if (name.includes('10kg')) unitWeightKg = 10.0;
      else if (name.includes('5kg')) unitWeightKg = 5.0;
      else if (name.includes('15l')) unitWeightKg = 13.8; // oil density approx
      else if (name.includes('5l')) unitWeightKg = 4.6;
      else if (name.includes('1l') || name.includes('1kg')) unitWeightKg = 1.0;
      else if (name.includes('500g')) unitWeightKg = 0.5;

      totalKg += unitWeightKg * item.quantity;
    }
    return Math.max(0.5, Math.round(totalKg * 10) / 10);
  }
}

export const shippingService = new ShippingService();
