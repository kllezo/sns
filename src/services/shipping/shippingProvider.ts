// SNS Wholesale Commerce OS — Shipping Provider Abstraction Interface
import {
  ShipmentPackage,
  ShippingRateQuote,
  ShipmentStatus,
  ShipmentTrackingEvent,
} from '../../types/database';

export interface ShippingRateRequest {
  origin_pincode: string;
  destination_pincode: string;
  weight_kg: number;
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  payment_type: 'PREPAID' | 'COD';
  cod_amount?: number;
  package_count: number;
}

export interface CreateShipmentRequest {
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  shipping_address: string;
  city: string;
  state: string;
  pincode: string;
  origin_pincode: string;
  pickup_location_name: string;
  courier_id: string;
  courier_name: string;
  packages: ShipmentPackage[];
  total_weight_kg: number;
  payment_type: 'PREPAID' | 'COD';
  cod_amount?: number;
  order_subtotal: number;
  order_total: number;
  item_descriptions?: string[];
}

export interface ShipmentCreationResult {
  provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  provider_order_id: string;
  provider_shipment_id: string;
  awb: string;
  courier_name: string;
  shipping_cost: number;
  label_url: string;
  manifest_url?: string;
  tracking_url: string;
  expected_delivery_date: string;
  initial_events: ShipmentTrackingEvent[];
}

export interface SchedulePickupRequest {
  shipment_id: string;
  awb: string;
  courier_name: string;
  pickup_location: string;
  pickup_date: string;
  package_count: number;
  total_weight_kg: number;
}

export interface PickupScheduleResult {
  success: boolean;
  pickup_id: string;
  scheduled_date: string;
  pickup_time_slot: string;
  manifest_number: string;
  manifest_url: string;
}

export interface ShipmentTrackingResult {
  awb: string;
  status: ShipmentStatus;
  current_location: string;
  estimated_delivery_date?: string;
  delivered_at?: string;
  events: ShipmentTrackingEvent[];
}

export interface ShippingProvider {
  readonly id: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  readonly name: string;

  checkServiceability(
    pincode: string
  ): Promise<{ serviceable: boolean; cod_available: boolean; estimated_days?: number; message?: string }>;

  getRates(quoteRequest: ShippingRateRequest): Promise<ShippingRateQuote[]>;

  createShipment(request: CreateShipmentRequest): Promise<ShipmentCreationResult>;

  generateLabel(
    shipmentId: string,
    awb: string
  ): Promise<{ label_url: string; barcode: string; pdf_data?: string }>;

  schedulePickup(request: SchedulePickupRequest): Promise<PickupScheduleResult>;

  trackShipment(awb: string): Promise<ShipmentTrackingResult>;

  cancelShipment(shipmentId: string, awb: string): Promise<{ success: boolean; message: string }>;

  handleWebhook(payload: unknown): Promise<{
    awb: string;
    new_status: ShipmentStatus;
    location: string;
    activity: string;
    timestamp: string;
  } | null>;
}
