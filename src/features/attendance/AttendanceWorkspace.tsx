import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import KioskClock from "./KioskClock";
import "./attendance.css";
import "./attendance-refinement.css";

type Employee = { id: string; full_name: string; role: string; active: boolean; created_at?: string };
type Session = { id: string; employee_id: string; work_date: string; check_in_at: string; check_out_at: string | null; check_in_source: string; check_out_source: string | null };
type Leave = { id: string; employee_id: string; starts_on: string; ends_on: string; leave_type: string; duration: string; reason: string; status: string; review_note: string };
type Kiosk = { id: string; label: string; created_at: string; revoked_at: string | null };
type AttendanceSettings = { start_time: string; end_time: string; grace_minutes: number; timezone: string };
type CorrectionDraft = { session: Session | null; employeeId: string; employeeName: string; checkIn: string; checkOut: string; reason: string };
type DbResult<T> = { data: T | null; error: Error | null };
type Query = PromiseLike<DbResult<unknown>> & {
  select: (columns?: string) => Query; eq: (column: string, value: string | boolean) => Query;
  gte: (column: string, value: string) => Query; lte: (column: string, value: string) => Query; is: (column: string, value: null) => Query;
  order: (column: string, options?: { ascending?: boolean }) => Query; maybeSingle: () => Promise<DbResult<unknown>>;
};
type AttendanceClient = {
  auth: {
    getSession: () => Promise<{ data: { session: { user: { id: string; email?: string } } | null }; error: Error | null }>;
    signInWithPassword: (credentials: { email: string; password: string }) => Promise<{ error: Error | null }>;
    signOut: () => Promise<{ error: Error | null }>;
    onAuthStateChange: (callback: (event: string, session: { user: { id: string; email?: string } } | null) => void) => { data: { subscription: { unsubscribe: () => void } } };
  };
  from: (table: string) => Query;
  rpc: (name: string, args?: Record<string, unknown>) => Promise<DbResult<unknown>>;
};
const KIOSK_KEY = "silveroak.attendance.kiosk-token";
const PENDING_KEY = "silveroak.attendance.pending-action";
const PENDING_MS = 2 * 60 * 1000;
// A retry after a lost response must reuse the request ID, or the server reads it as a second tap (check-in becomes check-out).
const requestIdFor = (employeeId: string) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null") as { employeeId: string; id: string; at: number } | null;
    if (saved && saved.employeeId === employeeId && Date.now() - saved.at < PENDING_MS) return saved.id;
  } catch { /* fall through to a new ID */ }
  const id = crypto.randomUUID();
  try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ employeeId, id, at: Date.now() })); } catch { /* storage is optional */ }
  return id;
};
const clearPendingRequest = () => { try { sessionStorage.removeItem(PENDING_KEY); } catch { /* storage is optional */ } };
const initialSettings: AttendanceSettings = { start_time: "10:30", end_time: "19:00", grace_minutes: 10, timezone: "Asia/Kolkata" };
const todayIn = (timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const timeIn = (value: string, timezone: string) => new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
const dateLabel = (value: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value + "T12:00:00+05:30"));
const timeLabel = (value: string | null, timezone: string) => value ? timeIn(value, timezone) : "—";
const monthLastDay = (month: string) => { const [year, mon] = month.split("-").map(Number); return `${month}-${String(new Date(year, mon, 0).getDate()).padStart(2, "0")}`; };
const localDateTimeValue = (value: string) => { const date = new Date(value); const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return adjusted.toISOString().slice(0, 16); };
const hoursLabel = (sessions: Session[], employeeId: string, date?: string) => {
  const ms = sessions.filter(s => s.employee_id === employeeId && (!date || s.work_date === date || (!s.check_out_at && date === todayIn("Asia/Kolkata"))))
    .reduce((sum, s) => sum + Math.max(0, new Date(s.check_out_at || Date.now()).getTime() - new Date(s.check_in_at).getTime()), 0);
  const minutes = Math.floor(ms / 60000);
  return minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "—";
};
const late = (session: Session, settings: AttendanceSettings) => {
  const [h, m] = timeIn(session.check_in_at, settings.timezone).split(":").map(Number);
  const [sh, sm] = settings.start_time.split(":").map(Number);
  const [eh, em] = settings.end_time.split(":").map(Number);
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  let actualTotal = h * 60 + m;
  if (endTotal <= startTotal && actualTotal < endTotal) actualTotal += 1440;
  if (endTotal <= startTotal && actualTotal < startTotal) return false;
  return actualTotal > startTotal + settings.grace_minutes;
};
const previousDate = (date: string) => new Date(Date.parse(date + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
const prettyType = (type: string) => ({ CASUAL: "Casual", SICK: "Sick", PERSONAL: "Personal", OTHER: "Other" }[type] || type);
const callRpc = async <T,>(db: AttendanceClient, name: string, args?: Record<string, unknown>) => {
  const result = await db.rpc(name, args);
  if (result.error) throw result.error;
  return result.data as T;
};

const errorMessage = (cause: unknown, fallback: string) => {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  if (cause && typeof cause === "object" && "message" in cause) {
    const message = (cause as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
};

function Icon({ name }: { name: "clock" | "users" | "calendar" | "check" | "settings" | "shield" | "logout" | "plus" | "arrow" }) {
  const symbols = {
    clock: "calendar-clock", users: "users", calendar: "calendar-check",
    check: "circle-check", settings: "settings", shield: "shield-check",
    logout: "log-out", plus: "plus", arrow: "send",
  } as const;
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="att-icon" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><use href={"./icons.svg#" + symbols[name]} /></svg>;
}

export default function AttendanceWorkspace() {
  const kioskMode = new URLSearchParams(window.location.search).get("mode") === "kiosk";
  const [client, setClient] = useState<AttendanceClient | null>(null);
  const [sessionEmail, setSessionEmail] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [kiosks, setKiosks] = useState<Kiosk[]>([]);
  const [settings, setSettings] = useState<AttendanceSettings>(initialSettings);
  const [tab, setTab] = useState<"overview" | "team" | "leave" | "calendar" | "settings">("overview");
  const [month, setMonth] = useState(todayIn("Asia/Kolkata").slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(todayIn("Asia/Kolkata"));
  const [employeeDraft, setEmployeeDraft] = useState({ id: "", full_name: "", role: "Team member", pin: "", active: true });
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [newKioskLink, setNewKioskLink] = useState("");
  const [newKioskLabel, setNewKioskLabel] = useState("");
  const [correction, setCorrection] = useState<CorrectionDraft | null>(null);
  const correctionReturnFocus = useRef<HTMLElement | null>(null);
  const openCorrection = (draft: CorrectionDraft) => {
    correctionReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCorrection(draft);
  };
  useEffect(() => {
    if (correction || !correctionReturnFocus.current) return;
    correctionReturnFocus.current.focus();
    correctionReturnFocus.current = null;
  }, [correction]);
  const [kioskToken, setKioskToken] = useState(() => {
    const setupToken = new URLSearchParams(window.location.hash.slice(1)).get("setup");
    if (setupToken && setupToken.length >= 32) {
      localStorage.setItem(KIOSK_KEY, setupToken);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      return setupToken;
    }
    return localStorage.getItem(KIOSK_KEY) || "";
  });
  const [kioskEmployees, setKioskEmployees] = useState<Employee[]>([]);
  const [kioskEmployeeId, setKioskEmployeeId] = useState("");
  const [kioskLoadFailed, setKioskLoadFailed] = useState(false);
  const [kioskPin, setKioskPin] = useState("");
  const [kioskMessage, setKioskMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [kioskLeave, setKioskLeave] = useState(false);
  const [leaveDraft, setLeaveDraft] = useState({ starts_on: "", ends_on: "", leave_type: "CASUAL", duration: "FULL_DAY", reason: "" });
  const [leavePin, setLeavePin] = useState("");
  const [leaveReviewNote, setLeaveReviewNote] = useState("");

  const loadOwnerData = useCallback(async (db: AttendanceClient) => {
    setBusy(true); setError("");
    try {
      const cid = await callRpc<string | null>(db, "attendance_owner_clinic");
      if (!cid) throw new Error("This account is not registered as the clinic owner.");
      const todayQuery = todayIn("Asia/Kolkata");
      const todayRangeStart = new Date(Date.parse(todayQuery + "T00:00:00+05:30") - 2 * 86400000).toISOString().slice(0, 10);
      const [employeeResult, sessionResult, currentSessionsResult, openSessionsResult, leaveResult, kioskResult, settingResult] = await Promise.all([
        db.from("clinic_employees").select("id,full_name,role,active,created_at").eq("clinic_id", cid).order("full_name"),
        db.from("clinic_attendance_sessions").select("id,employee_id,work_date,check_in_at,check_out_at,check_in_source,check_out_source").eq("clinic_id", cid).gte("work_date", month + "-01").lte("work_date", monthLastDay(month)).order("work_date", { ascending: false }),
        db.from("clinic_attendance_sessions").select("id,employee_id,work_date,check_in_at,check_out_at,check_in_source,check_out_source").eq("clinic_id", cid).gte("work_date", todayRangeStart).lte("work_date", todayQuery).order("work_date", { ascending: false }),
        db.from("clinic_attendance_sessions").select("id,employee_id,work_date,check_in_at,check_out_at,check_in_source,check_out_source").eq("clinic_id", cid).is("check_out_at", null).order("work_date", { ascending: false }),
        db.from("clinic_attendance_leave_requests").select("*").eq("clinic_id", cid).order("created_at", { ascending: false }),
        db.rpc("attendance_list_kiosks"),
        db.from("clinic_settings").select("settings").eq("clinic_id", cid).maybeSingle(),
      ]);
      for (const result of [employeeResult, sessionResult, currentSessionsResult, openSessionsResult, leaveResult, kioskResult, settingResult]) if (result.error) throw result.error;
      setEmployees((employeeResult.data || []) as Employee[]);
      const mergedSessions = [...((sessionResult.data || []) as Session[]), ...((currentSessionsResult.data || []) as Session[]), ...((openSessionsResult.data || []) as Session[])];
      setSessions(Array.from(new Map(mergedSessions.map(row => [row.id, row])).values()));
      setLeaves((leaveResult.data || []) as Leave[]);
      setKiosks((kioskResult.data || []) as Kiosk[]);
      const raw = (settingResult.data as { settings?: { attendance?: Partial<AttendanceSettings> } } | null)?.settings?.attendance;
      setSettings({ ...initialSettings, ...raw });
    } catch (cause) {
      setError(errorMessage(cause, "Unable to load attendance."));
    } finally { setBusy(false); }
  }, [month]);

  const loadOwnerDataRef = useRef(loadOwnerData);
  useEffect(() => { loadOwnerDataRef.current = loadOwnerData; }, [loadOwnerData]);

  const refreshKioskEmployees = useCallback(async (db: AttendanceClient, token: string) => {
    setKioskLoadFailed(false);
    try {
      const rows = await callRpc<Employee[]>(db, "attendance_kiosk_employees", { p_token: token });
      setKioskEmployees(rows || []);
      setKioskEmployeeId(current => rows?.some(e => e.id === current) ? current : "");
      setKioskMessage(null);
    } catch (cause) {
      const text = errorMessage(cause, "");
      if (/invalid or has been revoked/i.test(text)) {
        localStorage.removeItem(KIOSK_KEY); setKioskToken(""); setKioskEmployees([]);
        setKioskMessage({ ok: false, text });
      } else {
        setKioskLoadFailed(true);
      }
    }
  }, []);

  useEffect(() => {
    const config = window.SUPABASE_CONFIG;
    const supabaseFactory = window.supabase as unknown as { createClient: (url: string, key: string, options?: object) => AttendanceClient } | undefined;
    if (!config?.url || !config.anon || !supabaseFactory) {
      setError("Secure attendance storage is not configured. Check the private workspace configuration."); setAuthReady(true); return;
    }
    const db = supabaseFactory.createClient(config.url, config.anon, { auth: { persistSession: !kioskMode, autoRefreshToken: !kioskMode, detectSessionInUrl: !kioskMode } });
    setClient(db);
    let alive = true;
    const initialize = async () => {
      const { data, error: sessionError } = await db.auth.getSession();
      if (!alive) return;
      if (sessionError) setError(sessionError.message);
      if (data.session?.user) { setSessionEmail(data.session.user.email || ""); if (!kioskMode) void loadOwnerDataRef.current(db); }
      setAuthReady(true);
    };
    void initialize();
    const { data: auth } = db.auth.onAuthStateChange((_event, next) => {
      if (!alive) return;
      if (next?.user) { setSessionEmail(next.user.email || ""); if (!kioskMode) window.setTimeout(() => void loadOwnerDataRef.current(db), 0); }
      else { setSessionEmail(""); setEmployees([]); setSessions([]); setLeaves([]); }
    });
    return () => { alive = false; auth.subscription.unsubscribe(); };
  }, [kioskMode]);

  useEffect(() => { if (kioskMode && client && kioskToken) void refreshKioskEmployees(client, kioskToken); }, [kioskMode, client, kioskToken, refreshKioskEmployees]);
  useEffect(() => { if (!kioskMode && client && sessionEmail) void loadOwnerData(client); }, [month, client, sessionEmail, kioskMode, loadOwnerData]); // refresh month view

  const today = todayIn(settings.timezone);
  const activeEmployees = employees.filter(e => e.active);
  const openSessions = sessions.filter(s => !s.check_out_at);
  const todaysSessions = sessions.filter(s => s.work_date === today);
  const approvedToday = leaves.filter(l => l.status === "APPROVED" && l.starts_on <= today && l.ends_on >= today);
  const currentMinute = (() => { const [h,m] = timeIn(new Date().toISOString(), settings.timezone).split(":").map(Number); return h*60+m; })();
  const workingIds = new Set(openSessions.map(s => s.employee_id));
  const presentIds = new Set([...todaysSessions.map(s => s.employee_id), ...workingIds]);
  const onLeaveIds = new Set(approvedToday.map(l => l.employee_id).filter(id => !presentIds.has(id)));
  const yesterday = previousDate(today);
  const firstArrivals = [...sessions].sort((a, b) => a.check_in_at.localeCompare(b.check_in_at))
    .filter((s, i, all) => all.findIndex(o => o.employee_id === s.employee_id && o.work_date === s.work_date) === i);
  const lateSessions = firstArrivals.filter(s => late(s, settings) && (s.work_date === today || (!s.check_out_at && s.work_date === yesterday)));
  const [endHour,endMinute] = settings.end_time.split(":").map(Number);
  const [startH,startM] = settings.start_time.split(":").map(Number);
  const startTotal = startH*60+startM;
  const endTotal = endHour*60+endMinute;
  const overnightShift = endTotal <= startTotal;
  const graceCutoff = startTotal + settings.grace_minutes;
  const isPastGrace = overnightShift
    ? currentMinute >= graceCutoff || currentMinute < endTotal
    : currentMinute >= graceCutoff;
  const absentCount = activeEmployees.filter(e => !presentIds.has(e.id) && !onLeaveIds.has(e.id) && isPastGrace).length;

  const employeeStatus = (employee: Employee, date = today) => {
    const daySessions = sessions.filter(s => s.employee_id === employee.id && s.work_date === date);
    if (date === today && openSessions.some(s => s.employee_id === employee.id)) return "Working";
    if (daySessions.some(s => !s.check_out_at)) return "Working";
    if (daySessions.length) return "Checked out";
    if (leaves.some(l => l.employee_id === employee.id && l.status === "APPROVED" && l.starts_on <= date && l.ends_on >= date)) return "On leave";
    if (employee.created_at && date < employee.created_at.slice(0,10)) return "—";
    if (date < today) return "Absent";
    return date === today && isPastGrace ? "Absent" : "Not yet in";
  };

  const saveEmployee = async (event: FormEvent) => {
    event.preventDefault(); if (!client) return;
    setBusy(true); setError("");
    try {
      await callRpc<string>(client, "attendance_save_employee", {
        p_employee_id: employeeDraft.id || null, p_full_name: employeeDraft.full_name,
        p_role: employeeDraft.role, p_pin: employeeDraft.pin || null, p_active: employeeDraft.active,
      });
      setShowEmployeeForm(false); setEmployeeDraft({ id: "", full_name: "", role: "Team member", pin: "", active: true });
      await loadOwnerData(client);
    } catch (cause) { setError(errorMessage(cause, "Unable to save employee.")); }
    finally { setBusy(false); }
  };

  const createKiosk = async () => {
    if (!client) return;
    setBusy(true); setError("");
    try {
      const result = await callRpc<{ kiosk_id: string; token: string; label: string }>(client, "attendance_create_kiosk", { p_label: newKioskLabel || "Reception kiosk" });
      const setupUrl = new URL("attendance.html?mode=kiosk", window.location.href);
      setupUrl.hash = new URLSearchParams({ setup: result.token }).toString();
      setNewKioskLink(setupUrl.toString());
      setNewKioskLabel(""); await loadOwnerData(client);
    } catch (cause) { setError(errorMessage(cause, "Unable to create kiosk.")); }
    finally { setBusy(false); }
  };

  const saveCorrection = async (event: FormEvent) => {
    event.preventDefault(); if (!client || !correction) return;
    setBusy(true); setError("");
    try {
      if (correction.session) {
        await callRpc(client, "attendance_correct_session", {
          p_session_id: correction.session.id,
          p_check_in_at: new Date(correction.checkIn).toISOString(),
          p_check_out_at: correction.checkOut ? new Date(correction.checkOut).toISOString() : null,
          p_reason: correction.reason,
        });
      } else {
        await callRpc(client, "attendance_add_manual_session", {
          p_employee_id: correction.employeeId,
          p_check_in_at: new Date(correction.checkIn).toISOString(),
          p_check_out_at: correction.checkOut ? new Date(correction.checkOut).toISOString() : null,
          p_reason: correction.reason,
        });
      }
      setCorrection(null); await loadOwnerData(client);
    } catch (cause) { setError(errorMessage(cause, "Unable to correct attendance.")); }
    finally { setBusy(false); }
  };

  const reviewLeave = async (leaveId: string, decision: "APPROVED" | "REJECTED") => {
    if (!client) return;
    setBusy(true); setError("");
    try { await callRpc(client, "attendance_review_leave", { p_leave_id: leaveId, p_decision: decision, p_note: leaveReviewNote }); setLeaveReviewNote(""); await loadOwnerData(client); }
    catch (cause) { setError(errorMessage(cause, "Unable to review leave.")); }
    finally { setBusy(false); }
  };

  const submitAttendance = async (event: FormEvent) => {
    event.preventDefault();
    if (!client || !kioskToken || !kioskEmployeeId || !kioskPin || busy) return;
    setBusy(true); setKioskMessage(null);
    try {
      const result = await callRpc<{ ok: boolean; event?: string; employee?: string; timestamp?: string; message?: string }>(client, "attendance_kiosk_action", {
        p_token: kioskToken, p_employee_id: kioskEmployeeId, p_pin: kioskPin, p_request_id: requestIdFor(kioskEmployeeId),
      });
      setKioskPin("");
      if (!result.ok) setKioskMessage({ ok: false, text: result.message || "Could not record attendance." });
      else {
        clearPendingRequest();
        const time = result.timestamp ? timeIn(result.timestamp, settings.timezone) : "";
        setKioskMessage({ ok: true, text: `${result.employee} · ${result.event === "CHECK_IN" ? "Checked in" : "Checked out"} at ${time}` });
        setKioskEmployeeId(""); window.setTimeout(() => setKioskMessage(null), 7000);
      }
    } catch (cause) { setKioskPin(""); setKioskMessage({ ok: false, text: errorMessage(cause, "Attendance could not be recorded.") }); }
    finally { setBusy(false); }
  };

  const submitKioskLeave = async (event: FormEvent) => {
    event.preventDefault(); if (!client || !kioskEmployeeId || !leavePin) return;
    setBusy(true); setKioskMessage(null);
    try {
      const result = await callRpc<{ ok: boolean; message?: string }>(client, "attendance_kiosk_leave_request", {
        p_token: kioskToken, p_employee_id: kioskEmployeeId, p_pin: leavePin,
        p_starts_on: leaveDraft.starts_on, p_ends_on: leaveDraft.ends_on || leaveDraft.starts_on,
        p_leave_type: leaveDraft.leave_type, p_duration: leaveDraft.duration, p_reason: leaveDraft.reason,
      });
      setLeavePin("");
      if (!result.ok) { setKioskMessage({ ok: false, text: result.message || "Unable to submit leave request." }); return; }
      setKioskLeave(false); setLeaveDraft({ starts_on: "", ends_on: "", leave_type: "CASUAL", duration: "FULL_DAY", reason: "" });
      setKioskMessage({ ok: true, text: result.message || "Leave request sent to the clinic owner." });
    } catch (cause) { setKioskMessage({ ok: false, text: errorMessage(cause, "Unable to submit leave request.") }); }
    finally { setBusy(false); }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault(); if (!client) return;
    setBusy(true); setError("");
    try { await callRpc(client, "attendance_update_settings", { p_start_time: settings.start_time, p_end_time: settings.end_time, p_grace_minutes: settings.grace_minutes, p_timezone: settings.timezone }); await loadOwnerData(client); }
    catch (cause) { setError(errorMessage(cause, "Unable to save settings.")); }
    finally { setBusy(false); }
  };

  useEffect(() => { const now = todayIn("Asia/Kolkata"); setSelectedDate(now.startsWith(month) ? now : month + "-01"); }, [month]);

  const monthDays = useMemo(() => {
    const [year, mon] = month.split("-").map(Number);
    const first = new Date(year, mon - 1, 1);
    const count = new Date(year, mon, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  }, [month]);

  if (!authReady) return <main className="att-loading">Opening attendance workspace…</main>;

  if (kioskMode) {
    if (!client) return <main className="att-kiosk"><p>Attendance kiosk is unavailable. Check the secure workspace configuration.</p></main>;
    if (!kioskToken) return <main className="att-kiosk"><section className="att-kiosk-panel att-kiosk-unconnected"><img className="att-logo" src="./silver-oak-dentistry-logo.svg" alt="Silver Oak Dentistry" /><span className="att-kicker">STAFF ATTENDANCE</span><h1>Reception tablet not connected</h1><p>Ask the clinic owner to share the secure setup link, then open that link on this tablet. You only need to do this once.</p>{kioskMessage && <p role="alert" className="att-feedback error">{kioskMessage.text}</p>}</section></main>;
    return <main className="att-kiosk">
      <header className="att-kiosk-head"><div><img className="att-logo att-logo-kiosk" src="./silver-oak-dentistry-logo.svg" alt="Silver Oak Dentistry" /><span className="att-kicker">STAFF ATTENDANCE</span><h1>Welcome to work.</h1><p>Select your name and enter your personal PIN.</p></div><KioskClock timezone={settings.timezone} /><button className="att-text-button" type="button" onClick={() => { if (!confirm("Disconnect this tablet? The clinic owner will need to set it up again.")) return; localStorage.removeItem(KIOSK_KEY); setKioskToken(""); setKioskEmployees([]); }}>Disconnect tablet</button></header>
      <section className="att-kiosk-panel">
        {kioskLoadFailed ? <div role="alert"><p>Cannot reach the server. This tablet is still connected. Check the internet connection and try again.</p><button className="att-primary" type="button" onClick={() => void refreshKioskEmployees(client, kioskToken)}>Try again</button></div> : kioskEmployees.length === 0 ? <p>No active employees found. Ask the clinic owner to add employees.</p> : <form onSubmit={kioskLeave ? submitKioskLeave : submitAttendance}>
          <fieldset className="att-names"><legend>Your name</legend>{kioskEmployees.map(e => <label key={e.id}><input type="radio" name="kiosk-employee" value={e.id} checked={kioskEmployeeId === e.id} onChange={() => { setKioskEmployeeId(e.id); setKioskMessage(null); setKioskPin(""); setLeavePin(""); }} required /><span className="att-avatar" aria-hidden="true">{e.full_name.split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase()}</span><span><b>{e.full_name}</b><small>{e.role}</small></span></label>)}</fieldset>
          {!kioskLeave ? <><label htmlFor="kiosk-pin">Personal PIN</label><input id="kiosk-pin" type="password" inputMode="numeric" pattern="[0-9]{6,8}" maxLength={8} autoComplete="off" value={kioskPin} onChange={e => setKioskPin(e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="6–8 digits" required /><button className="att-kiosk-action" type="submit" disabled={busy || !kioskEmployeeId || kioskPin.length < 6}>{busy ? "Recording…" : "Record attendance"}<Icon name="arrow" /></button><p className="att-kiosk-hint">The system records your check-in or check-out automatically.</p></> :
          <div className="att-leave-form"><label htmlFor="leave-start">Leave date</label><input id="leave-start" type="date" min={today} value={leaveDraft.starts_on} onChange={e => setLeaveDraft(v => ({ ...v, starts_on: e.target.value, ends_on: v.ends_on && v.ends_on < e.target.value ? e.target.value : v.ends_on }))} required /><label htmlFor="leave-end">Last day</label><input id="leave-end" type="date" min={leaveDraft.starts_on || today} value={leaveDraft.ends_on} onChange={e => setLeaveDraft(v => ({ ...v, ends_on: e.target.value }))} disabled={leaveDraft.duration === "HALF_DAY"} /><label htmlFor="leave-kind">Leave type</label><select id="leave-kind" value={leaveDraft.leave_type} onChange={e => setLeaveDraft(v => ({ ...v, leave_type: e.target.value }))}><option value="CASUAL">Casual</option><option value="SICK">Sick</option><option value="PERSONAL">Personal</option><option value="OTHER">Other</option></select><label htmlFor="leave-duration">Duration</label><select id="leave-duration" value={leaveDraft.duration} onChange={e => setLeaveDraft(v => ({ ...v, duration: e.target.value, ends_on: e.target.value === "HALF_DAY" ? v.starts_on : v.ends_on }))}><option value="FULL_DAY">Full day</option><option value="HALF_DAY">Half day</option></select><label htmlFor="leave-reason">Reason <span>(optional)</span></label><textarea id="leave-reason" rows={2} maxLength={500} value={leaveDraft.reason} onChange={e => setLeaveDraft(v => ({ ...v, reason: e.target.value }))} /><label htmlFor="leave-pin">Personal PIN</label><input id="leave-pin" type="password" inputMode="numeric" maxLength={8} value={leavePin} onChange={e => setLeavePin(e.target.value.replace(/\D/g, "").slice(0, 8))} required /><button className="att-primary" type="submit" disabled={busy || !leaveDraft.starts_on || leavePin.length < 6}>{busy ? "Sending…" : "Send leave request"}</button></div>}
        </form>}
        {kioskMessage && <p className={kioskMessage.ok ? "att-feedback success" : "att-feedback error"} role={kioskMessage.ok ? "status" : "alert"}>{kioskMessage.text}</p>}
        <button className="att-text-button att-leave-toggle" type="button" onClick={() => { setKioskLeave(v => !v); setKioskMessage(null); }}>{kioskLeave ? "Back to attendance" : "Request leave"}</button>
      </section>
      <p className="att-kiosk-foot">Your attendance is recorded securely by Silver Oak.</p>
    </main>;
  }

  if (!sessionEmail) return <main className="att-login"><form className="att-login-card" onSubmit={async e => { e.preventDefault(); if (!client) return; setBusy(true); setError(""); const result = await client.auth.signInWithPassword({ email: loginEmail, password: loginPassword }); setBusy(false); if (result.error) setError(result.error.message); else setLoginPassword(""); }}><img className="att-logo" src="./silver-oak-dentistry-logo.svg" alt="Silver Oak Dentistry" /><span className="att-kicker">PRIVATE CLINIC WORKSPACE</span><h1>Attendance</h1><p>Sign in with your clinic owner account.</p><label htmlFor="att-email">Email</label><input id="att-email" type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required autoComplete="username" /><label htmlFor="att-password">Password</label><input id="att-password" type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required autoComplete="current-password" /><button className="att-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>{error && <p role="alert" className="att-error">{error}</p>}</form></main>;

  return <div className="att-shell">
    <aside className="att-sidebar"><a className="att-brand" href="prescription-runtime.html" aria-label="Silver Oak clinic workspace"><img src="./silver-oak-dentistry-logo-reversed.svg" alt="Silver Oak Dentistry" /></a><span className="att-nav-label">CLINIC WORKSPACE</span><nav aria-label="Attendance navigation">
      {([["overview","clock","Overview"],["team","users","Team"],["leave","calendar","Leave"],["calendar","calendar","Calendar"],["settings","settings","Settings"]] as const).map(([key,icon,label]) => <button key={key} type="button" className={tab === key ? "active" : ""} aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}><Icon name={icon} />{label}</button>)}
    </nav><div className="att-sidebar-bottom"><span>{sessionEmail}</span><button type="button" onClick={() => void client?.auth.signOut()}><Icon name="logout" />Sign out</button><a href="prescription-runtime.html">Back to prescriptions</a></div></aside>
    <main className="att-main">
      <header className="att-topbar"><div><span className="att-kicker">SILVER OAK · TEAM</span><h1>Attendance</h1><p>{new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:settings.timezone}).format(new Date())}</p></div></header>
      {error && <div className="att-alert" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss">×</button></div>}
      {busy && <div className="att-loading-inline" role="status">Updating attendance…</div>}
      {tab === "overview" && <section className="att-content">
        <div className="att-section-heading"><div><span className="att-kicker">TODAY AT A GLANCE</span><h2>Good day. Here’s your team.</h2></div><button className="att-secondary" type="button" onClick={() => client && void loadOwnerData(client)}>Refresh</button></div>
        {activeEmployees.length > 0 && !kiosks.some(k=>!k.revoked_at) && <div className="att-first-run"><div><span className="att-kicker">ONE-TIME SETUP</span><h3>Connect the reception tablet</h3><p>Your team is ready. Create a secure setup link and open it on the shared tablet.</p></div><button className="att-primary" type="button" onClick={()=>setTab("team")}>Set up tablet</button></div>}
        <div className="att-metrics"><article><span>Present today</span><strong>{presentIds.size}</strong><small>Checked in at least once</small></article><article><span>Currently working</span><strong>{workingIds.size}</strong><small>Active sessions</small></article><article><span>On leave</span><strong>{onLeaveIds.size}</strong><small>Approved leave today</small></article><article data-attention={absentCount > 0}><span>Absent</span><strong>{absentCount}</strong><small>{isPastGrace ? "After start + grace period" : "Before grace period ends"}</small></article><article data-attention={lateSessions.length > 0}><span>Late arrivals</span><strong>{lateSessions.length}</strong><small>Beyond {settings.grace_minutes} min grace</small></article></div>
        <div className="att-panel"><div className="att-panel-head"><div><h3>Team today</h3><p>{activeEmployees.length} active team members</p></div><button className="att-text-button" type="button" onClick={() => setTab("team")}>Manage team <Icon name="arrow" /></button></div>
          {activeEmployees.length === 0 ? <div className="att-empty"><Icon name="users" /><h3>Your team starts here</h3><p>Add your employees and create a kiosk PIN for each person.</p><button className="att-primary" type="button" onClick={() => { setTab("team"); setShowEmployeeForm(true); }}>Add first employee</button></div> :
          <div className="att-team-list">{activeEmployees.map(employee => { const dayEmployeeSessions = todaysSessions.filter(s => s.employee_id === employee.id).sort((a,b) => a.check_in_at.localeCompare(b.check_in_at)); const todaySession = dayEmployeeSessions[dayEmployeeSessions.length - 1] || openSessions.find(s => s.employee_id === employee.id); const firstSession = dayEmployeeSessions[0] || todaySession; const status = employeeStatus(employee); return <article className="att-team-row" key={employee.id}><div className="att-avatar">{employee.full_name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</div><div className="att-person"><b>{employee.full_name}</b><small>{employee.role}</small></div><span className={"att-status " + status.toLowerCase().replaceAll(" ","-")}>{status}</span><div className="att-time-cell"><small>IN</small><b>{timeLabel(firstSession?.check_in_at || null,settings.timezone)}</b></div><div className="att-time-cell"><small>OUT</small><b>{timeLabel(todaySession?.check_out_at || null,settings.timezone)}</b></div><div className="att-time-cell"><small>HOURS</small><b>{hoursLabel(sessions,employee.id,today)}</b></div>{todaySession ? <button className="att-icon-button" type="button" aria-label={"Edit attendance for " + employee.full_name} onClick={() => openCorrection({session:todaySession,employeeId:employee.id,employeeName:employee.full_name,checkIn:localDateTimeValue(todaySession.check_in_at),checkOut:todaySession.check_out_at?localDateTimeValue(todaySession.check_out_at):"",reason:""})}>Edit</button> : <button className="att-icon-button" type="button" aria-label={"Add missed attendance for " + employee.full_name} onClick={() => openCorrection({session:null,employeeId:employee.id,employeeName:employee.full_name,checkIn:"",checkOut:"",reason:""})}>Add</button>}</article>; })}</div>}
        </div>
        <div className="att-bottom-grid"><section className="att-panel"><div className="att-panel-head"><div><h3>Leave requests</h3><p>Waiting for your review</p></div><button className="att-text-button" type="button" onClick={() => setTab("leave")}>View all <Icon name="arrow" /></button></div>{leaves.filter(l=>l.status==="PENDING").slice(0,3).length===0?<p className="att-muted">No pending leave requests.</p>:leaves.filter(l=>l.status==="PENDING").slice(0,3).map(l=><div className="att-leave-mini" key={l.id}><div><b>{employees.find(e=>e.id===l.employee_id)?.full_name||"Employee"}</b><small>{dateLabel(l.starts_on)}{l.ends_on!==l.starts_on?" – "+dateLabel(l.ends_on):""} · {prettyType(l.leave_type)}</small></div><span className="att-status pending">Pending</span></div>)}</section>
          <section className="att-panel"><div className="att-panel-head"><div><h3>Reception kiosk</h3><p>Shared tablet or computer</p></div><Icon name="shield" /></div><p className="att-muted">Employees select their name, enter a private PIN and tap one button. The kiosk never shows attendance records.</p><a className="att-secondary-link" href="attendance.html?mode=kiosk" target="_blank" rel="noreferrer">Open attendance kiosk <Icon name="arrow" /></a></section></div>
      </section>}
      {tab === "team" && <section className="att-content"><div className="att-section-heading"><div><span className="att-kicker">EMPLOYEE REGISTRY</span><h2>Your team</h2><p>Keep only the details needed for attendance.</p></div><button className="att-primary" type="button" onClick={() => { setEmployeeDraft({id:"",full_name:"",role:"Team member",pin:"",active:true}); setShowEmployeeForm(true); }}><Icon name="plus" /> Add employee</button></div>
        {showEmployeeForm && <form className="att-panel att-employee-form" onSubmit={saveEmployee}><div className="att-panel-head"><h3>{employeeDraft.id?"Edit employee":"Add employee"}</h3><button type="button" className="att-text-button" onClick={()=>setShowEmployeeForm(false)}>Close</button></div><div className="att-form-grid"><div><label htmlFor="emp-name">Employee name</label><input id="emp-name" value={employeeDraft.full_name} onChange={e=>setEmployeeDraft(v=>({...v,full_name:e.target.value}))} maxLength={120} required /></div><div><label htmlFor="emp-role">Role</label><input id="emp-role" value={employeeDraft.role} onChange={e=>setEmployeeDraft(v=>({...v,role:e.target.value}))} maxLength={80} /></div><div><label htmlFor="emp-pin">{employeeDraft.id?"New PIN (leave blank to keep current)":"6–8 digit PIN"}</label><input id="emp-pin" type="password" inputMode="numeric" pattern="[0-9]{6,8}" maxLength={8} value={employeeDraft.pin} onChange={e=>setEmployeeDraft(v=>({...v,pin:e.target.value.replace(/\D/g,"").slice(0,8)}))} required={!employeeDraft.id} autoComplete="new-password" /></div><label className="att-check"><input type="checkbox" checked={employeeDraft.active} onChange={e=>setEmployeeDraft(v=>({...v,active:e.target.checked}))} /> Active employee</label></div><button className="att-primary" disabled={busy}>Save employee</button></form>}
        <div className="att-panel"><div className="att-team-list">{employees.map(e=><article className="att-team-row" key={e.id}><div className="att-avatar">{e.full_name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</div><div className="att-person"><b>{e.full_name}</b><small>{e.role}</small></div><span className={"att-status "+(e.active?"working":"inactive")}>{e.active?"Active":"Inactive"}</span><button className="att-icon-button" type="button" onClick={()=>{setEmployeeDraft({id:e.id,full_name:e.full_name,role:e.role,pin:"",active:e.active});setShowEmployeeForm(true);}}>Edit</button></article>)}</div></div>
        <div className="att-panel att-device-panel"><div className="att-panel-head"><div><h3>Reception tablet</h3><p>Set up the shared tablet once. Staff can then record attendance here every day.</p></div></div><div className="att-device-steps"><span>1</span><p>Create a secure setup link.</p><span>2</span><p>Open or send the link to the reception tablet.</p><span>3</span><p>The tablet is ready. Staff select their name and enter a PIN.</p></div><div className="att-kiosk-create"><input aria-label="Device name" placeholder="Reception tablet" value={newKioskLabel} onChange={e=>setNewKioskLabel(e.target.value)} /><button className="att-primary" type="button" disabled={busy} onClick={()=>void createKiosk()}>Set up tablet</button></div>{newKioskLink && <div className="att-token-reveal"><b>Tablet setup link created</b><p>Copy this link and open it on the shared reception tablet. The link connects the tablet automatically; no code needs to be entered.</p><code>{newKioskLink}</code><div className="att-token-actions"><button className="att-secondary" type="button" onClick={()=>void navigator.clipboard?.writeText(newKioskLink)}>Copy setup link</button><a className="att-primary" href={newKioskLink} target="_blank" rel="noreferrer">Open on this device</a></div></div>}{kiosks.map(k=><div className="att-kiosk-row" key={k.id}><span>{k.label}</span><small>{k.revoked_at?"Disconnected":"Ready"}</small>{!k.revoked_at&&<button className="att-text-button danger" type="button" onClick={async()=>{if(client&&confirm("Disconnect this tablet? It will no longer accept attendance.")){try{await callRpc(client,"attendance_revoke_kiosk",{p_kiosk_id:k.id});await loadOwnerData(client);}catch(cause){setError(errorMessage(cause,"Unable to disconnect the tablet. It is still active."));}}}}>Disconnect</button>}</div>)}</div>
      </section>}
      {tab === "leave" && <section className="att-content"><div className="att-section-heading"><div><span className="att-kicker">TIME AWAY</span><h2>Leave requests</h2><p>Approve or decline requests from your team.</p></div></div><div className="att-panel">{leaves.length===0?<p className="att-muted">No leave requests yet.</p>:leaves.map(l=><article className="att-leave-row" key={l.id}><div className="att-person"><b>{employees.find(e=>e.id===l.employee_id)?.full_name||"Employee"}</b><small>{dateLabel(l.starts_on)}{l.ends_on!==l.starts_on?" – "+dateLabel(l.ends_on):""} · {prettyType(l.leave_type)} · {l.duration==="HALF_DAY"?"Half day":"Full day"}</small>{l.reason&&<p>{l.reason}</p>}</div><span className={"att-status "+l.status.toLowerCase()}>{l.status.charAt(0) + l.status.slice(1).toLowerCase()}</span>{l.status==="PENDING"&&<div className="att-leave-actions"><input aria-label="Review note (optional)" placeholder="Optional note" value={leaveReviewNote} onChange={e=>setLeaveReviewNote(e.target.value)} /><button className="att-approve" type="button" disabled={busy} onClick={()=>void reviewLeave(l.id,"APPROVED")}>Approve</button><button className="att-reject" type="button" disabled={busy} onClick={()=>void reviewLeave(l.id,"REJECTED")}>Decline</button></div>}</article>)}</div></section>}
      {tab === "calendar" && <section className="att-content"><div className="att-section-heading"><div><span className="att-kicker">MONTHLY VIEW</span><h2>Attendance calendar</h2><p>Review days present, leave and working time.</p></div><input className="att-month-picker" aria-label="Attendance month" type="month" value={month} onChange={e=>setMonth(e.target.value)} /></div><div className="att-calendar-layout"><section className="att-panel"><div className="att-calendar-grid">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><b key={d}>{d}</b>)}{monthDays.map((date,i)=>date?<button key={date} type="button" className={selectedDate===date?"selected":""} onClick={()=>setSelectedDate(date)}><span>{Number(date.slice(-2))}</span><small>{date===today?"Today":""}</small><i>{sessions.filter(s=>s.work_date===date).length} in</i></button>:<span key={"blank-"+i} />)}</div></section><section className="att-panel att-date-detail"><span className="att-kicker">SELECTED DAY</span><h3>{dateLabel(selectedDate)}</h3>{activeEmployees.map(e=>{const dayRows=sessions.filter(s=>s.employee_id===e.id&&s.work_date===selectedDate).sort((a,b)=>a.check_in_at.localeCompare(b.check_in_at));const daySession=dayRows[dayRows.length-1]||(selectedDate===today?openSessions.find(s=>s.employee_id===e.id):undefined);return <div className="att-date-person" key={e.id}><div><b>{e.full_name}</b><small>{employeeStatus(e,selectedDate)}</small></div><strong>{hoursLabel(sessions,e.id,selectedDate)}</strong><button type="button" className="att-icon-button" disabled={selectedDate>today} aria-label={(daySession?"Edit attendance for ":"Add missed attendance for ")+e.full_name+" on "+selectedDate} onClick={()=>openCorrection({session:daySession||null,employeeId:e.id,employeeName:e.full_name,checkIn:daySession?localDateTimeValue(daySession.check_in_at):"",checkOut:daySession?.check_out_at?localDateTimeValue(daySession.check_out_at):"",reason:""})}>{daySession?"Edit":"Add"}</button></div>})}</section></div><div className="att-panel"><h3>Monthly totals</h3><div className="att-month-totals">{activeEmployees.map(e=>{ const leaveDays=leaves.filter(l=>l.employee_id===e.id&&l.status==="APPROVED").reduce((total,l)=>{ const start=new Date(Math.max(Date.parse(l.starts_on+"T00:00:00Z"),Date.parse(month+"-01T00:00:00Z"))); const end=new Date(Math.min(Date.parse(l.ends_on+"T00:00:00Z"),Date.parse(monthLastDay(month)+"T00:00:00Z"))); if(end<start)return total; let days=0; for(let d=start.getTime();d<=end.getTime();d+=86400000)days+=1; return total+(l.duration==="HALF_DAY"?.5:days);},0); return <div key={e.id}><b>{e.full_name}</b><span>{new Set(sessions.filter(s=>s.employee_id===e.id&&s.work_date.startsWith(month)).map(s=>s.work_date)).size} present · {leaveDays} leave days</span><strong>{hoursLabel(sessions.filter(s=>s.work_date.startsWith(month)),e.id)}</strong></div>;})}</div></div></section>}
      {tab === "settings" && <section className="att-content"><div className="att-section-heading"><div><span className="att-kicker">CLINIC HOURS</span><h2>Attendance settings</h2><p>Set the usual start time and late-arrival grace period.</p></div></div><form className="att-panel att-settings-form" onSubmit={saveSettings}><div className="att-form-grid"><div><label htmlFor="att-start">Clinic start</label><input id="att-start" type="time" value={settings.start_time} onChange={e=>setSettings(v=>({...v,start_time:e.target.value}))} required /></div><div><label htmlFor="att-end">Clinic end</label><input id="att-end" type="time" value={settings.end_time} onChange={e=>setSettings(v=>({...v,end_time:e.target.value}))} required /></div><div><label htmlFor="att-grace">Late grace period (minutes)</label><input id="att-grace" type="number" min={0} max={180} value={settings.grace_minutes} onChange={e=>setSettings(v=>({...v,grace_minutes:Number(e.target.value)}))} /></div><div><label htmlFor="att-zone">Time zone</label><select id="att-zone" value={settings.timezone} onChange={e=>setSettings(v=>({...v,timezone:e.target.value}))}><option value="Asia/Kolkata">India (Asia/Kolkata)</option></select></div></div><p className="att-muted">An open session stays open until the employee checks out or the owner corrects it. Missing check-outs are never filled in automatically. Overnight sessions are supported.</p><button className="att-primary" disabled={busy}>Save attendance settings</button></form></section>}
    </main>
    {correction && <div className="att-modal-backdrop" role="presentation" tabIndex={-1} onKeyDown={e=>{if(e.key==="Escape"){setCorrection(null);return;}if(e.key!=="Tab")return;const dialog=e.currentTarget.querySelector<HTMLElement>('[role="dialog"]');if(!dialog)return;const focusable=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'));if(!focusable.length){e.preventDefault();return;}const first=focusable[0];const last=focusable[focusable.length-1];if(!dialog.contains(document.activeElement)){e.preventDefault();first.focus();}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}} onMouseDown={e=>{if(e.target===e.currentTarget)setCorrection(null);}}><form className="att-modal" role="dialog" aria-modal="true" aria-labelledby="att-correction-title" aria-describedby="att-correction-description" onSubmit={saveCorrection}><div className="att-panel-head"><div><span className="att-kicker">AUDITED CHANGE</span><h2 id="att-correction-title">{correction.session ? "Correct attendance" : "Add missed attendance"}</h2></div><button type="button" className="att-text-button" onClick={()=>setCorrection(null)}>Close</button></div><p id="att-correction-description">{correction.session ? "Original values are preserved in the correction history." : "This creates an owner-corrected record for " + correction.employeeName + ". The reason and entered times are retained in the audit trail."}</p><label htmlFor="correct-in">Check-in</label><input id="correct-in" type="datetime-local" autoFocus value={correction.checkIn} onChange={e=>setCorrection(v=>v?({...v,checkIn:e.target.value}):v)} required /><label htmlFor="correct-out">Check-out <span>(leave blank if still working)</span></label><input id="correct-out" type="datetime-local" value={correction.checkOut} onChange={e=>setCorrection(v=>v?({...v,checkOut:e.target.value}):v)} /><label htmlFor="correct-reason">Reason for correction</label><textarea id="correct-reason" rows={3} maxLength={500} value={correction.reason} onChange={e=>setCorrection(v=>v?({...v,reason:e.target.value}):v)} required minLength={3} /><button className="att-primary" disabled={busy||correction.reason.trim().length<3||!correction.checkIn}>{correction.session ? "Save correction" : "Add attendance record"}</button></form></div>}
  </div>;
}
