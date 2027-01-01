import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import QRCode from "qrcode";
import type { EquipmentAsset, EquipmentDraft, EquipmentStatus } from "./types";
import EquipmentOperations from "./EquipmentOperations";
import EquipmentIcon, { type EquipmentIconName } from "./EquipmentIcon";
import { scoreEquipmentSearch } from "./utils/search";
import { parseCsv, serializeCsv } from "./utils/csv";
import { useDialogKeyboard } from "./useDialogKeyboard";
import "./equipment.css";
import "./equipment-refinement.css";

export type EquipmentQueryResult = { data: unknown; error: Error | null };
export type EquipmentQuery = PromiseLike<EquipmentQueryResult> & {
  select: (columns?: string) => EquipmentQuery;
  is: (column: string, value: null) => EquipmentQuery;
  order: (column: string, options?: { ascending?: boolean }) => EquipmentQuery;
  limit: (count: number) => EquipmentQuery;
  insert: (values: Record<string, unknown> | Record<string, unknown>[]) => EquipmentQuery;
  update: (values: Record<string, unknown>) => EquipmentQuery;
  eq: (column: string, value: string | boolean) => EquipmentQuery;
  single: () => Promise<EquipmentQueryResult>;
};
export type EquipmentSupabaseClient = {
  auth: {
    getSession: () => Promise<{ data: { session: { user: { id: string; email?: string } } | null }; error: Error | null }>;
    signInWithPassword: (credentials: { email: string; password: string }) => Promise<{ error: Error | null }>;
    signOut: () => Promise<{ error: Error | null }>;
    onAuthStateChange: (callback: (event: string, session: { user: { id: string; email?: string } } | null) => void) => { data: { subscription: { unsubscribe: () => void } } };
  };
  from: (table: string) => EquipmentQuery;
  rpc: (functionName: string, args?: Record<string, unknown>) => Promise<EquipmentQueryResult>;
  storage: {
    from: (bucket: string) => {
      upload: (path: string, file: File, options?: { contentType?: string; upsert?: boolean }) => Promise<{ data: { path: string } | null; error: Error | null }>;
      createSignedUrl: (path: string, expiresIn: number) => Promise<{ data: { signedUrl: string } | null; error: Error | null }>;
      remove: (paths: string[]) => Promise<{ data: unknown; error: Error | null }>;
    };
  };
};
type EquipmentBarcode = { rawValue: string };
type EquipmentBarcodeDetector = { detect: (source: HTMLVideoElement) => Promise<EquipmentBarcode[]> };
type EquipmentBarcodeDetectorConstructor = new (options: { formats: string[] }) => EquipmentBarcodeDetector;
declare global {
  interface Window {
    BarcodeDetector?: EquipmentBarcodeDetectorConstructor;
    SUPABASE_CONFIG?: { url: string; anon: string; allowSignup?: boolean };
    supabase?: { createClient: (url: string, key: string, options?: object) => EquipmentSupabaseClient };
  }
}

const blankDraft: EquipmentDraft = {
  asset_code: "", name: "", category_id: "", location_id: "", manufacturer: "", model: "",
  serial_number: "", asset_tag: "", description: "", floor: "", room: "", workstation: "",
  department: "", supplier_name: "", invoice_number: "", installed_on: "",
  installation_technician: "", expected_replacement_date: "", retired_on: "", condition: "UNKNOWN",
  purchase_date: "", purchase_cost: "", commissioned_on: "", status: "ACTIVE", notes: "",
};

type EquipmentProfileTab = "overview" | "maintenance" | "service" | "assurance" | "documents" | "costs" | "activity";
type EquipmentProfileData = {
  workOrders: Record<string, unknown>[];
  incidents: Record<string, unknown>[];
  warranties: Record<string, unknown>[];
  calibrations: Record<string, unknown>[];
  expenses: Record<string, unknown>[];
  activity: Record<string, unknown>[];
};
const emptyProfile: EquipmentProfileData = { workOrders: [], incidents: [], warranties: [], calibrations: [], expenses: [], activity: [] };

function equipmentCategoryIcon(categoryName: string): EquipmentIconName {
  const category = categoryName.toLowerCase();
  if (category.includes("steril") || category.includes("autoclave")) return "shield-check";
  if (category.includes("x-ray") || category.includes("xray") || category.includes("radiograph")) return "scan";
  if (category.includes("chair") || category.includes("dental unit")) return "armchair";
  if (category.includes("compress") || category.includes("air")) return "wind";
  if (category.includes("suction")) return "activity";
  if (category.includes("instrument") || category.includes("handpiece")) return "wrench";
  return "package";
}



const statusLabels: Record<EquipmentStatus, string> = {
  ACTIVE: "In service", OUT_OF_SERVICE: "Out of service",
  UNDER_MAINTENANCE: "Under maintenance", RETIRED: "Retired",
};

function dateLabel(value: string) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: value.includes("T") ? "short" : undefined,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function money(value: number | null) {
  return value == null ? "Not recorded" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function describeDetails(details: unknown) {
  if (!details || typeof details !== "object") return "";
  return Object.entries(details).map(([key, value]) => key.replaceAll("_", " ") + ": " + String(Array.isArray(value) ? value.join(", ") : value).replaceAll("_", " ").toLowerCase()).join(" · ");
}

function errorMessage(cause: unknown, fallback: string) {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  if (cause && typeof cause === "object" && "message" in cause) {
    const message = (cause as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export default function EquipmentWorkspace() {
  const [client, setClient] = useState<EquipmentSupabaseClient | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [workspaceView, setWorkspaceView] = useState<"overview" | "registry">("overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [assets, setAssets] = useState<EquipmentAsset[]>([]);
  const [clinicId, setClinicId] = useState("");
  const [userRole, setUserRole] = useState("staff");
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<EquipmentProfileTab>("overview");
  const [profileData, setProfileData] = useState<EquipmentProfileData>(emptyProfile);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newLocationName, setNewLocationName] = useState("");
  const [draft, setDraft] = useState<EquipmentDraft>(blankDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [assetDocuments, setAssetDocuments] = useState<Record<string, unknown>[]>([]);
  const [signedDocumentUrls, setSignedDocumentUrls] = useState<Record<string, string>>({});
  const [documentType, setDocumentType] = useState("SERVICE_REPORT");
  const [documentTitle, setDocumentTitle] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanValue, setScanValue] = useState("");
  const scannerVideoRef = useRef<HTMLVideoElement | null>(null);

  const load = useCallback(async (db: EquipmentSupabaseClient) => {
    setBusy(true);
    setError("");
    try {
      const sessionResult = await db.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      const signedInUserId = sessionResult.data.session?.user.id ?? "";
      if (!signedInUserId) throw new Error("Your session has expired. Please sign in again.");
      const membershipResult = await db.from("clinic_members").select("clinic_id,role").eq("user_id", signedInUserId).limit(10);
      if (membershipResult.error) throw membershipResult.error;
      const memberships = Array.isArray(membershipResult.data) ? membershipResult.data as { clinic_id?: string; role?: string }[] : [];
      const selectedMembership = memberships[0];
      const resolvedClinicId = selectedMembership?.clinic_id ?? "";
      if (!resolvedClinicId) throw new Error("No clinic membership was found for this signed-in account.");
      setClinicId(resolvedClinicId);
      setUserRole(selectedMembership.role ?? "staff");
      const [assetResult, categoryResult, locationResult] = await Promise.all([
        db.from("equipment_assets").select("*").eq("clinic_id", resolvedClinicId).is("deleted_at", null).order("name"),
        db.from("equipment_categories").select("id,name").eq("clinic_id", resolvedClinicId).order("name"),
        db.from("equipment_locations").select("id,name").eq("clinic_id", resolvedClinicId).order("name"),
      ]);
      if (assetResult.error) throw assetResult.error;
      if (categoryResult.error) throw categoryResult.error;
      if (locationResult.error) throw locationResult.error;
      setAssets((assetResult.data ?? []) as EquipmentAsset[]);
      setCategories((categoryResult.data ?? []) as { id: string; name: string }[]);
      setLocations((locationResult.data ?? []) as { id: string; name: string }[]);
    } catch (cause) {
      setError(errorMessage(cause, "Unable to load equipment records."));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const config = window.SUPABASE_CONFIG;
    if (!config?.url || !config.anon || !window.supabase) {
      setError("Secure equipment storage is not configured. Ask the clinic administrator to check the private workspace configuration.");
      return;
    }
    const db = window.supabase.createClient(config.url, config.anon, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    setClient(db);
    let active = true;
    const initialize = async () => {
      const { data, error: authError } = await db.auth.getSession();
      if (!active) return;
      if (authError) setError(authError.message);
      if (data.session) {
        setUserEmail(data.session.user.email ?? "");
        await load(db);
      }
    };
    void initialize();
    const { data: listener } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        setAssets([]); setUserEmail(""); setSelected(null);
      }
      if (event === "SIGNED_IN" && session) {
        setUserEmail(session.user.email ?? "");
        window.setTimeout(() => { if (active) void load(db); }, 0);
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [load]);

  const visibleAssets = useMemo(() => {
    const normalizedQuery = query.trim();
    const categoryNames = new Map(categories.map((item) => [item.id, item.name]));
    const locationNames = new Map(locations.map((item) => [item.id, item.name]));

    return assets
      .map((asset) => ({
        asset,
        relevance: scoreEquipmentSearch({
          name: asset.name,
          assetCode: asset.asset_code,
          manufacturer: asset.manufacturer,
          model: asset.model,
          serialNumber: asset.serial_number,
          assetTag: asset.asset_tag,
          category: categoryNames.get(asset.category_id ?? "") ?? "",
          location: locationNames.get(asset.location_id ?? "") ?? "",
          description: asset.description,
          department: asset.department,
          room: asset.room,
          floor: asset.floor,
          workstation: asset.workstation,
          supplier: asset.supplier_name,
          notes: asset.notes,
        }, normalizedQuery),
      }))
      .filter(({ asset, relevance }) =>
        relevance !== null
        && (statusFilter === "ALL" || asset.status === statusFilter)
        && (categoryFilter === "ALL" || asset.category_id === categoryFilter)
        && (locationFilter === "ALL" || asset.location_id === locationFilter)
      )
      .sort((a, b) => {
        if (normalizedQuery && a.relevance !== b.relevance) {
          return (b.relevance ?? 0) - (a.relevance ?? 0);
        }
        if (sortBy === "asset_code") return a.asset.asset_code.localeCompare(b.asset.asset_code);
        if (sortBy === "purchase_date") return (b.asset.purchase_date ?? "").localeCompare(a.asset.purchase_date ?? "");
        return a.asset.name.localeCompare(b.asset.name);
      })
      .map(({ asset }) => asset);
  }, [assets, categories, locations, query, statusFilter, categoryFilter, locationFilter, sortBy]);

  useEffect(() => {
    if (!client || !clinicId || !selected) {
      setAssetDocuments([]);
      setSignedDocumentUrls({});
      return;
    }
    let active = true;
    const loadDocuments = async () => {
      const result = await client.from("equipment_documents").select("*")
        .eq("clinic_id", clinicId).eq("equipment_id", selected).order("created_at", { ascending: false });
      if (!active) return;
      if (result.error) setError(result.error.message);
      else setAssetDocuments(Array.isArray(result.data) ? result.data as Record<string, unknown>[] : []);
    };
    void loadDocuments();
    return () => { active = false; };
  }, [client, clinicId, selected]);

  useEffect(() => {
    setProfileTab("overview");
    setProfileData(emptyProfile);
  }, [selected]);

  useEffect(() => {
    if (!client || !clinicId || !selected) return;
    let active = true;
    const loadProfile = async () => {
      const [workOrders, incidents, warranties, calibrations, expenses, activity] = await Promise.all([
        client.from("equipment_work_orders").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("scheduled_at", { ascending: false }).limit(100),
        client.from("equipment_breakdown_incidents").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("discovered_at", { ascending: false }).limit(100),
        client.from("equipment_warranties").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("ends_on", { ascending: false }).limit(100),
        client.from("equipment_calibration_records").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("performed_at", { ascending: false }).limit(100),
        client.from("equipment_expenses").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("incurred_on", { ascending: false }).limit(100),
        client.from("equipment_activity_log").select("*").eq("clinic_id", clinicId).eq("equipment_id", selected).order("occurred_at", { ascending: false }).limit(100),
      ]);
      const failed = [workOrders, incidents, warranties, calibrations, expenses, activity].find((result) => result.error);
      if (failed?.error) {
        if (active) setError(failed.error.message);
        return;
      }
      if (active) setProfileData({
        workOrders: Array.isArray(workOrders.data) ? workOrders.data as Record<string, unknown>[] : [],
        incidents: Array.isArray(incidents.data) ? incidents.data as Record<string, unknown>[] : [],
        warranties: Array.isArray(warranties.data) ? warranties.data as Record<string, unknown>[] : [],
        calibrations: Array.isArray(calibrations.data) ? calibrations.data as Record<string, unknown>[] : [],
        expenses: Array.isArray(expenses.data) ? expenses.data as Record<string, unknown>[] : [],
        activity: Array.isArray(activity.data) ? activity.data as Record<string, unknown>[] : [],
      });
    };
    void loadProfile();
    return () => { active = false; };
  }, [client, clinicId, selected]);

  async function uploadEquipmentDocument(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !client || !clinicId || !selected) return;
    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("Upload a PDF, JPG, PNG or WebP file.");
      return;
    }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      setError("Equipment documents must be smaller than 10 MB.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    const safeName = file.name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-120) || "equipment-document";
    const storagePath = clinicId + "/" + selected + "/" + Date.now() + "-" + safeName;
    try {
      const uploaded = await client.storage.from("equipment-private").upload(storagePath, file, {
        contentType: file.type, upsert: false,
      });
      if (uploaded.error) throw uploaded.error;
      const metadata = await client.from("equipment_documents").insert({
        clinic_id: clinicId, equipment_id: selected, document_type: documentType,
        title: documentTitle.trim() || file.name, storage_path: uploaded.data?.path ?? storagePath,
        mime_type: file.type, file_size_bytes: file.size,
      });
      if (metadata.error) {
        await client.storage.from("equipment-private").remove([uploaded.data?.path ?? storagePath]);
        throw metadata.error;
      }
      setDocumentTitle("");
      setMessage("Private equipment document uploaded.");
      const refresh = await client.from("equipment_documents").select("*")
        .eq("clinic_id", clinicId).eq("equipment_id", selected).order("created_at", { ascending: false });
      if (refresh.error) throw refresh.error;
      setAssetDocuments(Array.isArray(refresh.data) ? refresh.data as Record<string, unknown>[] : []);
    } catch (cause) {
      setError(errorMessage(cause, "Document upload failed."));
    } finally {
      setBusy(false);
    }
  }

  async function openEquipmentDocument(document: Record<string, unknown>) {
    if (!client || typeof document.storage_path !== "string") return;
    setError("");
    const result = await client.storage.from("equipment-private").createSignedUrl(document.storage_path, 60);
    if (result.error) { setError(result.error.message); return; }
    if (!result.data?.signedUrl) { setError("The private document link could not be created."); return; }
    setSignedDocumentUrls((current) => ({ ...current, [String(document.id ?? document.storage_path)]: result.data!.signedUrl }));
  }

  useEffect(() => {
    const requestedAssetId = new URLSearchParams(window.location.search).get("asset");
    if (requestedAssetId && assets.some((asset) => asset.id === requestedAssetId)) {
      setSelected(requestedAssetId);
    }
  }, [assets]);

  useEffect(() => {
    if (!selected) { setQrDataUrl(""); return; }
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("asset", selected);
    let active = true;
    void QRCode.toDataURL(url.toString(), { width: 260, margin: 2, errorCorrectionLevel: "M" })
      .then((value) => { if (active) setQrDataUrl(value); })
      .catch((cause: unknown) => { if (active) setError(errorMessage(cause, "QR label could not be generated.")); });
    return () => { active = false; };
  }, [selected]);

  const openScannedAsset = useCallback((value: string) => {
    try {
      const trimmed = value.trim();
      let assetId = trimmed;
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        const url = new URL(trimmed);
        if (url.origin !== window.location.origin || !url.pathname.endsWith("/equipment.html")) {
          throw new Error("This QR code is not a Silver Oak equipment link.");
        }
        assetId = url.searchParams.get("asset") ?? "";
      }
      const asset = assets.find((item) => item.id === assetId);
      if (!asset) throw new Error("This asset is not available in the current authenticated clinic.");
      setSelected(asset.id);
      setShowScanner(false);
      setScanValue("");
      setScanError("");
    } catch (cause) {
      setScanError(errorMessage(cause, "QR code could not be resolved."));
    }
  }, [assets]);

  useEffect(() => {
    if (!showScanner) return;
    const videoElement = scannerVideoRef.current;
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    let detecting = false;
    const start = async () => {
      if (!window.BarcodeDetector) {
        setScanError("QR camera scanning is not supported by this browser. Paste the equipment link or asset ID below.");
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError("Camera access is unavailable. Use the manual asset link field below.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped || !videoElement) return;
        videoElement.srcObject = stream;
        await videoElement.play();
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const scan = async () => {
          if (stopped) return;
          if (videoElement && videoElement.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !detecting) {
            detecting = true;
            try {
              const codes = await detector.detect(videoElement);
              if (codes[0]?.rawValue) {
                openScannedAsset(codes[0].rawValue);
                if (!stopped) return;
              }
            } catch {
              setScanError("Unable to read this QR code. Try improving the light or use the manual link field.");
            } finally {
              detecting = false;
            }
          }
          if (!stopped) frame = requestAnimationFrame(() => void scan());
        };
        frame = requestAnimationFrame(() => void scan());
      } catch (cause) {
        setScanError(errorMessage(cause, "Camera permission was denied or the camera is unavailable."));
      }
    };
    void start();
    return () => {
      stopped = true;
      if (frame) cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoElement) videoElement.srcObject = null;
    };
  }, [showScanner, openScannedAsset]);

  const activeAsset = assets.find((asset) => asset.id === selected) ?? null;
  useDialogKeyboard(Boolean(activeAsset) || showForm || showScanner, () => {
    if (showScanner) setShowScanner(false);
    else if (showForm) { if (window.confirm("Close this form? Unsaved changes will be lost.")) setShowForm(false); }
    else setSelected(null);
  });
  const count = (status: EquipmentStatus) => assets.filter((asset) => asset.status === status).length;

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    setBusy(true); setError("");
    const { error: authError } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) setError(authError.message);
    setPassword("");
  }

  function browseEquipment(searchTerm: string) {
    setWorkspaceView("registry");
    setShowForm(false);
    setSelected(null);
    setQuery(searchTerm);
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setLocationFilter("ALL");
    setSortBy("name");
  }

  function openCreate() {
    setDraft(blankDraft); setEditingId(null); setShowForm(true); setSelected(null); setError(""); setMessage("");
  }

  function openEdit(asset: EquipmentAsset) {
    setDraft({
      asset_code: asset.asset_code, name: asset.name, category_id: asset.category_id ?? "",
      location_id: asset.location_id ?? "", manufacturer: asset.manufacturer, model: asset.model,
      serial_number: asset.serial_number, asset_tag: asset.asset_tag ?? "", description: asset.description ?? "",
      floor: asset.floor ?? "", room: asset.room ?? "", workstation: asset.workstation ?? "",
      department: asset.department ?? "", supplier_name: asset.supplier_name ?? "", invoice_number: asset.invoice_number ?? "",
      installed_on: asset.installed_on ?? "", installation_technician: asset.installation_technician ?? "",
      expected_replacement_date: asset.expected_replacement_date ?? "", retired_on: asset.retired_on ?? "",
      condition: asset.condition ?? "UNKNOWN", purchase_date: asset.purchase_date ?? "",
      purchase_cost: asset.purchase_cost == null ? "" : String(asset.purchase_cost),
      commissioned_on: asset.commissioned_on ?? "", status: asset.status, notes: asset.notes,
    });
    setEditingId(asset.id); setShowForm(true); setSelected(null); setError("");
  }

  async function saveAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    if (!editingId && !clinicId) {
      setError("Clinic membership is unavailable. Sign out and back in, then retry.");
      return;
    }
    if (!draft.asset_code.trim() || !draft.name.trim()) {
      setError("Asset ID and equipment name are required."); return;
    }
    const cost = draft.purchase_cost.trim() ? Number(draft.purchase_cost) : null;
    if (cost != null && (!Number.isFinite(cost) || cost < 0)) {
      setError("Enter a valid non-negative purchase cost."); return;
    }
    setBusy(true); setError(""); setMessage("");
    const payload = {
      ...(editingId ? {} : { clinic_id: clinicId }),
      asset_code: draft.asset_code.trim(), name: draft.name.trim(),
      category_id: draft.category_id || null, location_id: draft.location_id || null,
      manufacturer: draft.manufacturer.trim(), model: draft.model.trim(),
      serial_number: draft.serial_number.trim(), asset_tag: draft.asset_tag.trim() || null,
      description: draft.description.trim(), floor: draft.floor.trim(), room: draft.room.trim(),
      workstation: draft.workstation.trim(), department: draft.department.trim(),
      supplier_name: draft.supplier_name.trim(), invoice_number: draft.invoice_number.trim(),
      installed_on: draft.installed_on || null, installation_technician: draft.installation_technician.trim(),
      expected_replacement_date: draft.expected_replacement_date || null, retired_on: draft.retired_on || null,
      condition: draft.condition, purchase_date: draft.purchase_date || null,
      purchase_cost: cost, commissioned_on: draft.commissioned_on || null,
      status: draft.status, notes: draft.notes.trim(),
    };
    const result = editingId
      ? await client.from("equipment_assets").update(payload).eq("id", editingId).select().single()
      : await client.from("equipment_assets").insert(payload).select().single();
    if (result.error) {
      setError(result.error.message);
    } else {
      const saved = result.data as EquipmentAsset;
      await client.from("equipment_activity_log").insert({
        clinic_id: saved.clinic_id, equipment_id: saved.id,
        action: editingId ? "ASSET_UPDATED" : "ASSET_REGISTERED",
        details: { asset_code: saved.asset_code, name: saved.name },
      });
      setShowForm(false); setMessage(editingId ? "Equipment details updated." : "Equipment registered successfully.");
      await load(client); setSelected(saved.id);
    }
    setBusy(false);
  }

  async function importAssetsCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !client) return;
    if (userRole !== "owner" && userRole !== "admin") {
      setError("Only a clinic owner or administrator can import equipment.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("CSV import is limited to 2 MB.");
      return;
    }

    setImporting(true);
    setError("");
    setMessage("");
    try {
      const rows = parseCsv(await file.text());
      if (rows.length > 500) throw new Error("Import is limited to 500 rows per batch.");
      const existingCodes = new Set(assets.map((asset) => asset.asset_code.toLowerCase()));
      const existingTags = new Set(assets.map((asset) => (asset.asset_tag ?? "").toLowerCase()).filter(Boolean));
      const batchCodes = new Set<string>();
      const batchTags = new Set<string>();
      const batchSerials = new Set<string>();
      const payload = rows.map((row, index) => {
        const rowNumber = index + 2;
        const assetCode = (row.asset_code ?? "").trim();
        const name = (row.name ?? "").trim();
        if (!assetCode || !name) throw new Error("Row " + rowNumber + ": asset_code and name are required.");
        const normalizedCode = assetCode.toLowerCase();
        if (existingCodes.has(normalizedCode) || batchCodes.has(normalizedCode)) {
          throw new Error("Row " + rowNumber + ": asset ID " + assetCode + " already exists or is duplicated in this file.");
        }
        batchCodes.add(normalizedCode);
        const manufacturer = (row.manufacturer ?? "").trim();
        const model = (row.model ?? "").trim();
        const serialNumber = (row.serial_number ?? "").trim();
        if (serialNumber && manufacturer && model) {
          const serialKey = [manufacturer, model, serialNumber].map((value) => value.toLowerCase()).join("|");
          if (batchSerials.has(serialKey) || assets.some((asset) =>
            asset.manufacturer.toLowerCase() === manufacturer.toLowerCase() &&
            asset.model.toLowerCase() === model.toLowerCase() &&
            asset.serial_number.toLowerCase() === serialNumber.toLowerCase()
          )) {
            throw new Error("Row " + rowNumber + ": serial number is already registered for this manufacturer and model.");
          }
          batchSerials.add(serialKey);
        }
        const assetTag = (row.asset_tag ?? "").trim();
        if (assetTag) {
          const normalizedTag = assetTag.toLowerCase();
          if (existingTags.has(normalizedTag) || batchTags.has(normalizedTag)) {
            throw new Error("Row " + rowNumber + ": asset tag " + assetTag + " is already registered.");
          }
          batchTags.add(normalizedTag);
        }
        const categoryName = (row.category ?? "").trim().toLowerCase();
        const locationName = (row.location ?? "").trim().toLowerCase();
        const category = categories.find((item) => item.name.toLowerCase() === categoryName);
        const location = locations.find((item) => item.name.toLowerCase() === locationName);
        if (categoryName && !category) throw new Error("Row " + rowNumber + ": category '" + row.category + "' is not configured in this clinic.");
        if (locationName && !location) throw new Error("Row " + rowNumber + ": location '" + row.location + "' is not configured in this clinic.");
        const status = (row.status || "ACTIVE").toUpperCase();
        if (!["ACTIVE", "OUT_OF_SERVICE", "UNDER_MAINTENANCE", "RETIRED"].includes(status)) {
          throw new Error("Row " + rowNumber + ": invalid equipment status.");
        }
        const condition = (row.condition ?? "UNKNOWN").toUpperCase();
        if (!["EXCELLENT", "GOOD", "FAIR", "POOR", "UNKNOWN"].includes(condition)) {
          throw new Error("Row " + rowNumber + ": invalid equipment condition.");
        }
        const parseDateField = (field: string) => {
          const value = (row[field] ?? "").trim();
          if (!value) return null;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            throw new Error("Row " + rowNumber + ": " + field + " must use YYYY-MM-DD format.");
          }
          const date = new Date(value + "T00:00:00.000Z");
          if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
            throw new Error("Row " + rowNumber + ": " + field + " is not a valid calendar date.");
          }
          return value;
        };
        const cost = row.purchase_cost ? Number(row.purchase_cost) : null;
        if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
          throw new Error("Row " + rowNumber + ": purchase_cost must be a non-negative number.");
        }
        return {
          clinic_id: clinicId, asset_code: assetCode, name,
          manufacturer, model, serial_number: serialNumber,
          asset_tag: assetTag || null,
          description: (row.description ?? "").trim(),
          category_id: category?.id ?? null, location_id: location?.id ?? null,
          floor: (row.floor ?? "").trim(), room: (row.room ?? "").trim(),
          workstation: (row.workstation ?? "").trim(), department: (row.department ?? "").trim(),
          supplier_name: (row.supplier_name ?? "").trim(), invoice_number: (row.invoice_number ?? "").trim(),
          purchase_date: parseDateField("purchase_date"),
          purchase_cost: cost, installed_on: parseDateField("installed_on"),
          commissioned_on: parseDateField("commissioned_on"),
          expected_replacement_date: parseDateField("expected_replacement_date"),
          status, condition, notes: (row.notes ?? "").trim(),
        };
      });
      const result = await client.from("equipment_assets").insert(payload);
      if (result.error) throw result.error;
      await client.from("equipment_activity_log").insert({
        clinic_id: clinicId, equipment_id: null, action: "ASSET_BULK_IMPORTED",
        details: { row_count: payload.length, asset_codes: payload.map((asset) => asset.asset_code), source: file.name },
      });
      setMessage(rows.length + " equipment record(s) imported. Review the inventory after refresh.");
      await load(client);
    } catch (cause) {
      setError(errorMessage(cause, "CSV import failed."));
    } finally {
      setImporting(false);
    }
  }

  function exportInventory() {
    const rows = assets.map((asset) => ({
      asset_code: asset.asset_code, name: asset.name, asset_tag: asset.asset_tag ?? "",
      manufacturer: asset.manufacturer, model: asset.model, serial_number: asset.serial_number,
      category: categories.find((item) => item.id === asset.category_id)?.name ?? "",
      location: locations.find((item) => item.id === asset.location_id)?.name ?? "",
      floor: asset.floor ?? "", room: asset.room ?? "", workstation: asset.workstation ?? "",
      department: asset.department ?? "", supplier_name: asset.supplier_name ?? "",
      invoice_number: asset.invoice_number ?? "", purchase_date: asset.purchase_date ?? "",
      purchase_cost: asset.purchase_cost ?? "", installed_on: asset.installed_on ?? "",
      commissioned_on: asset.commissioned_on ?? "", expected_replacement_date: asset.expected_replacement_date ?? "",
      status: asset.status, condition: asset.condition ?? "UNKNOWN", notes: asset.notes,
    }));
    const csv = serializeCsv(rows);
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "silver-oak-equipment-inventory.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function addEquipmentMaster(event: FormEvent<HTMLFormElement>, table: "equipment_categories" | "equipment_locations", name: string, reset: () => void) {
    event.preventDefault();
    if (!client || !clinicId || (userRole !== "owner" && userRole !== "admin")) return;
    if (!name.trim()) return;
    setBusy(true); setError(""); setMessage("");
    const result = await client.from(table).insert({ clinic_id: clinicId, name: name.trim() });
    if (result.error) setError(result.error.message);
    else {
      reset();
      setMessage(table === "equipment_categories" ? "Equipment category added." : "Equipment location added.");
      await load(client);
    }
    setBusy(false);
  }

  async function archiveAsset(asset: EquipmentAsset) {
    if (!client || !window.confirm("Archive " + asset.name + "? It will disappear from the active inventory, while its service and audit history are retained.")) return;
    setBusy(true); setError(""); setMessage("");
    const result = await client.from("equipment_assets").update({
      status: "RETIRED", retired_on: new Date().toISOString().slice(0, 10),
      deleted_at: new Date().toISOString(),
    }).eq("id", asset.id);
    if (result.error) {
      setError(result.error.message);
    } else {
      await client.from("equipment_activity_log").insert({
        clinic_id: asset.clinic_id, equipment_id: asset.id,
        action: "ASSET_ARCHIVED", details: { asset_code: asset.asset_code, name: asset.name },
      });
      setSelected(null); setMessage("Equipment archived. Historical records are retained.");
      await load(client);
    }
    setBusy(false);
  }

  async function updateStatus(asset: EquipmentAsset, status: EquipmentStatus) {
    if (!client) return;
    setBusy(true); setError(""); setMessage("");
    const result = await client.from("equipment_assets").update({ status }).eq("id", asset.id).select().single();
    if (result.error) setError(result.error.message);
    else {
      await client.from("equipment_activity_log").insert({
        clinic_id: asset.clinic_id, equipment_id: asset.id,
        action: "STATUS_CHANGED", details: { from: asset.status, to: status },
      });
      setMessage("Equipment status updated."); await load(client);
    }
    setBusy(false);
  }

  if (!userEmail) {
    return <main className="equipment-auth">
      <section className="equipment-auth-card">
        <span className="equipment-kicker">SILVER OAK DENTISTRY · PRIVATE WORKSPACE</span>
        <div className="equipment-brand-mark" aria-hidden="true">SO</div>
        <h1>Equipment, accounted for.</h1>
        <p>Sign in with your clinic account to access the equipment registry and asset records.</p>
        <form onSubmit={signIn}>
          <label htmlFor="equipment-email">Email address</label>
          <input id="equipment-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="equipment-password">Password</label>
          <input id="equipment-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <p className="equipment-error" role="alert">{error}</p>}
          <button className="equipment-primary" disabled={busy || !client}>{busy ? "Connecting…" : "Sign in securely"}</button>
        </form>
        <small>Access is protected by clinic authentication and database row-level security.</small>
      </section>
    </main>;
  }

  return <main className="equipment-shell">
    <header className="equipment-topbar">
      <a className="equipment-wordmark" href="./" ><span>SO</span><b>Silver Oak <small>DENTISTRY</small></b></a>
      <div className="equipment-top-actions"><span className="equipment-secure">Private clinic workspace</span><span>{userEmail}</span><a className="equipment-backlink" href="./prescription-runtime.html">Prescription desk</a><a className="equipment-backlink" href="./attendance.html">Attendance</a><button type="button" onClick={() => void client?.auth.signOut()}>Sign out</button></div>
    </header>
    <div className="equipment-content">
      <div className="equipment-heading">
        <div><span className="equipment-kicker">SILVER OAK · EQUIPMENT MANAGEMENT</span><h1>Equipment &amp; assets</h1><p>Monitor clinic equipment, maintenance and service readiness in one place.</p></div>
        <div className="equipment-heading-actions">
          <button type="button" className="equipment-quiet" onClick={() => { setShowScanner(true); setScanError(""); }}><EquipmentIcon name="scan" />Scan QR</button>
          {workspaceView === "registry" && (userRole === "owner" || userRole === "admin") && <>
            <label className="equipment-quiet equipment-import-label">{importing ? "Importing…" : "Import CSV"}<input type="file" accept=".csv,text/csv" disabled={importing} onChange={(event) => void importAssetsCsv(event)} /></label>
            <button type="button" className="equipment-quiet" onClick={exportInventory}>Export CSV</button>
          </>}
          {workspaceView === "registry" && (userRole === "owner" || userRole === "admin") && <button className="equipment-primary equipment-add" onClick={() => { setWorkspaceView("registry"); openCreate(); }}><EquipmentIcon name="plus" />Register equipment</button>}
        </div>
      </div>
      <nav className="equipment-main-nav" aria-label="Equipment workspace">
        <button type="button" className={workspaceView === "overview" ? "is-active" : ""} aria-current={workspaceView === "overview" ? "page" : undefined} onClick={() => setWorkspaceView("overview")}><EquipmentIcon name="chart-column" />Overview</button>
        <button type="button" className={workspaceView === "registry" ? "is-active" : ""} aria-current={workspaceView === "registry" ? "page" : undefined} onClick={() => setWorkspaceView("registry")}><EquipmentIcon name="package" />Equipment registry <span>{assets.length}</span></button>
      </nav>
      {error && <div className="equipment-error equipment-error-with-action equipment-global-feedback" role="alert"><span>{error}</span><button type="button" className="equipment-quiet" onClick={() => client && void load(client)}>Try again</button></div>}
      {message && <p className="equipment-success equipment-global-feedback" role="status">{message}</p>}
      {workspaceView === "registry" && <>
      <section className="equipment-metrics" aria-label="Equipment summary">
        <article><span>Total assets</span><strong>{assets.length}</strong><small>Registered equipment</small></article>
        <article><span>In service</span><strong>{count("ACTIVE")}</strong><small>Available for clinical use</small></article>
        <article><span>Out of service</span><strong>{count("OUT_OF_SERVICE")}</strong><small>Requires attention</small></article>
        <article><span>Under maintenance</span><strong>{count("UNDER_MAINTENANCE")}</strong><small>Service in progress</small></article>
      </section>
      <section className="equipment-panel">
        <div className="equipment-panel-heading"><div><h2>All equipment</h2><p>{query.trim() ? `Showing ${visibleAssets.length} matching ${visibleAssets.length === 1 ? "asset" : "assets"} out of ${assets.length}.` : "Search by equipment name, category, asset ID, model or serial number."}</p></div><button type="button" className="equipment-quiet" onClick={() => client && void load(client)}><EquipmentIcon name="history" />Refresh</button></div>
        <div className="equipment-filters equipment-filters-expanded">
          <div className="equipment-search-control">
            <div className="equipment-search">
              <EquipmentIcon name="search" />
              <input type="search" aria-label="Search equipment" aria-describedby="equipment-search-hint" placeholder="Search equipment, category, ID or model…" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
              {query && <button type="button" className="equipment-search-clear" aria-label="Clear equipment search" onClick={() => setQuery("")}>×</button>}
            </div>
            <small className="equipment-search-hint" id="equipment-search-hint">Understands terms like xray, X-ray, radiography, OPG and autoclave.</small>
          </div>
          <select aria-label="Filter by equipment status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">All statuses</option><option value="ACTIVE">In service</option><option value="OUT_OF_SERVICE">Out of service</option><option value="UNDER_MAINTENANCE">Under maintenance</option><option value="RETIRED">Retired</option></select>
          <select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="ALL">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select aria-label="Filter by location" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)}><option value="ALL">All locations</option>{locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select aria-label="Sort equipment" value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="name">Sort: Name</option><option value="asset_code">Sort: Asset ID</option><option value="purchase_date">Sort: Newest purchase</option></select>
          <button type="button" className="equipment-quiet equipment-clear-filters" onClick={() => { setQuery(""); setStatusFilter("ALL"); setCategoryFilter("ALL"); setLocationFilter("ALL"); setSortBy("name"); }}>Clear filters</button>
        </div>
        {busy && <div className="equipment-registry-skeleton" role="status" aria-label="Loading equipment records"><span /><span /><span /></div>}
        {!busy && visibleAssets.length === 0 && <div className="equipment-empty"><span className="equipment-empty-icon" aria-hidden="true"><EquipmentIcon name="package" size={30} /></span><h3>{assets.length ? "No matching equipment" : "Your equipment register starts here"}</h3><p>{assets.length ? "Try another search or status filter." : "Register your first asset to start tracking its service life, location and maintenance history."}</p>{!assets.length && <button className="equipment-primary" onClick={openCreate}>Register first asset</button>}</div>}
        {visibleAssets.length > 0 && <div className="equipment-table-wrap"><table className="equipment-table"><thead><tr><th>Equipment</th><th>Asset ID</th><th>Category</th><th>Location</th><th>Condition</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visibleAssets.map((asset) => <tr key={asset.id}><td data-label="Equipment"><button className="equipment-name-link" onClick={() => { setSelected(asset.id); setShowForm(false); }}><EquipmentIcon name={equipmentCategoryIcon(categories.find((item) => item.id === asset.category_id)?.name ?? "")} />{asset.name}</button><small>{asset.serial_number || "Serial number not recorded"}</small></td><td data-label="Asset ID">{asset.asset_code}</td><td data-label="Category">{categories.find((item) => item.id === asset.category_id)?.name ?? "Not assigned"}</td><td data-label="Location">{locations.find((item) => item.id === asset.location_id)?.name ?? "Not assigned"}</td><td data-label="Condition">{(asset.condition || "UNKNOWN").toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}</td><td data-label="Status"><span className={"equipment-status status-" + asset.status.toLowerCase()}>{statusLabels[asset.status]}</span></td><td data-label="Actions">{(userRole === "owner" || userRole === "admin") && <button className="equipment-quiet" onClick={() => openEdit(asset)}>Edit</button>}</td></tr>)}</tbody></table></div>}
      </section>
      {(userRole === "owner" || userRole === "admin") && <section className="equipment-master-data">
        <div><span className="equipment-kicker">INVENTORY CONFIGURATION</span><h2>Categories &amp; locations</h2><p>Maintain the clinic-specific values used by inventory filters and CSV imports.</p></div>
        <div className="equipment-master-forms">
          <form onSubmit={(event) => void addEquipmentMaster(event,"equipment_categories",newCategoryName,() => setNewCategoryName(""))}>
            <label>Equipment category<input required maxLength={100} value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} placeholder="e.g. Sterilization" /></label>
            <button className="equipment-primary" disabled={busy || !newCategoryName.trim()}>Add category</button>
          </form>
          <form onSubmit={(event) => void addEquipmentMaster(event,"equipment_locations",newLocationName,() => setNewLocationName(""))}>
            <label>Equipment location<input required maxLength={100} value={newLocationName} onChange={(event) => setNewLocationName(event.target.value)} placeholder="e.g. Surgery Room 1" /></label>
            <button className="equipment-primary" disabled={busy || !newLocationName.trim()}>Add location</button>
          </form>
        </div>
        <div className="equipment-master-list"><span>{categories.length} categories</span><span>{locations.length} locations</span></div>
      </section>}
      </>}
      {client && workspaceView === "overview" && <EquipmentOperations client={client} assets={assets} onRefreshAssets={() => load(client)} onRegisterEquipment={() => { setWorkspaceView("registry"); openCreate(); }} onBrowseEquipment={browseEquipment} />}
      {activeAsset && <div className="equipment-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="equipment-drawer" role="dialog" aria-modal="true" aria-labelledby="equipment-detail-title"><button className="equipment-close" onClick={() => setSelected(null)} aria-label="Close equipment details">×</button><span className="equipment-kicker">EQUIPMENT 360 · ASSET PROFILE</span><h2 id="equipment-detail-title">{activeAsset.name}</h2><p className="equipment-asset-code">{activeAsset.asset_code}</p><div className="equipment-profile-identity"><span>{[activeAsset.manufacturer, activeAsset.model].filter(Boolean).join(" · ") || "Manufacturer details not recorded"}</span><span>{locations.find((item) => item.id === activeAsset.location_id)?.name ?? "Location not assigned"}</span><span>{(activeAsset.condition || "UNKNOWN").replaceAll("_", " ")}</span></div>{qrDataUrl && <div className="equipment-qr-label"><div><span className="equipment-kicker">SILVER OAK DENTISTRY</span><h3>{activeAsset.name}</h3><b>{activeAsset.asset_code}</b><small>Scan after signing in to open this equipment profile.</small></div><img src={qrDataUrl} alt={"QR code for " + activeAsset.name} /><button type="button" className="equipment-quiet" onClick={() => window.print()}>Print QR label</button></div>}<span className={"equipment-status status-" + activeAsset.status.toLowerCase()}>{statusLabels[activeAsset.status]}</span>
      <nav className="equipment-profile-tabs" aria-label="Equipment 360 sections">
        {([["overview","Overview","chart-column"],["maintenance","Maintenance","calendar-check"],["service","Breakdowns","wrench"],["assurance","Warranty & calibration","shield-check"],["documents","Documents","clipboard-check"],["costs","Costs","gauge"],["activity","Activity","activity"]] as [EquipmentProfileTab,string,import("./EquipmentIcon").EquipmentIconName][]).map(([value,title,icon]) => <button key={value} type="button" className={profileTab===value?"is-active":""} aria-current={profileTab===value?"page":undefined} onClick={() => setProfileTab(value)}><EquipmentIcon name={icon} />{title}</button>)}
      </nav>
      {profileTab === "overview" && <><dl className="equipment-details"><div><dt>Manufacturer</dt><dd>{activeAsset.manufacturer || "Not recorded"}</dd></div><div><dt>Model</dt><dd>{activeAsset.model || "Not recorded"}</dd></div><div><dt>Serial number</dt><dd>{activeAsset.serial_number || "Not recorded"}</dd></div><div><dt>Asset tag</dt><dd>{activeAsset.asset_tag || "Not recorded"}</dd></div><div><dt>Condition</dt><dd>{activeAsset.condition || "Not recorded"}</dd></div><div><dt>Room / floor</dt><dd>{[activeAsset.room, activeAsset.floor].filter(Boolean).join(" · ") || "Not assigned"}</dd></div><div><dt>Workstation</dt><dd>{activeAsset.workstation || "Not assigned"}</dd></div><div><dt>Department</dt><dd>{activeAsset.department || "Not assigned"}</dd></div><div><dt>Supplier</dt><dd>{activeAsset.supplier_name || "Not recorded"}</dd></div><div><dt>Invoice reference</dt><dd>{activeAsset.invoice_number || "Not recorded"}</dd></div><div><dt>Installed on</dt><dd>{activeAsset.installed_on || "Not recorded"}</dd></div><div><dt>Installation technician</dt><dd>{activeAsset.installation_technician || "Not recorded"}</dd></div><div><dt>Expected replacement</dt><dd>{activeAsset.expected_replacement_date || "Not recorded"}</dd></div><div><dt>Location</dt><dd>{locations.find((item) => item.id === activeAsset.location_id)?.name ?? "Not assigned"}</dd></div><div><dt>Category</dt><dd>{categories.find((item) => item.id === activeAsset.category_id)?.name ?? "Not assigned"}</dd></div><div><dt>Purchase cost</dt><dd>{money(activeAsset.purchase_cost)}</dd></div><div><dt>Purchase date</dt><dd>{activeAsset.purchase_date || "Not recorded"}</dd></div><div><dt>Commissioned</dt><dd>{activeAsset.commissioned_on || "Not recorded"}</dd></div></dl>{activeAsset.description && <div className="equipment-notes"><b>Description</b><p>{activeAsset.description}</p></div>}{activeAsset.notes && <div className="equipment-notes"><b>Notes</b><p>{activeAsset.notes}</p></div>}</>}

      {profileTab === "maintenance" && <div className="equipment-profile-list"><h3>Maintenance history</h3>{profileData.workOrders.map((row) => <article key={String(row.id)}><div><b>{String(row.title ?? "Work order")}</b><small>{String(row.work_order_code ?? "")} · {String(row.work_type ?? "")} · {dateLabel(String(row.scheduled_at ?? ""))}</small></div><span className={"equipment-status status-" + String(row.status ?? "").toLowerCase()}>{String(row.status ?? "")}</span></article>)}{profileData.workOrders.length===0 && <p className="equipment-muted">No work orders recorded for this asset.</p>}</div>}

      {profileTab === "service" && <div className="equipment-profile-list"><h3>Breakdown and service history</h3>{profileData.incidents.map((row) => <article key={String(row.id)}><div><b>{String(row.ticket_code ?? "Breakdown")}</b><small>{String(row.description ?? "")} · {dateLabel(String(row.discovered_at ?? ""))}</small></div><span className={"equipment-status status-" + String(row.severity ?? "").toLowerCase()}>{String(row.status ?? "")}</span></article>)}{profileData.incidents.length===0 && <p className="equipment-muted">No breakdown incidents recorded for this asset.</p>}</div>}

      {profileTab === "assurance" && <div className="equipment-profile-list"><h3>Warranty and calibration</h3>{profileData.warranties.map((row) => <article key={String(row.id)}><div><b>Warranty · {String(row.provider ?? "")}</b><small>{String(row.warranty_type ?? "")} · ends {dateLabel(String(row.ends_on ?? ""))}</small></div><span className="equipment-status">{new Date(String(row.ends_on)).getTime()<Date.now()?"Expired":"Recorded"}</span></article>)}{profileData.calibrations.map((row) => <article key={String(row.id)}><div><b>{String(row.calibration_type ?? "Calibration")}</b><small>{String(row.provider ?? "")} · due {dateLabel(String(row.due_at ?? ""))} · {String(row.certificate_number ?? "")}</small></div><span className="equipment-status">{String(row.approval_status ?? row.result ?? "PENDING")}</span></article>)}{profileData.warranties.length+profileData.calibrations.length===0 && <p className="equipment-muted">No warranty, calibration or inspection records.</p>}</div>}

      {profileTab === "documents" && <div className="equipment-documents"><div><b>Equipment documents</b><p>Private files are stored under this clinic's authenticated storage path. Signed links expire after 60 seconds.</p></div>{(userRole === "owner" || userRole === "admin") && <div className="equipment-document-upload"><select aria-label="Document type" value={documentType} onChange={(event) => setDocumentType(event.target.value)}><option value="PHOTO">Photo</option><option value="INVOICE">Invoice</option><option value="MANUAL">Manual</option><option value="INSTALLATION_CERTIFICATE">Installation certificate</option><option value="WARRANTY">Warranty</option><option value="CALIBRATION">Calibration certificate</option><option value="SERVICE_REPORT">Service report</option><option value="OTHER">Other</option></select><input aria-label="Document title" placeholder="Document title (optional)" value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} /><label className="equipment-quiet equipment-import-label">＋ Upload document<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => void uploadEquipmentDocument(event)} /></label></div>}{assetDocuments.length ? assetDocuments.map((document) => <div className="equipment-document-row" key={String(document.id)}><div><b>{String(document.title ?? "Equipment document")}</b><small>{String(document.document_type ?? "OTHER")} · {new Date(String(document.created_at)).toLocaleDateString("en-IN")} · {Math.round(Number(document.file_size_bytes ?? 0) / 1024)} KB</small></div>{signedDocumentUrls[String(document.id)] ? <a className="equipment-quiet equipment-document-link" href={signedDocumentUrls[String(document.id)]} target="_blank" rel="noopener noreferrer">Open secure link</a> : <button type="button" className="equipment-quiet" onClick={() => void openEquipmentDocument(document)}>Get secure link</button>}</div>) : <p className="equipment-muted">No documents uploaded for this asset.</p>}</div>}

      {profileTab === "costs" && <div className="equipment-profile-list"><h3>Asset costs</h3><div className="equipment-profile-total">{money(profileData.expenses.reduce((sum,row)=>sum+Number(row.amount ?? 0),0))}</div>{profileData.expenses.map((row) => <article key={String(row.id)}><div><b>{String(row.expense_type ?? "Expense")}</b><small>{dateLabel(String(row.incurred_on ?? ""))} · {String(row.invoice_reference ?? "")}</small></div><strong>{money(Number(row.amount ?? 0))}</strong></article>)}{profileData.expenses.length===0 && <p className="equipment-muted">No asset expenses recorded.</p>}</div>}

      {profileTab === "activity" && <div className="equipment-profile-list"><h3>Asset activity log</h3>{profileData.activity.map((row) => <article key={String(row.id)}><div><b>{String(row.action ?? "Activity").replaceAll("_"," ")}</b><small>{dateLabel(String(row.occurred_at ?? ""))} · {describeDetails(row.details)}</small></div></article>)}{profileData.activity.length===0 && <p className="equipment-muted">No asset activity recorded.</p>}</div>}
<div className="equipment-drawer-actions">{(userRole === "owner" || userRole === "admin") && <button className="equipment-primary" onClick={() => openEdit(activeAsset)}>Edit equipment</button>}{(userRole === "owner" || userRole === "admin") && activeAsset.status !== "OUT_OF_SERVICE" && activeAsset.status !== "RETIRED" && <button className="equipment-danger" onClick={() => void updateStatus(activeAsset, "OUT_OF_SERVICE")}>Mark out of service</button>}{(userRole === "owner" || userRole === "admin") && <button className="equipment-quiet" onClick={() => void archiveAsset(activeAsset)}>Archive equipment</button>}{activeAsset.status === "OUT_OF_SERVICE" && <span className="equipment-safety-note">This asset can only return to service through the owner approval workflow in Breakdowns, after all incident tickets are resolved and verification is documented.</span>}</div><p className="equipment-safety-note">Only restore equipment to service after the appropriate inspection and authorized approval.</p></section></div>}
      {showScanner && <div className="equipment-overlay equipment-scanner-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowScanner(false); }}><section className="equipment-drawer equipment-scanner-drawer" role="dialog" aria-modal="true" aria-labelledby="equipment-scanner-title"><button className="equipment-close" onClick={() => setShowScanner(false)} aria-label="Close QR scanner">×</button><span className="equipment-kicker">ASSET LOOKUP</span><h2 id="equipment-scanner-title">Scan equipment QR</h2><p>QR labels contain only an equipment URL and asset identifier. The profile still requires clinic authentication.</p><video ref={scannerVideoRef} className="equipment-scanner-video" muted playsInline /><label className="equipment-form-label">Or paste an equipment QR URL / asset ID<input value={scanValue} onChange={(event) => setScanValue(event.target.value)} placeholder="Equipment link or asset UUID" /></label><button type="button" className="equipment-primary" disabled={!scanValue.trim()} onClick={() => openScannedAsset(scanValue)}>Open equipment</button>{scanError && <p className="equipment-error" role="alert">{scanError}</p>}</section></div>}
      {showForm && <div className="equipment-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}><section className="equipment-drawer equipment-form-drawer" role="dialog" aria-modal="true" aria-labelledby="equipment-form-title"><button className="equipment-close" onClick={() => setShowForm(false)} aria-label="Close equipment form">×</button><span className="equipment-kicker">ASSET REGISTER</span><h2 id="equipment-form-title">{editingId ? "Update equipment" : "Register equipment"}</h2><p>Use a stable asset ID that is unique within this clinic.</p><form onSubmit={saveAsset} className="equipment-form">
            <div className="equipment-form-group-heading"><h3>Basic information</h3><p>Give the equipment a clear name and unique clinic asset ID.</p></div>
            <label>Asset ID *<input required maxLength={40} value={draft.asset_code} onChange={(e) => setDraft({ ...draft, asset_code: e.target.value })} placeholder="e.g. SO-AUT-001" /></label>
            <label>Equipment name *<input required maxLength={160} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Class B autoclave" /></label>
            <label>Asset tag<input maxLength={60} value={draft.asset_tag} onChange={(e) => setDraft({ ...draft, asset_tag: e.target.value })} /></label>
            <label>Description<textarea rows={2} maxLength={1000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
            <div className="equipment-form-group-heading"><h3>Location &amp; placement</h3><p>Choose where the equipment is used in the clinic.</p></div>
            <div className="equipment-form-grid">
              <label>Category<select aria-label="Asset category" value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}><option value="">Select category</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label>Location<select aria-label="Asset location" value={draft.location_id} onChange={(e) => setDraft({ ...draft, location_id: e.target.value })}><option value="">Select location</option>{locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            </div>
            <div className="equipment-form-group-heading"><h3>Manufacturer details</h3><p>Record model and serial information for identification and service.</p></div>
            <div className="equipment-form-grid">
              <label>Manufacturer<input maxLength={120} value={draft.manufacturer} onChange={(e) => setDraft({ ...draft, manufacturer: e.target.value })} /></label>
              <label>Model<input maxLength={120} value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} /></label>
            </div>
            <div className="equipment-form-grid">
              <label>Serial number<input maxLength={120} value={draft.serial_number} onChange={(e) => setDraft({ ...draft, serial_number: e.target.value })} /></label>
              <label>Condition<select value={draft.condition} onChange={(e) => setDraft({ ...draft, condition: e.target.value as EquipmentDraft["condition"] })}><option>UNKNOWN</option><option>EXCELLENT</option><option>GOOD</option><option>FAIR</option><option>POOR</option></select></label>
            </div>
            <div className="equipment-form-grid">
              <label>Floor<input value={draft.floor} onChange={(e) => setDraft({ ...draft, floor: e.target.value })} /></label>
              <label>Room<input value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} /></label>
            </div>
            <div className="equipment-form-grid">
              <label>Workstation / chair<input value={draft.workstation} onChange={(e) => setDraft({ ...draft, workstation: e.target.value })} /></label>
              <label>Department<input value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })} /></label>
            </div>
            <div className="equipment-form-group-heading"><h3>Procurement</h3><p>Keep supplier, invoice and purchase details together.</p></div>
            <div className="equipment-form-grid">
              <label>Supplier<input value={draft.supplier_name} onChange={(e) => setDraft({ ...draft, supplier_name: e.target.value })} /></label>
              <label>Invoice number<input value={draft.invoice_number} onChange={(e) => setDraft({ ...draft, invoice_number: e.target.value })} /></label>
            </div>
            <div className="equipment-form-grid">
              <label>Purchase date<input type="date" value={draft.purchase_date} onChange={(e) => setDraft({ ...draft, purchase_date: e.target.value })} /></label>
              <label>Purchase cost (INR)<input type="number" min="0" step="0.01" value={draft.purchase_cost} onChange={(e) => setDraft({ ...draft, purchase_cost: e.target.value })} /></label>
            </div>
            <div className="equipment-form-group-heading"><h3>Installation &amp; lifecycle</h3><p>Capture installation, commissioning and expected replacement information.</p></div>
            <div className="equipment-form-grid">
              <label>Installed on<input type="date" value={draft.installed_on} onChange={(e) => setDraft({ ...draft, installed_on: e.target.value })} /></label>
              <label>Installation technician<input value={draft.installation_technician} onChange={(e) => setDraft({ ...draft, installation_technician: e.target.value })} /></label>
            </div>
            <div className="equipment-form-grid">
              <label>Commissioned on<input type="date" value={draft.commissioned_on} onChange={(e) => setDraft({ ...draft, commissioned_on: e.target.value })} /></label>
              <label>Expected replacement<input type="date" value={draft.expected_replacement_date} onChange={(e) => setDraft({ ...draft, expected_replacement_date: e.target.value })} /></label>
            </div>
            <div className="equipment-form-grid">
              <label>Retired on<input type="date" value={draft.retired_on} onChange={(e) => setDraft({ ...draft, retired_on: e.target.value })} /></label>
              <label>Status<select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as EquipmentStatus })}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            </div>
            <label>Notes<textarea rows={3} maxLength={4000} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></label>
            {error && <p className="equipment-error" role="alert">{error}</p>}
            <button className="equipment-primary" disabled={busy}>{busy ? "Saving…" : editingId ? "Save equipment" : "Register equipment"}</button>
          </form></section></div>}
    </div>
    <footer className="equipment-footer"><span>Silver Oak Dentistry · Equipment workspace</span><span>Clinic data is protected by authenticated access and row-level security.</span></footer>
  </main>;
}
