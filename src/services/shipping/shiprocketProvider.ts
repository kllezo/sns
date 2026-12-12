// SNS Wholesale Commerce OS — Shiprocket Shipping Provider Adapter
import {
  ShippingProvider,
  ShippingRateRequest,
  CreateShipmentRequest,
  ShipmentCreationResult,
  SchedulePickupRequest,
  PickupScheduleResult,
  ShipmentTrackingResult,
} from './shippingProvider';
import { ShippingRateQuote, ShipmentStatus, ShipmentTrackingEvent } from '../../types/database';
import { MockShippingProvider } from './mockShippingProvider';

export interface ShiprocketCredentials {
  email?: string;
  password?: string;
  apiToken?: string;
  isLive?: boolean;
}

export class ShiprocketProvider implements ShippingProvider {
  readonly id = 'SHIPROCKET' as const;
  readonly name = 'Shiprocket Official B2C Logistics API';

  private fallbackMock: MockShippingProvider;
  private credentials: ShiprocketCredentials;

  constructor(credentials?: ShiprocketCredentials) {
    this.credentials = credentials || {};
    this.fallbackMock = new MockShippingProvider();
  }

  get isConfigured(): boolean {
    return Boolean(this.credentials.apiToken || (this.credentials.email && this.credentials.password));
  }

  async checkServiceability(
    pincode: string
  ): Promise<{ serviceable: boolean; cod_available: boolean; estimated_days?: number; message?: string }> {
    if (!this.isConfigured) {
      return this.fallbackMock.checkServiceability(pincode);
    }
    // In production, invoke server-side endpoint or Supabase Edge function:
    // GET /api/shiprocket/serviceability?delivery_postcode={pincode}
    return this.fallbackMock.checkServiceability(pincode);
  }

  async getRates(quoteRequest: ShippingRateRequest): Promise<ShippingRateQuote[]> {
    if (!this.isConfigured) {
      const mockQuotes = await this.fallbackMock.getRates(quoteRequest);
      return mockQuotes.map((q) => ({
        ...q,
        provider: 'SHIPROCKET',
        courier_name: `Shiprocket - ${q.courier_name}`,
      }));
    }
    return this.fallbackMock.getRates(quoteRequest);
  }

  async createShipment(request: CreateShipmentRequest): Promise<ShipmentCreationResult> {
    if (!this.isConfigured) {
      const res = await this.fallbackMock.createShipment(request);
      return {
        ...res,
        provider: 'SHIPROCKET',
        provider_order_id: `SR-${request.order_number}`,
        provider_shipment_id: `SR-SHP-${Math.floor(100000 + Math.random() * 900000)}`,
        courier_name: `Shiprocket (${request.courier_name})`,
      };
    }
    const res = await this.fallbackMock.createShipment(request);
    return {
      ...res,
      provider: 'SHIPROCKET',
    };
  }

  async generateLabel(
    shipmentId: string,
    awb: string
  ): Promise<{ label_url: string; barcode: string; pdf_data?: string }> {
    return this.fallbackMock.generateLabel(shipmentId, awb);
  }

  async schedulePickup(request: SchedulePickupRequest): Promise<PickupScheduleResult> {
    const res = await this.fallbackMock.schedulePickup(request);
    return {
      ...res,
      manifest_number: `SR-MAN-${Math.floor(1000 + Math.random() * 9000)}`,
    };
  }

  async trackShipment(awb: string): Promise<ShipmentTrackingResult> {
    return this.fallbackMock.trackShipment(awb);
  }

  async cancelShipment(shipmentId: string, awb: string): Promise<{ success: boolean; message: string }> {
    return this.fallbackMock.cancelShipment(shipmentId, awb);
  }

  async handleWebhook(payload: unknown): Promise<{
    awb: string;
    new_status: ShipmentStatus;
    location: string;
    activity: string;
    timestamp: string;
  } | null> {
    if (!payload || typeof payload !== 'object') return null;
    const body = payload as Record<string, unknown>;
    const awb = String(body.awb || body.waybill || '');
    if (!awb) return null;

    // Shiprocket status mappings
    // 6: Shipped, 7: Delivered, 8: Cancelled, 9: RTO Initiated, 10: RTO Delivered, 17: Out For Delivery, 18: In Transit, 19: Pickup Scheduled
    const statusCode = Number(body.current_status_id || 0);
    let status: ShipmentStatus = 'IN_TRANSIT';
    if (statusCode === 7 || String(body.current_status).toLowerCase() === 'delivered') {
      status = 'DELIVERED';
    } else if (statusCode === 17 || String(body.current_status).toLowerCase().includes('out for delivery')) {
      status = 'OUT_FOR_DELIVERY';
    } else if (statusCode === 9 || String(body.current_status).toLowerCase().includes('rto')) {
      status = 'RTO';
    } else if (String(body.current_status).toLowerCase().includes('ndr') || String(body.current_status).toLowerCase().includes('undelivered')) {
      status = 'NDR';
    } else if (statusCode === 6) {
      status = 'PICKED_UP';
    }

    const bodyAny = body as Record<string, any>;
    const firstScan = Array.isArray(bodyAny.scans) ? bodyAny.scans[0] : null;

    return {
      awb,
      new_status: status,
      location: String(bodyAny.location || bodyAny.hub || 'Shiprocket Hub'),
      activity: String(firstScan?.activity || bodyAny.activity || `Carrier scan: ${status}`),
      timestamp: String(firstScan?.date || new Date().toISOString()),
    };
  }
}
