import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { EquipmentAsset } from "./types";
import EquipmentIcon from "./EquipmentIcon";
import type { EquipmentSupabaseClient } from "./EquipmentWorkspace";

type Row = Record<string, unknown>;
type Section = "overview" | "maintenance" | "breakdowns" | "assurance" | "costs";

const text = (row: Row, key: string) => typeof row[key] === "string" ? row[key] as string : "";
const number = (row: Row, key: string) => typeof row[key] === "number" ? row[key] as number : Number(row[key] ?? 0);
const list = (value: unknown): Row[] => Array.isArray(value) ? value as Row[] : [];
const labelCase = (value: string) => value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateLabel = (value: string) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: value.includes("T") ? "short" : undefined }).format(new Date(value)) : "Not scheduled";
const todayIso = () => new Date().toISOString().slice(0, 10);
const csvCell = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';

function downloadCsv(filename: string, rows: Row[]) {
  if (!rows.length) return;
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const csv = [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function dueWithin(date: string, days: number) {
  if (!date) return false;
  const due = new Date(date).getTime();
  const now = Date.now();
  return due >= now && due <= now + days * 86_400_000;
}

function StatusPill({ value }: { value: string }) {
  return <span className={"equipment-status status-" + value.toLowerCase()}>{labelCase(value)}</span>;
}

interface Props {
  client: EquipmentSupabaseClient;
  assets: EquipmentAsset[];
  onRefreshAssets: () => Promise<void>;
  onRegisterEquipment: () => void;
  onBrowseEquipment: (searchTerm: string) => void;
}

const initialPlan = { equipment_id: "", title: "", maintenance_type: "PREVENTIVE", recurrence_unit: "MONTH", recurrence_interval: "3", next_due_at: "", usage_metric: "", usage_threshold: "", timezone: "Asia/Kolkata", instructions: "", checklist_name: "", checklist_items: "", source_document_path: "", review_date: "" };
const initialUsage = { equipment_id: "", metric: "", reading: "", unit: "", notes: "" };
const initialOrder = { equipment_id: "", title: "", scheduled_at: "", priority: "MEDIUM", assigned_to: "", service_provider_id: "", estimated_minutes: "60", instructions: "", checklist_items: "" };
const initialIncident = { equipment_id: "", category: "MECHANICAL", description: "", severity: "MEDIUM", usability: "USABLE", immediate_action: "" };
const initialCalibration = { equipment_id: "", calibration_type: "", performed_at: "", due_at: "", provider: "", certificate_number: "", result: "PENDING", notes: "" };
const initialWarranty = { equipment_id: "", provider: "", warranty_type: "MANUFACTURER", starts_on: "", ends_on: "", covered_components: "", exclusions: "" };
const initialExpense = { equipment_id: "", expense_type: "PREVENTIVE_MAINTENANCE", amount: "", incurred_on: todayIso(), invoice_reference: "", notes: "", provider_id: "", work_order_id: "" };
const initialProvider = { name: "", contact_person: "", phone: "", email: "", address: "", supported_equipment: "", manufacturer_authorized: false, authorization_verified_on: "", response_commitment_hours: "24", notes: "" };
const initialContract = { provider_id: "", contract_reference: "", starts_on: "", ends_on: "", annual_cost: "", coverage: "", exclusions: "", status: "ACTIVE" };

function errorMessage(cause: unknown, fallback: string) {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  if (cause && typeof cause === "object" && "message" in cause) {
    const message = (cause as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export default function EquipmentOperations({ client, assets, onRefreshAssets, onRegisterEquipment, onBrowseEquipment }: Props) {
  const [section, setSection] = useState<Section>("overview");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("staff");
  const [members, setMembers] = useState<Row[]>([]);
  const [plans, setPlans] = useState<Row[]>([]);
  const [orders, setOrders] = useState<Row[]>([]);
  const [incidents, setIncidents] = useState<Row[]>([]);
  const [calibrations, setCalibrations] = useState<Row[]>([]);
  const [warranties, setWarranties] = useState<Row[]>([]);
  const [expenses, setExpenses] = useState<Row[]>([]);
  const [providers, setProviders] = useState<Row[]>([]);
  const [checklistItems, setChecklistItems] = useState<Row[]>([]);
  const [notifications, setNotifications] = useState<Row[]>([]);
  const [claims, setClaims] = useState<Row[]>([]);
  const [contracts, setContracts] = useState<Row[]>([]);
  const [activity, setActivity] = useState<Row[]>([]);
  const [activeOrder, setActiveOrder] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState(initialPlan);
  const [orderForm, setOrderForm] = useState(initialOrder);
  const [incidentForm, setIncidentForm] = useState(initialIncident);
  const [calibrationForm, setCalibrationForm] = useState(initialCalibration);
  const [warrantyForm, setWarrantyForm] = useState(initialWarranty);
  const [expenseForm, setExpenseForm] = useState(initialExpense);
  const [providerForm, setProviderForm] = useState(initialProvider);
  const [contractForm, setContractForm] = useState(initialContract);
  const [usageForm, setUsageForm] = useState(initialUsage);
  const [returnAsset, setReturnAsset] = useState("");
  const [returnNotes, setReturnNotes] = useState("");
  const [returnWorkOrder, setReturnWorkOrder] = useState("");

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const dayCount = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
    return Array.from({ length: cellCount }, (_, index) => {
      const day = index - firstWeekday + 1;
      if (day < 1 || day > dayCount) return null;
      const dateKey = [year, String(month + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
      const events = orders.filter((order) => text(order, "scheduled_at").slice(0, 10) === dateKey);
      return { dateKey, day, events };
    });
  }, [calendarMonth, orders]);

  function shiftCalendarMonth(delta: number) {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  function openMaintenanceForm() {
    setSection("maintenance");
    window.setTimeout(() => document.getElementById("equipment-create-work-order")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  function openBreakdownForm() {
    setSection("breakdowns");
    window.setTimeout(() => document.getElementById("equipment-breakdown-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  function workOrderStatus(row: Row) {
    const current = text(row, "status");
    if (!["SCHEDULED", "DUE_SOON", "OVERDUE"].includes(current)) return current;
    const dueAt = new Date(text(row, "scheduled_at")).getTime();
    if (dueAt < Date.now()) return "OVERDUE";
    if (dueAt <= Date.now() + 7 * 86_400_000) return "DUE_SOON";
    return "SCHEDULED";
  }

  const canManage = role === "owner" || role === "admin";
  const dueOrders = useMemo(() => orders.filter((row) => ["SCHEDULED", "DUE_SOON", "OVERDUE"].includes(text(row, "status"))), [orders]);
  const overdueOrders = dueOrders.filter((row) => workOrderStatus(row) === "OVERDUE");
  const failedCalibrations = calibrations.filter((row) => text(row, "result") === "FAIL" || text(row, "approval_status") === "REJECTED");
  const openIncidents = useMemo(() => incidents.filter((row) => !["RESOLVED", "CLOSED"].includes(text(row, "status"))), [incidents]);
  const outOfServiceAssets = assets.filter((asset) => asset.status === "OUT_OF_SERVICE");
  const monthlySpend = expenses.filter((row) => text(row, "incurred_on").slice(0, 7) === todayIso().slice(0, 7)).reduce((sum, row) => sum + number(row, "amount"), 0);
  const expiringWarranties = warranties.filter((row) => dueWithin(text(row, "ends_on"), 60));
  const expiringContracts = contracts.filter((row) => dueWithin(text(row, "ends_on"), 60));
  const dueCalibrations = calibrations.filter((row) => {
    const due = text(row, "due_at");
    return due && (new Date(due).getTime() < Date.now() || dueWithin(due, 30));
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sessionResult = await client.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      const currentUser = sessionResult.data.session?.user.id ?? "";
      if (!currentUser) throw new Error("Your session has expired. Please sign in again.");
      const ownMembershipResult = await client.from("clinic_members").select("clinic_id,user_id,role").eq("user_id", currentUser).limit(10);
      if (ownMembershipResult.error) throw ownMembershipResult.error;
      const ownMemberships = list(ownMembershipResult.data);
      const initialMembership = ownMemberships[0];
      const selectedClinic = assets[0]?.clinic_id ?? (initialMembership ? text(initialMembership, "clinic_id") : "");
      if (!selectedClinic) throw new Error("No clinic membership was found for this signed-in account.");
      const membership = ownMemberships.find((item) => text(item, "clinic_id") === selectedClinic);
      if (!membership) throw new Error("The selected clinic is not linked to your signed-in account.");
      const memberResult = await client.from("clinic_members").select("clinic_id,user_id,role").eq("clinic_id", selectedClinic).limit(500);
      if (memberResult.error) throw memberResult.error;
      const memberRows = list(memberResult.data);
      setUserId(currentUser);
      setClinicId(selectedClinic);
      setRole(membership ? text(membership, "role") : "staff");
      setMembers(memberRows);

      const [planResult, orderResult, incidentResult, calibrationResult, warrantyResult,
        expenseResult, providerResult, checklistResult, notificationResult, claimResult,
        contractResult, activityResult] = await Promise.all([
        client.from("equipment_maintenance_plans").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_work_orders").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_breakdown_incidents").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_calibration_records").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_warranties").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_expenses").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_service_providers").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_work_order_checklist_items").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_notifications").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_warranty_claims").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_service_contracts").select("*").eq("clinic_id", selectedClinic).limit(500),
        client.from("equipment_activity_log").select("*").eq("clinic_id", selectedClinic).order("occurred_at", { ascending: false }).limit(100),
      ]);
      const failed = [planResult, orderResult, incidentResult, calibrationResult, warrantyResult,
        expenseResult, providerResult, checklistResult, notificationResult, claimResult,
        contractResult, activityResult].find((result) => result.error);
      if (failed?.error) throw failed.error;
      setPlans(list(planResult.data));
      setOrders(list(orderResult.data));
      setIncidents(list(incidentResult.data));
      setCalibrations(list(calibrationResult.data));
      setWarranties(list(warrantyResult.data));
      setExpenses(list(expenseResult.data));
      setProviders(list(providerResult.data));
      setChecklistItems(list(checklistResult.data));
      setNotifications(list(notificationResult.data));
      setClaims(list(claimResult.data));
      setContracts(list(contractResult.data));
      setActivity(list(activityResult.data));
    } catch (cause) {
      const backendMessage = cause && typeof cause === "object" && "message" in cause && typeof cause.message === "string"
        ? cause.message
        : cause instanceof Error ? cause.message : "";
      setError(backendMessage || "Equipment operations could not be loaded. Please retry. If the problem continues, share the error details with the clinic administrator.");
    } finally {
      setLoading(false);
    }
  }, [assets, client]);

  useEffect(() => { void load(); }, [load]);

  function setOk(message: string) {
    setSuccess(message);
    setError("");
  }

  async function runSave(action: () => Promise<void>) {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await action();
      await load();
    } catch (cause) {
      setError(errorMessage(cause, "The operation could not be completed."));
    } finally {
      setSaving(false);
    }
  }

  async function createChecklistTemplate(name: string, items: string, sourcePath: string, reviewDate: string, categoryId: string | null) {
    if (!items.trim()) return null;
    const templateResult = await client.from("equipment_maintenance_checklist_templates").insert({
      clinic_id: clinicId, name, equipment_category_id: categoryId,
      instructions_source: "Clinic-configured checklist. Confirm each procedure and interval against the equipment manufacturer's current instructions.",
      source_document_path: sourcePath || null, review_date: reviewDate || null,
    }).select("*").single();
    if (templateResult.error) throw templateResult.error;
    const template = templateResult.data as Row;
    const itemRows = items.split("\n").map((line) => line.trim()).filter(Boolean).map((label, index) => ({
      clinic_id: clinicId, template_id: text(template, "id"), label, response_type: "PASS_FAIL", is_required: true, sort_order: index,
    }));
    if (itemRows.length) {
      const itemResult = await client.from("equipment_maintenance_checklist_template_items").insert(itemRows);
      if (itemResult.error) throw itemResult.error;
    }
    return text(template, "id");
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const usageBased = planForm.recurrence_unit === "USAGE";
    if (!clinicId || !planForm.equipment_id || (!usageBased && !planForm.next_due_at) ||
        (usageBased && (!planForm.usage_metric.trim() || Number(planForm.usage_threshold) <= 0))) {
      setError("Select equipment and complete the date-based or usage-based recurrence fields.");
      return;
    }
    await runSave(async () => {
      const asset = assets.find((item) => item.id === planForm.equipment_id);
      const templateId = await createChecklistTemplate(
        planForm.checklist_name || planForm.title + " checklist",
        planForm.checklist_items, planForm.source_document_path, planForm.review_date,
        asset?.category_id ?? null,
      );
      const result = await client.from("equipment_maintenance_plans").insert({
        clinic_id: clinicId, equipment_id: planForm.equipment_id,
        title: planForm.title.trim(), maintenance_type: planForm.maintenance_type,
        recurrence_unit: planForm.recurrence_unit, recurrence_interval: usageBased ? 1 : Number(planForm.recurrence_interval),
        next_due_at: usageBased ? null : new Date(planForm.next_due_at).toISOString(),
        usage_metric: usageBased ? planForm.usage_metric.trim() : "",
        usage_threshold: usageBased ? Number(planForm.usage_threshold) : null,
        timezone: "Asia/Kolkata", instructions: planForm.instructions.trim(),
        checklist_template_id: templateId,
      });
      if (result.error) throw result.error;
      setPlanForm(initialPlan);
      setOk("Preventive maintenance plan saved.");
    });
  }

  async function recordUsage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!usageForm.equipment_id || !usageForm.metric.trim() || !Number.isFinite(Number(usageForm.reading)) || Number(usageForm.reading) < 0) {
      setError("Select equipment, metric and enter a valid non-negative reading.");
      return;
    }
    await runSave(async () => {
      const result = await client.rpc("record_equipment_usage_reading", {
        p_equipment_id: usageForm.equipment_id, p_metric: usageForm.metric.trim(),
        p_reading: Number(usageForm.reading), p_unit: usageForm.unit.trim(), p_notes: usageForm.notes.trim(),
      });
      if (result.error) throw result.error;
      setUsageForm(initialUsage);
      setOk(String(result.data ?? 0) + " usage-triggered work order(s) generated.");
    });
  }

  async function generateWorkOrders() {
    if (!clinicId) { setError("Clinic membership could not be identified."); return; }
    await runSave(async () => {
      const result = await client.rpc("generate_equipment_due_work_orders", { p_clinic_id: clinicId, p_horizon_days: 14 });
      if (result.error) throw result.error;
      setOk(String(result.data ?? 0) + " due work order(s) generated. Re-running is safe and will not duplicate occurrences.");
    });
  }

  async function saveWorkOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clinicId || !orderForm.equipment_id || !orderForm.scheduled_at || !orderForm.title.trim()) {
      setError("Equipment, work-order title and scheduled date are required.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_work_orders").insert({
        clinic_id: clinicId, equipment_id: orderForm.equipment_id,
        work_order_code: "WO-" + crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase(),
        title: orderForm.title.trim(), work_type: "CORRECTIVE",
        status: "SCHEDULED",
        priority: orderForm.priority, scheduled_at: new Date(orderForm.scheduled_at).toISOString(),
        assigned_to: orderForm.assigned_to || null,
        service_provider_id: orderForm.service_provider_id || null,
        estimated_minutes: Number(orderForm.estimated_minutes) || null,
        instructions: orderForm.instructions.trim(),
      }).select("*").single();
      if (result.error) throw result.error;
      const order = result.data as Row;
      const checklistRows = orderForm.checklist_items.split("\n").map((line) => line.trim()).filter(Boolean).map((label) => ({
        clinic_id: clinicId, work_order_id: text(order, "id"), label,
        response_type: "PASS_FAIL", is_required: true, result: "PENDING", completed: false,
      }));
      if (checklistRows.length) {
        const checklistResult = await client.from("equipment_work_order_checklist_items").insert(checklistRows);
        if (checklistResult.error) throw checklistResult.error;
      }
      setOrderForm(initialOrder);
      setOk("Work order created.");
    });
  }

  async function setWorkOrderStatus(row: Row, status: string) {
    await runSave(async () => {
      const update: Record<string, unknown> = { status };
      if (status === "COMPLETED") {
        update.completed_at = new Date().toISOString();
        update.completed_by = userId;
      }
      const result = await client.from("equipment_work_orders").update(update).eq("id", text(row, "id"));
      if (result.error) throw result.error;
      setOk("Work order updated.");
    });
  }

  async function updateChecklistItem(item: Row, resultValue: string) {
    await runSave(async () => {
      const completed = resultValue === "PASS" || resultValue === "NOT_APPLICABLE";
      const result = await client.from("equipment_work_order_checklist_items").update({
        result: resultValue, completed, completed_by: completed ? userId : null,
        completed_at: completed ? new Date().toISOString() : null,
      }).eq("id", text(item, "id"));
      if (result.error) throw result.error;
      setOk("Checklist response saved.");
    });
  }

  async function reportBreakdown(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!incidentForm.equipment_id || !incidentForm.description.trim()) {
      setError("Select equipment and describe the issue.");
      return;
    }
    await runSave(async () => {
      const result = await client.rpc("report_equipment_breakdown", {
        p_equipment_id: incidentForm.equipment_id, p_category: incidentForm.category,
        p_description: incidentForm.description.trim(), p_severity: incidentForm.severity,
        p_usability: incidentForm.usability, p_immediate_action: incidentForm.immediate_action.trim(),
      });
      if (result.error) throw result.error;
      setIncidentForm(initialIncident);
      await onRefreshAssets();
      setOk("Breakdown report submitted. The equipment status was updated when reported out of service.");
    });
  }

  async function updateIncident(row: Row, status: string, assignedTo: string) {
    await runSave(async () => {
      const result = await client.from("equipment_breakdown_incidents").update({
        status, assigned_to: assignedTo || null,
      }).eq("id", text(row, "id"));
      if (result.error) throw result.error;
      setOk("Breakdown ticket updated.");
    });
  }

  async function approveReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!returnAsset || returnNotes.trim().length < 20) {
      setError("Select an asset and enter at least 20 characters describing the verification performed.");
      return;
    }
    await runSave(async () => {
      const result = await client.rpc("approve_equipment_return_to_service", {
        p_equipment_id: returnAsset, p_verification_notes: returnNotes.trim(),
        p_reference_work_order_id: returnWorkOrder || null,
      });
      if (result.error) throw result.error;
      setReturnAsset(""); setReturnNotes(""); setReturnWorkOrder("");
      await onRefreshAssets();
      setOk("Return-to-service approval recorded by an authorized clinic owner or administrator.");
    });
  }

  async function saveCalibration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!calibrationForm.equipment_id || !calibrationForm.calibration_type.trim()) {
      setError("Select equipment and enter the calibration or inspection type.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_calibration_records").insert({
        clinic_id: clinicId, equipment_id: calibrationForm.equipment_id,
        calibration_type: calibrationForm.calibration_type.trim(),
        performed_at: calibrationForm.performed_at || null, due_at: calibrationForm.due_at || null,
        provider: calibrationForm.provider.trim(), certificate_number: calibrationForm.certificate_number.trim(),
        result: calibrationForm.result, approval_status: calibrationForm.result === "NOT_APPLICABLE" ? "NOT_REQUIRED" : "PENDING",
        notes: calibrationForm.notes.trim(),
      });
      if (result.error) throw result.error;
      setCalibrationForm(initialCalibration);
      setOk("Calibration / inspection record saved.");
    });
  }

  async function saveWarranty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!warrantyForm.equipment_id || !warrantyForm.provider.trim() || !warrantyForm.ends_on) {
      setError("Select equipment, provider and warranty end date.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_warranties").insert({
        clinic_id: clinicId, equipment_id: warrantyForm.equipment_id,
        provider: warrantyForm.provider.trim(), warranty_type: warrantyForm.warranty_type,
        starts_on: warrantyForm.starts_on || null, ends_on: warrantyForm.ends_on,
        covered_components: warrantyForm.covered_components.trim(), exclusions: warrantyForm.exclusions.trim(),
      });
      if (result.error) throw result.error;
      setWarrantyForm(initialWarranty);
      setOk("Warranty record saved.");
    });
  }

  async function saveProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!providerForm.name.trim()) { setError("Provider name is required."); return; }
    await runSave(async () => {
      const result = await client.from("equipment_service_providers").insert({
        clinic_id: clinicId, name: providerForm.name.trim(), contact_person: providerForm.contact_person.trim(),
        phone: providerForm.phone.trim(), email: providerForm.email.trim(), address: providerForm.address.trim(),
        supported_equipment: providerForm.supported_equipment.split(",").map((value) => value.trim()).filter(Boolean),
        manufacturer_authorized: providerForm.manufacturer_authorized,
        authorization_verified_on: providerForm.authorization_verified_on || null,
        response_commitment_hours: Number(providerForm.response_commitment_hours) || null,
        notes: providerForm.notes.trim(),
      });
      if (result.error) throw result.error;
      setProviderForm(initialProvider);
      setOk("Service provider added.");
    });
  }

  async function saveServiceContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contractForm.provider_id || !contractForm.contract_reference.trim() || !contractForm.ends_on) {
      setError("Select a service provider and enter the contract reference and expiry date.");
      return;
    }
    if (contractForm.starts_on && contractForm.starts_on > contractForm.ends_on) {
      setError("Contract end date must be on or after its start date.");
      return;
    }
    const cost = contractForm.annual_cost ? Number(contractForm.annual_cost) : null;
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      setError("Annual contract cost must be a non-negative number.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_service_contracts").insert({
        clinic_id: clinicId, provider_id: contractForm.provider_id,
        contract_reference: contractForm.contract_reference.trim(),
        starts_on: contractForm.starts_on || null, ends_on: contractForm.ends_on,
        annual_cost: cost, coverage: contractForm.coverage.trim(),
        exclusions: contractForm.exclusions.trim(), status: contractForm.status,
      });
      if (result.error) throw result.error;
      setContractForm(initialContract);
      setOk("Service contract saved.");
    });
  }

  async function updateWarrantyClaim(row: Row, status: string) {
    await runSave(async () => {
      const result = await client.from("equipment_warranty_claims").update({ status }).eq("id", text(row, "id"));
      if (result.error) throw result.error;
      setOk("Warranty claim status updated.");
    });
  }

  async function updateCalibrationApproval(row: Row, approvalStatus: string) {
    if (!canManage) return;
    if (approvalStatus === "APPROVED" && text(row, "result") !== "PASS") {
      setError("Only a passing calibration / inspection result can be approved.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_calibration_records").update({
        approval_status: approvalStatus, reviewer_id: userId,
      }).eq("id", text(row, "id"));
      if (result.error) throw result.error;
      setOk("Calibration review status updated.");
    });
  }

  async function refreshOperationalNotifications() {
    if (!clinicId || !canManage) {
      setError("Owner or administrator access is required to refresh alerts.");
      return;
    }
    await runSave(async () => {
      const result = await client.rpc("refresh_equipment_notifications", { p_clinic_id: clinicId });
      if (result.error) throw result.error;
      setOk(String(result.data ?? 0) + " new notification(s) created. Repeated alerts are deduplicated.");
    });
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(expenseForm.amount);
    if (!expenseForm.equipment_id || !Number.isFinite(amount) || amount < 0) {
      setError("Select equipment and enter a valid non-negative amount.");
      return;
    }
    await runSave(async () => {
      const result = await client.from("equipment_expenses").insert({
        clinic_id: clinicId, equipment_id: expenseForm.equipment_id,
        expense_type: expenseForm.expense_type, amount, currency: "INR",
        incurred_on: expenseForm.incurred_on, invoice_reference: expenseForm.invoice_reference.trim(),
        notes: expenseForm.notes.trim(), provider_id: expenseForm.provider_id || null,
        work_order_id: expenseForm.work_order_id || null,
      });
      if (result.error) throw result.error;
      setExpenseForm(initialExpense);
      setOk("Equipment expense recorded.");
    });
  }

  async function saveWarrantyClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const warrantyId = String(form.get("warranty_id") ?? "");
    const claimReference = String(form.get("claim_reference") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const claimedAmount = String(form.get("claimed_amount") ?? "");
    const amount = claimedAmount === "" ? null : Number(claimedAmount);
    if (!warrantyId || !claimReference || !description) {
      setError("Select a warranty and provide claim reference and description.");
      return;
    }
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      setError("Claim amount must be a non-negative number.");
      return;
    }
    await runSave(async () => {
      const warranty = warranties.find((item) => text(item, "id") === warrantyId);
      if (!warranty) throw new Error("The selected warranty could not be found.");
      const result = await client.from("equipment_warranty_claims").insert({
        clinic_id: clinicId, warranty_id: warrantyId, claim_reference: claimReference,
        description, claimed_amount: amount,
      });
      if (result.error) throw result.error;
      setOk("Warranty claim saved.");
    });
  }

  async function markNotificationRead(row: Row) {
    await runSave(async () => {
      const result = await client.from("equipment_notifications").update({ read_at: new Date().toISOString() }).eq("id", text(row, "id"));
      if (result.error) throw result.error;
      setOk("Notification marked as read.");
    });
  }

  const assetName = (id: string) => assets.find((asset) => asset.id === id)?.name ?? "Unknown equipment";
  const workOrderChecklist = (id: string) => checklistItems.filter((item) => text(item, "work_order_id") === id);
  const assignedMembers = members.filter((item) => ["owner", "admin", "technician", "staff"].includes(text(item, "role")));

  function exportAll() {
    downloadCsv("silver-oak-equipment-assets.csv", assets as unknown as Row[]);
    if (orders.length) downloadCsv("silver-oak-work-orders.csv", orders);
  }

  return <section className="equipment-operations">
    <div className="equipment-ops-heading">
      <div><span className="equipment-kicker">CLINIC OPERATIONS</span><h2>Equipment command center</h2><p>See what needs attention and manage the next action.</p></div>
      <div className="equipment-ops-heading-actions">
        <button type="button" className="equipment-quiet" onClick={exportAll}>Export data</button>
        <button type="button" className="equipment-quiet" onClick={openBreakdownForm}>Report breakdown</button>
        {canManage && <button type="button" className="equipment-quiet" onClick={openMaintenanceForm}>New work order</button>}
        {canManage && <button type="button" className="equipment-primary" onClick={onRegisterEquipment}>Register equipment</button>}
      </div>
    </div>
    <nav className="equipment-ops-nav" aria-label="Equipment operations sections">
      {([
        ["overview", "Summary", "chart-column"], ["maintenance", "Maintenance", "calendar-check"], ["breakdowns", "Breakdowns", "wrench"],
        ["assurance", "Warranty & calibration", "shield-check"], ["costs", "Costs & reports", "gauge"],
      ] as [Section, string, import("./EquipmentIcon").EquipmentIconName][]).map(([value, title, icon]) =>
        <button type="button" key={value} className={section === value ? "is-active" : ""} aria-current={section === value ? "page" : undefined} onClick={() => setSection(value)}><EquipmentIcon name={icon} />{title}</button>
      )}
    </nav>
    {error && <div className="equipment-error equipment-error-with-action" role="alert"><span>{error}</span><button type="button" className="equipment-quiet" disabled={loading} onClick={() => void load()}>Try again</button></div>}
    {success && <p className="equipment-success" role="status">{success}</p>}
    {loading && <div className="equipment-operations-skeleton" role="status" aria-label="Loading equipment operations"><span /><span /><span /><div /><div /></div>}
    {!loading && <>
      {section === "overview" && <div className="equipment-ops-section">
        <div className="equipment-ops-kpis">
          <article className="equipment-ops-kpi-static"><span>Total equipment</span><strong>{assets.length}</strong><small>Registered in this clinic</small></article>
          <article className="equipment-ops-kpi-static"><span>In service</span><strong>{assets.filter((asset) => asset.status === "ACTIVE").length}</strong><small>Available for use</small></article>
          <article className="equipment-ops-kpi-static"><span>Out of service</span><strong>{outOfServiceAssets.length}</strong><small>Not available for use</small></article>
          <button onClick={() => setSection("maintenance")}><span>Upcoming service</span><strong>{dueOrders.filter((item) => dueWithin(text(item, "scheduled_at"), 30)).length}</strong><small>Next 30 days</small></button>
          <button onClick={() => setSection("maintenance")}><span>Overdue work orders</span><strong>{dueOrders.filter((item) => new Date(text(item, "scheduled_at")).getTime() < Date.now()).length}</strong><small>Requires scheduling attention</small></button>
          <button onClick={() => setSection("breakdowns")}><span>Open breakdowns</span><strong>{openIncidents.length}</strong><small>Unresolved service tickets</small></button>
          <button onClick={() => setSection("assurance")}><span>Warranty expiring</span><strong>{expiringWarranties.length}</strong><small>Within 60 days</small></button>
          <button onClick={() => setSection("assurance")}><span>Service contracts expiring</span><strong>{expiringContracts.length}</strong><small>Within 60 days</small></button>
          <button onClick={() => setSection("assurance")}><span>Calibration due</span><strong>{dueCalibrations.length}</strong><small>Overdue or due within 30 days</small></button>
          <button onClick={() => setSection("costs")}><span>Monthly expenses</span><strong>{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(monthlySpend)}</strong><small>Recorded this month</small></button>
        </div>
        <section className="equipment-visual-feature" aria-label="Clinical equipment care and readiness">
          <div className="equipment-visual-copy">
            <span>CLINICAL EQUIPMENT · CARE &amp; READINESS</span>
            <p>Everything that keeps your clinic running, in one place.</p>
          </div>
          <div className="equipment-visual-shortcuts" role="group" aria-label="Quick equipment shortcuts">
            <button type="button" className="equipment-visual-shortcut" onClick={() => onBrowseEquipment("chair")} aria-label="Browse dental chair equipment">
              <EquipmentIcon name="armchair" size={23} />
              <span>Dental chairs</span>
            </button>
            <button type="button" className="equipment-visual-shortcut" onClick={() => onBrowseEquipment("x-ray")} aria-label="Browse imaging equipment">
              <EquipmentIcon name="scan" size={23} />
              <span>Imaging</span>
            </button>
            <button type="button" className="equipment-visual-shortcut" onClick={() => onBrowseEquipment("compressor")} aria-label="Browse air system equipment">
              <EquipmentIcon name="wind" size={23} />
              <span>Air systems</span>
            </button>
            <button type="button" className="equipment-visual-shortcut" onClick={() => setSection("maintenance")} aria-label="Open equipment maintenance">
              <EquipmentIcon name="wrench" size={23} />
              <span>Maintenance</span>
            </button>
          </div>
        </section>
        <div className="equipment-ops-grid">
          <article className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3><EquipmentIcon name="gauge" />Equipment availability</h3><p>Current state of registered assets</p></div></div><div className="equipment-availability">{(["ACTIVE","UNDER_MAINTENANCE","OUT_OF_SERVICE","RETIRED"] as const).map((status) => <div key={status}><span>{labelCase(status)}</span><strong>{assets.filter((asset) => asset.status === status).length}</strong></div>)}</div></article>
          <article className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3><EquipmentIcon name="activity" />Action queue</h3><p>Operational items needing attention</p></div></div><div className="equipment-action-list">
            {outOfServiceAssets.length > 0 && <button onClick={() => { setSection("breakdowns"); setReturnAsset(outOfServiceAssets[0].id); }}><b>{outOfServiceAssets.length} asset(s) out of service</b><small>Review incidents and owner approval</small></button>}
            {openIncidents.filter((row) => text(row,"severity") === "CRITICAL" || text(row,"severity") === "HIGH").length > 0 && <button onClick={() => setSection("breakdowns")}><b>High-severity breakdowns</b><small>Review and assign critical or high-priority issues</small></button>}
            {overdueOrders.length > 0 && <button onClick={() => setSection("maintenance")}><b>{overdueOrders.length} overdue work order(s)</b><small>Reschedule or complete overdue maintenance</small></button>}
            {failedCalibrations.length > 0 && <button onClick={() => setSection("assurance")}><b>{failedCalibrations.length} failed or rejected check(s)</b><small>Review inspection results and evidence</small></button>}
            {expiringContracts.length > 0 && <button onClick={() => setSection("assurance")}><b>{expiringContracts.length} service contract(s) expiring</b><small>Review coverage and renewal dates</small></button>}
            {expiringWarranties.length > 0 && <button onClick={() => setSection("assurance")}><b>{expiringWarranties.length} warranty(ies) expiring</b><small>Review coverage before expiry</small></button>}
            {dueCalibrations.length > 0 && <button onClick={() => setSection("assurance")}><b>{dueCalibrations.length} calibration(s) due</b><small>Check records and certificate evidence</small></button>}
            {overdueOrders.length === 0 && outOfServiceAssets.length === 0 && openIncidents.length === 0 && failedCalibrations.length === 0 && expiringContracts.length === 0 && expiringWarranties.length === 0 && dueCalibrations.length === 0 && <p className="equipment-muted">No recorded operational alerts at this time.</p>}
          </div></article>
          <article className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3><EquipmentIcon name="calendar-check" />Upcoming work</h3><p>Next scheduled work orders</p></div><button className="equipment-link-button" onClick={() => setSection("maintenance")}>View all</button></div>
            {dueOrders.slice().sort((a,b)=>text(a,"scheduled_at").localeCompare(text(b,"scheduled_at"))).slice(0,5).map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{text(row,"title")}</b><small>{assetName(text(row,"equipment_id"))} · {dateLabel(text(row,"scheduled_at"))}</small></div><StatusPill value={workOrderStatus(row)} /></div>)}
            {dueOrders.length === 0 && <p className="equipment-muted">No upcoming work orders recorded.</p>}
          </article>
          <article className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3><EquipmentIcon name="history" />Equipment activity</h3><p>Latest recorded lifecycle events</p></div></div>
            {activity.slice(0,6).map((row) => <div className="equipment-mini-row" key={String(row.id)}><div><b>{labelCase(text(row,"action"))}</b><small>{assetName(text(row,"equipment_id"))} · {dateLabel(String(row.occurred_at ?? ""))}</small></div><StatusPill value={text(row,"action")} /></div>)}
            {activity.length === 0 && <p className="equipment-muted">No equipment activity has been recorded.</p>}
          </article>
          <article className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3><EquipmentIcon name="shield-check" />In-app notifications</h3><p>Refresh alerts to detect due services, warranty and calibration events.</p></div>{canManage && <button type="button" className="equipment-link-button" disabled={saving} onClick={() => void refreshOperationalNotifications()}>Refresh alerts</button>}</div>
            {notifications.slice().sort((a,b)=>text(b,"created_at").localeCompare(text(a,"created_at"))).slice(0,6).map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{text(row,"title")}</b><small>{text(row,"message")} · {dateLabel(text(row,"created_at"))}</small></div>{!text(row,"read_at") && <button className="equipment-link-button" onClick={() => void markNotificationRead(row)}>Mark read</button>}</div>)}
            {notifications.length === 0 && <p className="equipment-muted">No alerts have been generated for your account.</p>}
          </article>
        </div>
      </div>}

      {section === "maintenance" && <div className="equipment-ops-section">
        <div className="equipment-section-toolbar"><div><h3>Preventive maintenance</h3><p>Use manufacturer guidance to configure intervals; no universal intervals are assumed.</p></div>{canManage && <button type="button" className="equipment-primary" disabled={saving || !clinicId} onClick={() => void generateWorkOrders()}>Generate due work orders</button>}</div>
        <div className="equipment-ops-card">
          <div className="equipment-ops-card-title">
            <div><h3>Maintenance calendar</h3><p>Scheduled work from saved work orders.</p></div>
            <div className="equipment-calendar-controls">
              <button type="button" className="equipment-quiet" aria-label="Previous month" onClick={() => shiftCalendarMonth(-1)}>‹</button>
              <b>{new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(calendarMonth)}</b>
              <button type="button" className="equipment-quiet" aria-label="Next month" onClick={() => shiftCalendarMonth(1)}>›</button>
            </div>
          </div>
          <div className="equipment-calendar-grid">
            {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((weekday) => <span className="equipment-calendar-weekday" key={weekday}>{weekday}</span>)}
            {calendarCells.map((cell, index) => cell ? <div className={"equipment-calendar-day" + (cell.dateKey === todayIso() ? " is-today" : "")} key={cell.dateKey}>
              <b>{cell.day}</b>
              {cell.events.slice(0,2).map((event) => <button type="button" key={text(event,"id")} title={text(event,"title")} onClick={() => setActiveOrder(text(event,"id"))}>{text(event,"title")}</button>)}
              {cell.events.length > 2 && <small>+{cell.events.length - 2} more</small>}
            </div> : <div className="equipment-calendar-day is-outside" key={"empty-"+index} />)}
          </div>
        </div>
        {canManage && <div className="equipment-ops-grid equipment-forms-grid">
          <form className="equipment-ops-card equipment-ops-form" onSubmit={savePlan}>
            <h3>Create maintenance plan</h3>
            <label>Equipment<select required value={planForm.equipment_id} onChange={(e) => setPlanForm({...planForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Task / service title<input required maxLength={160} value={planForm.title} onChange={(e) => setPlanForm({...planForm,title:e.target.value})} placeholder="e.g. Manufacturer-recommended service" /></label>
            <div className="equipment-form-grid"><label>Maintenance type<select value={planForm.maintenance_type} onChange={(e) => setPlanForm({...planForm,maintenance_type:e.target.value})}><option value="PREVENTIVE">Preventive</option><option value="INSPECTION">Inspection</option><option value="CALIBRATION">Calibration</option><option value="CONDITION_BASED">Condition-based</option></select></label><label>First due date<input required type="datetime-local" value={planForm.next_due_at} onChange={(e) => setPlanForm({...planForm,next_due_at:e.target.value})} /></label></div>
            <div className="equipment-form-grid"><label>Repeat every<select value={planForm.recurrence_unit} onChange={(e) => setPlanForm({...planForm,recurrence_unit:e.target.value})}><option value="DAY">Days</option><option value="WEEK">Weeks</option><option value="MONTH">Months</option><option value="YEAR">Years</option><option value="USAGE">Usage threshold</option></select></label>{planForm.recurrence_unit !== "USAGE" && <label>Interval<input required type="number" min="1" max="3650" value={planForm.recurrence_interval} onChange={(e) => setPlanForm({...planForm,recurrence_interval:e.target.value})} /></label>}</div>
            {planForm.recurrence_unit === "USAGE" && <><div className="equipment-form-grid"><label>Usage metric<input required value={planForm.usage_metric} onChange={(e) => setPlanForm({...planForm,usage_metric:e.target.value})} placeholder="e.g. Autoclave cycles" /></label><label>Threshold (units)<input required type="number" min="0.01" step="0.01" value={planForm.usage_threshold} onChange={(e) => setPlanForm({...planForm,usage_threshold:e.target.value})} placeholder="e.g. 500" /></label></div><p className="equipment-form-note">A work order is generated when a recorded reading crosses the configured threshold from the last generated reading. Enter thresholds from manufacturer guidance or clinic-approved procedures.</p></>}
            <label>Instructions / manufacturer reference<input maxLength={1000} value={planForm.instructions} onChange={(e) => setPlanForm({...planForm,instructions:e.target.value})} placeholder="Record source document and manufacturer guidance" /></label>
            <label>Checklist name<input value={planForm.checklist_name} onChange={(e) => setPlanForm({...planForm,checklist_name:e.target.value})} placeholder="Optional checklist title" /></label>
            <label>Checklist items<textarea rows={3} value={planForm.checklist_items} onChange={(e) => setPlanForm({...planForm,checklist_items:e.target.value})} placeholder={"One clinic-approved step per line"} /></label>
            <label>Source document path (optional)<input value={planForm.source_document_path} onChange={(e) => setPlanForm({...planForm,source_document_path:e.target.value})} /></label>
            <label>Checklist review date<input type="date" value={planForm.review_date} onChange={(e) => setPlanForm({...planForm,review_date:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !clinicId}>Save maintenance plan</button>
          </form>
          <form id="equipment-create-work-order" className="equipment-ops-card equipment-ops-form" onSubmit={saveWorkOrder}>
            <h3>Create one-time work order</h3>
            <label>Equipment<select required value={orderForm.equipment_id} onChange={(e) => setOrderForm({...orderForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Work description<input required maxLength={160} value={orderForm.title} onChange={(e) => setOrderForm({...orderForm,title:e.target.value})} /></label>
            <div className="equipment-form-grid"><label>Scheduled at<input required type="datetime-local" value={orderForm.scheduled_at} onChange={(e) => setOrderForm({...orderForm,scheduled_at:e.target.value})} /></label><label>Priority<select value={orderForm.priority} onChange={(e) => setOrderForm({...orderForm,priority:e.target.value})}><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label></div>
            <label>Assign technician / staff<select value={orderForm.assigned_to} onChange={(e) => setOrderForm({...orderForm,assigned_to:e.target.value})}><option value="">Not assigned</option>{assignedMembers.map((member) => <option key={text(member,"user_id")} value={text(member,"user_id")}>{labelCase(text(member,"role"))} · {text(member,"user_id").slice(0,8)}</option>)}</select></label>
            <label>Service provider<select value={orderForm.service_provider_id} onChange={(e) => setOrderForm({...orderForm,service_provider_id:e.target.value})}><option value="">Not selected</option>{providers.map((provider) => <option key={text(provider,"id")} value={text(provider,"id")}>{text(provider,"name")}</option>)}</select></label>
            <label>Estimated duration (minutes)<input type="number" min="1" max="10080" value={orderForm.estimated_minutes} onChange={(e) => setOrderForm({...orderForm,estimated_minutes:e.target.value})} /></label>
            <label>Work instructions<textarea rows={2} value={orderForm.instructions} onChange={(e) => setOrderForm({...orderForm,instructions:e.target.value})} /></label>
            <label>Required checklist items<textarea rows={3} value={orderForm.checklist_items} onChange={(e) => setOrderForm({...orderForm,checklist_items:e.target.value})} placeholder={"One mandatory item per line"} /></label>
            <button className="equipment-primary" disabled={saving || !clinicId || !canManage}>Create work order</button>
          </form>
        </div>}
        <div className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3>Work order board</h3><p>{orders.length} recorded work order(s)</p></div></div>
          {orders.slice().sort((a,b)=>text(a,"scheduled_at").localeCompare(text(b,"scheduled_at"))).map((row) => {
            const id = text(row,"id");
            const items = workOrderChecklist(id);
            const completed = items.filter((item) => item.completed === true || item.completed === "true").length;
            const assignedTo = text(row,"assigned_to");
            const canUpdate = canManage || assignedTo === userId;
            return <article className="equipment-work-row" key={id}>
              <div className="equipment-work-main"><div><b>{text(row,"title")}</b><small>{text(row,"work_order_code")} · {assetName(text(row,"equipment_id"))} · {dateLabel(text(row,"scheduled_at"))}</small></div><StatusPill value={text(row,"status")} /></div>
              <div className="equipment-work-meta"><span>Priority: <b>{labelCase(text(row,"priority"))}</b></span><span>Checklist: <b>{completed}/{items.length} complete</b></span><span>{assignedTo ? "Assigned · " + assignedTo.slice(0,8) : "Unassigned"}</span></div>{items.length > 0 && <progress className="equipment-checklist-progress" value={completed} max={items.length} aria-label={completed + " of " + items.length + " checklist items complete"} />}
              <div className="equipment-work-actions">
                <button type="button" className="equipment-quiet" onClick={() => setActiveOrder(activeOrder === id ? null : id)}>{activeOrder === id ? "Hide checklist" : "Checklist"}</button>
                {canUpdate && text(row,"status") === "SCHEDULED" && <button type="button" className="equipment-quiet" disabled={saving} onClick={() => void setWorkOrderStatus(row,"IN_PROGRESS")}>Start work</button>}
                {canUpdate && text(row,"status") === "IN_PROGRESS" && <button type="button" className="equipment-primary" disabled={saving} onClick={() => void setWorkOrderStatus(row,"COMPLETED")}>Complete work</button>}
                {canManage && !["COMPLETED","CANCELLED"].includes(text(row,"status")) && <button type="button" className="equipment-danger" disabled={saving} onClick={() => void setWorkOrderStatus(row,"CANCELLED")}>Cancel</button>}
              </div>
              {activeOrder === id && <div className="equipment-checklist">{items.length === 0 && <p className="equipment-muted">No checklist items were configured for this work order.</p>}{items.map((item) => <label key={text(item,"id")} className="equipment-check-item"><span>{text(item,"label")}{item.is_required === true && <b> · Required</b>}</span><select aria-label={"Checklist result: " + text(item,"label")} value={text(item,"result") || "PENDING"} disabled={!canUpdate || text(row,"status") === "COMPLETED"} onChange={(e) => void updateChecklistItem(item,e.target.value)}><option value="PENDING">Pending</option><option value="PASS">Pass</option><option value="FAIL">Fail</option><option value="NOT_APPLICABLE">Not applicable</option></select></label>)}</div>}
            </article>;
          })}
          {orders.length === 0 && <p className="equipment-muted">No work orders yet. Create a one-time order or generate due orders from a maintenance plan.</p>}
        </div>
        <div className="equipment-ops-card equipment-ops-form">
          <h3>Record equipment usage</h3>
          <p>Usage readings trigger only plans configured for the same metric and an explicit threshold.</p>
          <form className="equipment-form-inner" onSubmit={recordUsage}>
            <label>Equipment<select required value={usageForm.equipment_id} onChange={(e) => setUsageForm({...usageForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <div className="equipment-form-grid"><label>Usage metric<input required value={usageForm.metric} onChange={(e) => setUsageForm({...usageForm,metric:e.target.value})} placeholder="Must match the plan metric" /></label><label>Current reading<input required type="number" min="0" step="0.01" value={usageForm.reading} onChange={(e) => setUsageForm({...usageForm,reading:e.target.value})} /></label></div>
            <div className="equipment-form-grid"><label>Unit<input value={usageForm.unit} onChange={(e) => setUsageForm({...usageForm,unit:e.target.value})} placeholder="cycles / hours" /></label><label>Notes<input value={usageForm.notes} onChange={(e) => setUsageForm({...usageForm,notes:e.target.value})} /></label></div>
            <button className="equipment-primary" disabled={saving || !clinicId}>Save usage reading</button>
          </form>
        </div>
        <div className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3>Maintenance plans</h3><p>Configured recurrence rules</p></div></div>{plans.map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{text(row,"title")}</b><small>{assetName(text(row,"equipment_id"))} · every {number(row,"recurrence_interval")} {labelCase(text(row,"recurrence_unit"))} · Next: {dateLabel(text(row,"next_due_at"))}</small></div><StatusPill value={row.enabled === false ? "CANCELLED" : "ACTIVE"} /></div>)}{plans.length === 0 && <p className="equipment-muted">No preventive maintenance plans recorded.</p>}</div>
      </div>}

      {section === "breakdowns" && <div className="equipment-ops-section">
        <div className="equipment-section-toolbar"><div><h3>Breakdown &amp; incident management</h3><p>Report operational issues quickly. Unsafe equipment is marked out of service immediately.</p></div></div>
        <div className="equipment-ops-grid equipment-forms-grid">
          <form id="equipment-breakdown-form" className="equipment-ops-card equipment-ops-form" onSubmit={reportBreakdown}>
            <h3>Report a breakdown</h3>
            <label>Equipment<select required value={incidentForm.equipment_id} onChange={(e) => setIncidentForm({...incidentForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Problem category<select value={incidentForm.category} onChange={(e) => setIncidentForm({...incidentForm,category:e.target.value})}><option>MECHANICAL</option><option>ELECTRICAL</option><option>PERFORMANCE</option><option>LEAK</option><option>NOISE</option><option>SOFTWARE</option><option>SAFETY</option><option>OTHER</option></select></label>
            <div className="equipment-form-grid"><label>Severity<select value={incidentForm.severity} onChange={(e) => setIncidentForm({...incidentForm,severity:e.target.value})}><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label><label>Usability<select value={incidentForm.usability} onChange={(e) => setIncidentForm({...incidentForm,usability:e.target.value})}><option value="USABLE">Usable</option><option value="LIMITED">Limited use</option><option value="OUT_OF_SERVICE">Out of service</option><option value="UNKNOWN">Unknown</option></select></label></div>
            <label>What happened? *<textarea required rows={3} maxLength={4000} value={incidentForm.description} onChange={(e) => setIncidentForm({...incidentForm,description:e.target.value})} placeholder="Describe the symptom, when it started and any error shown." /></label>
            <label>Immediate action taken<textarea rows={2} value={incidentForm.immediate_action} onChange={(e) => setIncidentForm({...incidentForm,immediate_action:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !clinicId}>Submit breakdown report</button>
          </form>
          <div className="equipment-ops-card equipment-ops-form"><h3>Return-to-service approval</h3><p className="equipment-form-note">Only a clinic owner can restore an out-of-service asset. All breakdown tickets must be resolved or closed first. This approval records the verification notes; it does not substitute for manufacturer procedures or regulatory sign-off.</p>
            {canManage ? <form onSubmit={approveReturn} className="equipment-form-inner">
              <label>Out-of-service equipment<select required value={returnAsset} onChange={(e) => setReturnAsset(e.target.value)}><option value="">Select equipment</option>{outOfServiceAssets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
              <label>Completed work order (optional)<select value={returnWorkOrder} onChange={(e) => setReturnWorkOrder(e.target.value)}><option value="">No work order reference</option>{orders.filter((row) => text(row,"status") === "COMPLETED" && text(row,"equipment_id") === returnAsset).map((row) => <option key={text(row,"id")} value={text(row,"id")}>{text(row,"work_order_code")} · {text(row,"title")}</option>)}</select></label>
              <label>Verification and approval notes *<textarea required minLength={20} rows={4} value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} placeholder="Describe checks performed, evidence reviewed and why the owner approves return to service." /></label>
              <button className="equipment-primary" disabled={saving || outOfServiceAssets.length === 0}>Approve return to service</button>
            </form> : <p className="equipment-muted">Owner privileges are required for this action.</p>}
          </div>
        </div>
        <div className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3>Breakdown tickets</h3><p>{openIncidents.length} unresolved ticket(s)</p></div></div>{incidents.slice().sort((a,b)=>text(b,"discovered_at").localeCompare(text(a,"discovered_at"))).map((row) => <div className="equipment-incident-row" key={text(row,"id")}><div className="equipment-incident-main"><div><b>{text(row,"ticket_code")} · {assetName(text(row,"equipment_id"))}</b><small>{text(row,"description")} · {dateLabel(text(row,"discovered_at"))}</small></div><StatusPill value={text(row,"severity")} /></div><div className="equipment-work-actions"><StatusPill value={text(row,"status")} />{canManage && <><select aria-label={"Update ticket " + text(row,"ticket_code")} value={text(row,"status")} onChange={(e) => void updateIncident(row,e.target.value,text(row,"assigned_to"))}><option>REPORTED</option><option>TRIAGED</option><option>ASSIGNED</option><option>IN_REPAIR</option><option>AWAITING_PARTS</option><option>READY_FOR_VERIFICATION</option><option>RESOLVED</option><option>CLOSED</option></select><select aria-label={"Assign ticket " + text(row,"ticket_code")} value={text(row,"assigned_to")} onChange={(e) => void updateIncident(row,text(row,"status"),e.target.value)}><option value="">Unassigned</option>{assignedMembers.map((member) => <option key={text(member,"user_id")} value={text(member,"user_id")}>{labelCase(text(member,"role"))} · {text(member,"user_id").slice(0,8)}</option>)}</select></>}</div></div>)}{incidents.length === 0 && <p className="equipment-muted">No breakdown incidents have been reported.</p>}</div>
      </div>}

      {section === "assurance" && <div className="equipment-ops-section">
        <div className="equipment-ops-grid equipment-forms-grid">
          <form className="equipment-ops-card equipment-ops-form" onSubmit={saveWarranty}>
            <h3>Register warranty</h3>
            <label>Equipment<select required value={warrantyForm.equipment_id} onChange={(e) => setWarrantyForm({...warrantyForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Warranty provider<input required value={warrantyForm.provider} onChange={(e) => setWarrantyForm({...warrantyForm,provider:e.target.value})} /></label>
            <label>Warranty type<select value={warrantyForm.warranty_type} onChange={(e) => setWarrantyForm({...warrantyForm,warranty_type:e.target.value})}><option>MANUFACTURER</option><option>EXTENDED</option><option>PARTS_ONLY</option><option>SERVICE_CONTRACT</option></select></label>
            <div className="equipment-form-grid"><label>Starts on<input type="date" value={warrantyForm.starts_on} onChange={(e) => setWarrantyForm({...warrantyForm,starts_on:e.target.value})} /></label><label>Ends on *<input required type="date" value={warrantyForm.ends_on} onChange={(e) => setWarrantyForm({...warrantyForm,ends_on:e.target.value})} /></label></div>
            <label>Covered components<textarea rows={2} value={warrantyForm.covered_components} onChange={(e) => setWarrantyForm({...warrantyForm,covered_components:e.target.value})} /></label>
            <label>Exclusions<textarea rows={2} value={warrantyForm.exclusions} onChange={(e) => setWarrantyForm({...warrantyForm,exclusions:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !canManage}>Save warranty</button>
          </form>
          <form className="equipment-ops-card equipment-ops-form" onSubmit={saveCalibration}>
            <h3>Record calibration / inspection</h3>
            <label>Equipment<select required value={calibrationForm.equipment_id} onChange={(e) => setCalibrationForm({...calibrationForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Record type<input required value={calibrationForm.calibration_type} onChange={(e) => setCalibrationForm({...calibrationForm,calibration_type:e.target.value})} placeholder="Equipment-specific calibration or test" /></label>
            <div className="equipment-form-grid"><label>Performed on<input type="date" value={calibrationForm.performed_at} onChange={(e) => setCalibrationForm({...calibrationForm,performed_at:e.target.value})} /></label><label>Next due<input type="date" value={calibrationForm.due_at} onChange={(e) => setCalibrationForm({...calibrationForm,due_at:e.target.value})} /></label></div>
            <label>Provider<input value={calibrationForm.provider} onChange={(e) => setCalibrationForm({...calibrationForm,provider:e.target.value})} /></label>
            <label>Certificate / report reference<input value={calibrationForm.certificate_number} onChange={(e) => setCalibrationForm({...calibrationForm,certificate_number:e.target.value})} /></label>
            <label>Result<select value={calibrationForm.result} onChange={(e) => setCalibrationForm({...calibrationForm,result:e.target.value})}><option>PENDING</option><option>PASS</option><option>FAIL</option><option>NOT_APPLICABLE</option></select></label>
            <label>Notes<textarea rows={2} value={calibrationForm.notes} onChange={(e) => setCalibrationForm({...calibrationForm,notes:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !canManage}>Save calibration record</button>
          </form>
          <form className="equipment-ops-card equipment-ops-form" onSubmit={saveProvider}>
            <h3>Add service provider</h3>
            <label>Provider name<input required value={providerForm.name} onChange={(e) => setProviderForm({...providerForm,name:e.target.value})} /></label>
            <div className="equipment-form-grid"><label>Contact person<input value={providerForm.contact_person} onChange={(e) => setProviderForm({...providerForm,contact_person:e.target.value})} /></label><label>Phone<input type="tel" value={providerForm.phone} onChange={(e) => setProviderForm({...providerForm,phone:e.target.value})} /></label></div>
            <label>Email<input type="email" value={providerForm.email} onChange={(e) => setProviderForm({...providerForm,email:e.target.value})} /></label>
            <label>Supported equipment (comma separated)<input value={providerForm.supported_equipment} onChange={(e) => setProviderForm({...providerForm,supported_equipment:e.target.value})} /></label>
            <label className="equipment-inline-check"><input type="checkbox" checked={providerForm.manufacturer_authorized} onChange={(e) => setProviderForm({...providerForm,manufacturer_authorized:e.target.checked})} /> Manufacturer authorization verified</label>
            <label>Verification date<input type="date" value={providerForm.authorization_verified_on} onChange={(e) => setProviderForm({...providerForm,authorization_verified_on:e.target.value})} /></label>
            <label>Address<textarea rows={2} value={providerForm.address} onChange={(e) => setProviderForm({...providerForm,address:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !canManage}>Add provider</button>
          </form>
        </div>
        {canManage && <form className="equipment-ops-card equipment-ops-form" onSubmit={saveServiceContract}>
          <h3>Register service contract</h3>
          <label>Service provider<select required value={contractForm.provider_id} onChange={(e) => setContractForm({...contractForm,provider_id:e.target.value})}><option value="">Select provider</option>{providers.map((provider) => <option key={text(provider,"id")} value={text(provider,"id")}>{text(provider,"name")}</option>)}</select></label>
          <label>Contract reference<input required value={contractForm.contract_reference} onChange={(e) => setContractForm({...contractForm,contract_reference:e.target.value})} /></label>
          <div className="equipment-form-grid"><label>Starts on<input type="date" value={contractForm.starts_on} onChange={(e) => setContractForm({...contractForm,starts_on:e.target.value})} /></label><label>Ends on *<input required type="date" value={contractForm.ends_on} onChange={(e) => setContractForm({...contractForm,ends_on:e.target.value})} /></label></div>
          <label>Annual cost (INR)<input type="number" min="0" step="0.01" value={contractForm.annual_cost} onChange={(e) => setContractForm({...contractForm,annual_cost:e.target.value})} /></label>
          <label>Coverage<textarea rows={2} value={contractForm.coverage} onChange={(e) => setContractForm({...contractForm,coverage:e.target.value})} /></label>
          <label>Exclusions<textarea rows={2} value={contractForm.exclusions} onChange={(e) => setContractForm({...contractForm,exclusions:e.target.value})} /></label>
          <label>Status<select value={contractForm.status} onChange={(e) => setContractForm({...contractForm,status:e.target.value})}><option>ACTIVE</option><option>EXPIRING</option><option>EXPIRED</option><option>CANCELLED</option></select></label>
          <button className="equipment-primary" disabled={saving || providers.length===0}>Save service contract</button>
        </form>}
        <div className="equipment-ops-card"><h3>Service contracts</h3>{contracts.map((row) => {
          const providerName = providers.find((provider) => text(provider,"id") === text(row,"provider_id"));
          return <div className="equipment-mini-row" key={text(row,"id")}><div><b>{providerName ? text(providerName,"name") : "Service provider"} · {text(row,"contract_reference")}</b><small>Ends {dateLabel(text(row,"ends_on"))} · Annual cost {new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(number(row,"annual_cost"))}</small></div><StatusPill value={text(row,"status")} /></div>;
        })}{contracts.length===0 && <p className="equipment-muted">No service contracts recorded.</p>}</div>
        <div className="equipment-ops-card"><h3>Warranty register</h3>{warranties.map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{assetName(text(row,"equipment_id"))} · {text(row,"provider")}</b><small>{labelCase(text(row,"warranty_type"))} · Coverage ends {dateLabel(text(row,"ends_on"))}</small></div><StatusPill value={new Date(text(row,"ends_on")).getTime() < Date.now() ? "EXPIRED" : dueWithin(text(row,"ends_on"),60) ? "EXPIRING_SOON" : "ACTIVE"} /></div>)}{warranties.length===0 && <p className="equipment-muted">No warranty records.</p>}
          {canManage && warranties.length>0 && <form className="equipment-claim-form" onSubmit={saveWarrantyClaim}><h4>Submit warranty claim</h4><select required name="warranty_id" aria-label="Warranty"><option value="">Select warranty</option>{warranties.map((row)=><option key={text(row,"id")} value={text(row,"id")}>{assetName(text(row,"equipment_id"))} · {text(row,"provider")}</option>)}</select><input required name="claim_reference" placeholder="Claim reference" /><input required name="description" placeholder="Claim description" /><input name="claimed_amount" type="number" min="0" step="0.01" placeholder="Claim amount (INR)" /><button className="equipment-primary" disabled={saving}>Record claim</button></form>}
          <div className="equipment-claims-register"><h4>Warranty claims</h4>{claims.map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{text(row,"claim_reference")} · {text(row,"description")}</b><small>{dateLabel(text(row,"submitted_on"))} · Claimed {new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(number(row,"claimed_amount"))}</small></div>{canManage ? <select aria-label={"Claim status " + text(row,"claim_reference")} value={text(row,"status")} onChange={(event) => void updateWarrantyClaim(row,event.target.value)}><option>SUBMITTED</option><option>UNDER_REVIEW</option><option>APPROVED</option><option>REJECTED</option><option>SETTLED</option><option>CLOSED</option></select> : <StatusPill value={text(row,"status")} />}</div>)}{claims.length === 0 && <p className="equipment-muted">No warranty claims recorded.</p>}</div>
        </div>
        <div className="equipment-ops-card"><h3>Calibration and inspection register</h3>{calibrations.map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{assetName(text(row,"equipment_id"))} · {text(row,"calibration_type")}</b><small>{text(row,"provider")} · Next due {dateLabel(text(row,"due_at"))} · Certificate {text(row,"certificate_number") || "not recorded"}</small></div><div className="equipment-calibration-review"><StatusPill value={text(row,"result")} />{canManage ? <select aria-label={"Calibration approval " + text(row,"calibration_type")} value={text(row,"approval_status") || "PENDING"} onChange={(event) => void updateCalibrationApproval(row,event.target.value)}><option>PENDING</option><option>APPROVED</option><option>REJECTED</option><option>NOT_REQUIRED</option></select> : <StatusPill value={text(row,"approval_status") || "PENDING"} />}</div></div>)}{calibrations.length===0 && <p className="equipment-muted">No calibration / inspection records.</p>}<p className="equipment-form-note">A stored calibration record is not a regulatory approval or proof of compliance. Apply only equipment-specific, current requirements and preserve the supporting certificate.</p></div>
      </div>}

      {section === "costs" && <div className="equipment-ops-section">
        <div className="equipment-ops-grid equipment-forms-grid">
          <form className="equipment-ops-card equipment-ops-form" onSubmit={saveExpense}>
            <h3>Record equipment expense</h3>
            <label>Equipment<select required value={expenseForm.equipment_id} onChange={(e) => setExpenseForm({...expenseForm,equipment_id:e.target.value})}><option value="">Select equipment</option>{assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_code} · {asset.name}</option>)}</select></label>
            <label>Expense type<select value={expenseForm.expense_type} onChange={(e) => setExpenseForm({...expenseForm,expense_type:e.target.value})}><option>PURCHASE</option><option>INSTALLATION</option><option>PREVENTIVE_MAINTENANCE</option><option>REPAIR</option><option>PARTS</option><option>CALIBRATION</option><option>CONTRACT</option><option>DISPOSAL</option><option>OTHER</option></select></label>
            <div className="equipment-form-grid"><label>Amount (INR)<input required type="number" min="0" step="0.01" value={expenseForm.amount} onChange={(e) => setExpenseForm({...expenseForm,amount:e.target.value})} /></label><label>Incurred on<input required type="date" value={expenseForm.incurred_on} onChange={(e) => setExpenseForm({...expenseForm,incurred_on:e.target.value})} /></label></div>
            <label>Service provider<select value={expenseForm.provider_id} onChange={(e) => setExpenseForm({...expenseForm,provider_id:e.target.value})}><option value="">Not linked</option>{providers.map((row) => <option key={text(row,"id")} value={text(row,"id")}>{text(row,"name")}</option>)}</select></label>
            <label>Related work order<select value={expenseForm.work_order_id} onChange={(e) => setExpenseForm({...expenseForm,work_order_id:e.target.value})}><option value="">Not linked</option>{orders.map((row) => <option key={text(row,"id")} value={text(row,"id")}>{text(row,"work_order_code")} · {text(row,"title")}</option>)}</select></label>
            <label>Invoice reference<input value={expenseForm.invoice_reference} onChange={(e) => setExpenseForm({...expenseForm,invoice_reference:e.target.value})} /></label>
            <label>Notes<textarea rows={2} value={expenseForm.notes} onChange={(e) => setExpenseForm({...expenseForm,notes:e.target.value})} /></label>
            <button className="equipment-primary" disabled={saving || !canManage}>Record expense</button>
          </form>
          <article className="equipment-ops-card"><h3>Cost summary</h3><div className="equipment-cost-total">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(expenses.reduce((sum,row)=>sum+number(row,"amount"),0))}</div><p>Total recorded ownership and service costs</p><div className="equipment-cost-lines">{["PURCHASE","INSTALLATION","PREVENTIVE_MAINTENANCE","REPAIR","PARTS","CALIBRATION","CONTRACT","DISPOSAL","OTHER"].map((type) => {const total=expenses.filter((row)=>text(row,"expense_type")===type).reduce((sum,row)=>sum+number(row,"amount"),0);return <div key={type}><span>{labelCase(type)}</span><b>{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(total)}</b></div>})}</div></article>
        </div>
        <div className="equipment-ops-card"><div className="equipment-ops-card-title"><div><h3>Expense ledger</h3><p>All amounts shown in INR from saved records</p></div><button className="equipment-quiet" onClick={() => downloadCsv("silver-oak-equipment-expenses.csv",expenses)}>Export expenses CSV</button></div>{expenses.slice().sort((a,b)=>text(b,"incurred_on").localeCompare(text(a,"incurred_on"))).map((row) => <div className="equipment-mini-row" key={text(row,"id")}><div><b>{assetName(text(row,"equipment_id"))} · {labelCase(text(row,"expense_type"))}</b><small>{dateLabel(text(row,"incurred_on"))} · Invoice {text(row,"invoice_reference") || "not recorded"}</small></div><strong>{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(number(row,"amount"))}</strong></div>)}{expenses.length===0 && <p className="equipment-muted">No expenses recorded. Dashboard totals intentionally remain zero until actual costs are entered.</p>}</div>
      </div>}
    </>}
    <footer className="equipment-ops-footnote">Figures are calculated from saved clinic records. No service interval, calibration requirement, warranty coverage or safety status is inferred from missing data. For manufacturer-specific instructions and applicable approvals, attach and review current source documentation.</footer>
  </section>;
}
