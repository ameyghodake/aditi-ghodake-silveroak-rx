export type EquipmentStatus = "ACTIVE" | "OUT_OF_SERVICE" | "UNDER_MAINTENANCE" | "RETIRED";
export type WorkOrderStatus = "SCHEDULED" | "DUE_SOON" | "OVERDUE" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type EquipmentPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface EquipmentAsset {
  id: string;
  clinic_id: string;
  asset_code: string;
  name: string;
  category_id: string | null;
  location_id: string | null;
  manufacturer: string;
  model: string;
  serial_number: string;
  asset_tag?: string | null;
  description?: string;
  floor?: string;
  room?: string;
  workstation?: string;
  department?: string;
  supplier_name?: string;
  invoice_number?: string;
  installed_on?: string | null;
  installation_technician?: string;
  expected_replacement_date?: string | null;
  retired_on?: string | null;
  condition?: "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "UNKNOWN";
  purchase_date: string | null;
  purchase_cost: number | null;
  commissioned_on: string | null;
  status: EquipmentStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface EquipmentCategory { id: string; name: string; description: string }
export interface EquipmentLocation { id: string; name: string; description: string }

export interface EquipmentWorkOrder {
  id: string;
  equipment_id: string;
  work_order_code: string;
  title: string;
  work_type: string;
  status: WorkOrderStatus;
  priority: EquipmentPriority;
  scheduled_at: string;
  assigned_to: string | null;
  completed_at: string | null;
}

export interface EquipmentBreakdown {
  id: string;
  equipment_id: string;
  ticket_code: string;
  description: string;
  severity: EquipmentPriority;
  status: string;
  usability: "USABLE" | "LIMITED" | "OUT_OF_SERVICE" | "UNKNOWN";
  discovered_at: string;
}

export interface EquipmentDraft {
  asset_code: string;
  name: string;
  category_id: string;
  location_id: string;
  manufacturer: string;
  model: string;
  serial_number: string;
  asset_tag: string;
  description: string;
  floor: string;
  room: string;
  workstation: string;
  department: string;
  supplier_name: string;
  invoice_number: string;
  installed_on: string;
  installation_technician: string;
  expected_replacement_date: string;
  retired_on: string;
  condition: "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "UNKNOWN";
  purchase_date: string;
  purchase_cost: string;
  commissioned_on: string;
  status: EquipmentStatus;
  notes: string;
}
