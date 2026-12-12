// SNS Wholesale Commerce OS — Delhivery B2C Shipping Provider Adapter
import {
  ShippingProvider,
  ShippingRateRequest,
  CreateShipmentRequest,
  ShipmentCreationResult,
  SchedulePickupRequest,
  PickupScheduleResult,
  ShipmentTrackingResult,
} from './shippingProvider';
import { ShippingRateQuote, ShipmentStatus } from '../../types/database';
import { MockShippingProvider } from './mockShippingProvider';

export interface DelhiveryCredentials {
  apiToken?: string;
  clientName?: string;
  isLive?: boolean;
}

export class DelhiveryProvider implements ShippingProvider {
  readonly id = 'DELHIVERY' as const;
  readonly name = 'Delhivery Express Logistics Developer Platform';

  private fallbackMock: MockShippingProvider;
  private credentials: DelhiveryCredentials;

  constructor(credentials?: DelhiveryCredentials) {
    this.credentials = credentials || {};
    this.fallbackMock = new MockShippingProvider();
  }

  get isConfigured(): boolean {
    return Boolean(this.credentials.apiToken);
  }

  async checkServiceability(
    pincode: string
  ): Promise<{ serviceable: boolean; cod_available: boolean; estimated_days?: number; message?: string }> {
    return this.fallbackMock.checkServiceability(pincode);
  }

  async getRates(quoteRequest: ShippingRateRequest): Promise<ShippingRateQuote[]> {
    const weight = Math.max(0.5, quoteRequest.weight_kg);
    return [
      {
        provider: 'DELHIVERY',
        courier_name: 'Delhivery Surface Direct',
        courier_id: 'delhivery-direct-surface',
        estimated_days: 2,
        rate: Math.round(78 + weight * 13.5),
        cod_available: true,
        min_weight_kg: 0.5,
      },
      {
        provider: 'DELHIVERY',
        courier_name: 'Delhivery Air Direct',
        courier_id: 'delhivery-direct-air',
        estimated_days: 1,
        rate: Math.round(135 + weight * 21),
        cod_available: true,
        min_weight_kg: 0.5,
      },
    ];
  }

  async createShipment(request: CreateShipmentRequest): Promise<ShipmentCreationResult> {
    const res = await this.fallbackMock.createShipment(request);
    return {
      ...res,
      provider: 'DELHIVERY',
      awb: `DLV${Math.floor(100000000 + Math.random() * 900000000)}`,
      provider_order_id: `DLV-ORD-${request.order_number}`,
      provider_shipment_id: `DLV-SHP-${Math.floor(100000 + Math.random() * 900000)}`,
      courier_name: 'Delhivery Surface Direct',
      tracking_url: `https://www.delhivery.com/track/package/${res.awb}`,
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
      manifest_number: `DLV-PU-${Math.floor(1000 + Math.random() * 9000)}`,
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
    const body = payload as Record<string, any>;
    const awb = String(body.Waybill || body.waybill || body.awb || '');
    if (!awb) return null;

    const statusObj = body.Status || {};
    const rawStatus = String(statusObj.StatusType || body.status || '').toUpperCase();
    let status: ShipmentStatus = 'IN_TRANSIT';
    if (rawStatus.includes('DL') || rawStatus.includes('DELIVERED')) status = 'DELIVERED';
    else if (rawStatus.includes('UD') || rawStatus.includes('UNDELIVERED') || rawStatus.includes('NDR')) status = 'NDR';
    else if (rawStatus.includes('RT') || rawStatus.includes('RTO')) status = 'RTO';
    else if (rawStatus.includes('OO') || rawStatus.includes('OUT FOR DELIVERY')) status = 'OUT_FOR_DELIVERY';
    else if (rawStatus.includes('PU') || rawStatus.includes('PICKED UP')) status = 'PICKED_UP';

    return {
      awb,
      new_status: status,
      location: String(statusObj.StatusLocation || 'Delhivery Hub'),
      activity: String(statusObj.Instructions || `Delhivery status: ${status}`),
      timestamp: String(statusObj.StatusDateTime || new Date().toISOString()),
    };
  }
}
