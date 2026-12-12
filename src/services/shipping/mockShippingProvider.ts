// SNS Wholesale Commerce OS — Mock Shipping Provider Implementation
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

export class MockShippingProvider implements ShippingProvider {
  readonly id = 'MOCK' as const;
  readonly name = 'Mock Shipping Engine (Demo / Sandbox)';

  async checkServiceability(
    pincode: string
  ): Promise<{ serviceable: boolean; cod_available: boolean; estimated_days?: number; message?: string }> {
    // Basic 6-digit Indian pincode format validation
    const clean = pincode.trim();
    if (!/^\d{6}$/.test(clean)) {
      return {
        serviceable: false,
        cod_available: false,
        message: `Pincode "${pincode}" is not a valid 6-digit postal code.`,
      };
    }

    // Certain remote mock pincodes can simulate non-serviceable
    if (clean.startsWith('999')) {
      return {
        serviceable: false,
        cod_available: false,
        message: 'Destination area is temporarily unserviceable due to regional logistics route restrictions.',
      };
    }

    return {
      serviceable: true,
      cod_available: true,
      estimated_days: clean.startsWith('50') ? 1 : clean.startsWith('5') ? 2 : 3,
      message: 'All major carriers serviceable with COD available.',
    };
  }

  async getRates(quoteRequest: ShippingRateRequest): Promise<ShippingRateQuote[]> {
    const weight = Math.max(0.5, quoteRequest.weight_kg);
    const isLocal =
      quoteRequest.origin_pincode.substring(0, 2) === quoteRequest.destination_pincode.substring(0, 2);

    const baseDistanceFactor = isLocal ? 1.0 : 1.35;

    return [
      {
        provider: 'MOCK',
        courier_name: 'Delhivery Surface',
        courier_id: 'delhivery-surface',
        estimated_days: isLocal ? 1 : 2,
        rate: Math.round((75 + weight * 14) * baseDistanceFactor),
        cod_available: true,
        min_weight_kg: 0.5,
      },
      {
        provider: 'MOCK',
        courier_name: 'Xpressbees Standard',
        courier_id: 'xpressbees-std',
        estimated_days: isLocal ? 2 : 3,
        rate: Math.round((65 + weight * 12) * baseDistanceFactor),
        cod_available: true,
        min_weight_kg: 0.5,
      },
      {
        provider: 'MOCK',
        courier_name: 'Blue Dart Air Express',
        courier_id: 'bluedart-air',
        estimated_days: 1,
        rate: Math.round((140 + weight * 22) * baseDistanceFactor),
        cod_available: true,
        min_weight_kg: 0.5,
      },
      {
        provider: 'MOCK',
        courier_name: 'Shiprocket B2C Surface',
        courier_id: 'shiprocket-surface',
        estimated_days: isLocal ? 2 : 3,
        rate: Math.round((70 + weight * 13) * baseDistanceFactor),
        cod_available: true,
        min_weight_kg: 0.5,
      },
      {
        provider: 'MOCK',
        courier_name: 'DTDC Heavy Cargo',
        courier_id: 'dtdc-cargo',
        estimated_days: isLocal ? 2 : 4,
        rate: Math.round((85 + weight * 9.5) * baseDistanceFactor),
        cod_available: quoteRequest.payment_type !== 'COD',
        min_weight_kg: 5.0,
      },
    ];
  }

  async createShipment(request: CreateShipmentRequest): Promise<ShipmentCreationResult> {
    const now = new Date();
    const timestamp = now.toISOString();

    // Generate realistic prefix by courier
    let prefix = 'DLV';
    if (request.courier_name.toLowerCase().includes('xpressbees')) prefix = 'XPB';
    else if (request.courier_name.toLowerCase().includes('blue dart')) prefix = 'BD';
    else if (request.courier_name.toLowerCase().includes('shiprocket')) prefix = 'SR';
    else if (request.courier_name.toLowerCase().includes('dtdc')) prefix = 'DTC';

    const randNum = Math.floor(100000000 + Math.random() * 900000000);
    const awb = `${prefix}${randNum}`;
    const providerOrderId = `SR-ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const providerShipmentId = `SR-SHP-${Math.floor(100000 + Math.random() * 900000)}`;

    const estDays = request.courier_name.includes('Air') ? 1 : 3;
    const estDate = new Date(now.getTime() + estDays * 24 * 60 * 60 * 1000);

    const initialEvents: ShipmentTrackingEvent[] = [
      {
        id: `ev-${Date.now()}-1`,
        shipment_id: '',
        awb,
        timestamp,
        status: 'CREATED',
        location: request.pickup_location_name || 'SNS Central Mill & Warehouse, Nizamabad',
        activity: 'Shipment manifestation created in shipping portal. Manifest Awaiting Carrier Pickup.',
        source: 'MOCK_ENGINE',
      },
      {
        id: `ev-${Date.now()}-2`,
        shipment_id: '',
        awb,
        timestamp: new Date(now.getTime() + 60000).toISOString(),
        status: 'AWB_ASSIGNED',
        location: request.pickup_location_name || 'SNS Central Mill & Warehouse, Nizamabad',
        activity: `Carrier ${request.courier_name} allocated Waybill / AWB ${awb}. Shipping label generated.`,
        source: 'MOCK_ENGINE',
      },
    ];

    const weight = Math.max(1, request.total_weight_kg);
    const estimatedCost = Math.round(75 + weight * 14);

    return {
      provider: 'MOCK',
      provider_order_id: providerOrderId,
      provider_shipment_id: providerShipmentId,
      awb,
      courier_name: request.courier_name,
      shipping_cost: estimatedCost,
      label_url: `https://labels.mock-shipping.sns.internal/${awb}.pdf`,
      manifest_url: `https://manifests.mock-shipping.sns.internal/MANIFEST-${awb}.pdf`,
      tracking_url: `https://track.mock-shipping.sns.internal/${awb}`,
      expected_delivery_date: estDate.toISOString().split('T')[0],
      initial_events: initialEvents,
    };
  }

  async generateLabel(
    shipmentId: string,
    awb: string
  ): Promise<{ label_url: string; barcode: string; pdf_data?: string }> {
    return {
      label_url: `https://labels.mock-shipping.sns.internal/${awb}.pdf`,
      barcode: `*${awb}*`,
      pdf_data: `MOCK_PDF_STREAM_FOR_${awb}`,
    };
  }

  async schedulePickup(request: SchedulePickupRequest): Promise<PickupScheduleResult> {
    const manifestNumber = `PU-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
      success: true,
      pickup_id: `PICK-${Math.floor(100000 + Math.random() * 900000)}`,
      scheduled_date: request.pickup_date || new Date().toISOString().split('T')[0],
      pickup_time_slot: '14:00 - 18:00 IST',
      manifest_number: manifestNumber,
      manifest_url: `https://manifests.mock-shipping.sns.internal/${manifestNumber}.pdf`,
    };
  }

  async trackShipment(awb: string): Promise<ShipmentTrackingResult> {
    const now = new Date();
    const t0 = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const t1 = new Date(now.getTime() - 18 * 60 * 60 * 1000).toISOString();
    const t2 = new Date(now.getTime() - 8 * 60 * 60 * 1000).toISOString();
    const t3 = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();

    const events: ShipmentTrackingEvent[] = [
      {
        id: `ev-${awb}-1`,
        shipment_id: '',
        awb,
        timestamp: t0,
        status: 'CREATED',
        location: 'SNS Central Warehouse, Nizamabad',
        activity: 'Order packed & shipment manifest registered.',
        source: 'MOCK_CARRIER_SCAN',
      },
      {
        id: `ev-${awb}-2`,
        shipment_id: '',
        awb,
        timestamp: t1,
        status: 'PICKED_UP',
        location: 'Nizamabad Logistics Hub',
        activity: 'Carrier vehicle completed outbound warehouse pickup.',
        source: 'MOCK_CARRIER_SCAN',
      },
      {
        id: `ev-${awb}-3`,
        shipment_id: '',
        awb,
        timestamp: t2,
        status: 'IN_TRANSIT',
        location: 'Hyderabad Regional Mother Hub (HYD-HUB-01)',
        activity: 'Bagged & sorted in transit to destination delivery center.',
        source: 'MOCK_CARRIER_SCAN',
      },
      {
        id: `ev-${awb}-4`,
        shipment_id: '',
        awb,
        timestamp: t3,
        status: 'OUT_FOR_DELIVERY',
        location: 'Secunderabad Delivery Center',
        activity: 'Out for delivery with courier associate.',
        source: 'MOCK_CARRIER_SCAN',
      },
    ];

    return {
      awb,
      status: 'OUT_FOR_DELIVERY',
      current_location: 'Secunderabad Delivery Center',
      estimated_delivery_date: now.toISOString().split('T')[0],
      events,
    };
  }

  async cancelShipment(
    shipmentId: string,
    awb: string
  ): Promise<{ success: boolean; message: string }> {
    return {
      success: true,
      message: `Carrier consignment ${awb} was successfully cancelled in the shipping gateway.`,
    };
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
    const awb = (body.awb || body.waybill || '') as string;
    if (!awb) return null;

    const rawStatus = String(body.current_status || body.status || 'IN_TRANSIT').toUpperCase();
    let status: ShipmentStatus = 'IN_TRANSIT';
    if (rawStatus.includes('DELIVERED')) status = 'DELIVERED';
    else if (rawStatus.includes('OUT FOR DELIVERY')) status = 'OUT_FOR_DELIVERY';
    else if (rawStatus.includes('PICKED UP')) status = 'PICKED_UP';
    else if (rawStatus.includes('NDR') || rawStatus.includes('UNDELIVERED')) status = 'NDR';
    else if (rawStatus.includes('RTO')) status = 'RTO';

    return {
      awb,
      new_status: status,
      location: String(body.location || body.hub || 'Regional Gateway Hub'),
      activity: String(body.activity || body.remarks || `Carrier tracking update: ${status}`),
      timestamp: String(body.timestamp || new Date().toISOString()),
    };
  }
}
