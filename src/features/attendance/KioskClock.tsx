import { useEffect, useState } from "react";

/** Display only: attendance times are still stamped by the server. */
export default function KioskClock({ timezone }: { timezone: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="att-kiosk-clock" aria-hidden="true">
      <strong>{new Intl.DateTimeFormat("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(now)}</strong>
      <span>{new Intl.DateTimeFormat("en-IN", { timeZone: timezone, weekday: "long", day: "numeric", month: "long" }).format(now)}</span>
    </div>
  );
}
