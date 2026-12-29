import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Brand from "./components/Brand";
import HomePage from "./pages/HomePage";

type View = "home" | "prescription";
const prescriptionRuntimeUrl = new URL("./prescription-runtime.html", document.baseURI).toString();

export default function App() {
  const [view, setView] = useState<View>("home");
  const [failed, setFailed] = useState(false);
  const openPrescription = () => {
    setFailed(false);
    setView("prescription");
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  return (
    <div className={`site-shell view-${view}`}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <Brand onHome={() => setView("home")} />
        <nav className="site-nav" aria-label="Main navigation">
          <button className={view === "home" ? "active" : ""} onClick={() => setView("home")} aria-current={view === "home" ? "page" : undefined}>Home</button>
          <button className={view === "prescription" ? "active" : ""} onClick={openPrescription} aria-current={view === "prescription" ? "page" : undefined}>Prescription Maker</button>
        </nav>
        <button className="header-cta" onClick={openPrescription}>Open workspace <span aria-hidden="true">↗</span></button>
      </header>

      <AnimatePresence mode="wait">
        {view === "home" ? (
          <motion.main id="main-content" key="home" className="home-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <HomePage onOpenPrescription={openPrescription} />
          </motion.main>
        ) : (
          <motion.main id="main-content" key="prescription" className="prescription-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="workspace-bar">
              <button onClick={() => setView("home")} className="back-home"><span aria-hidden="true">←</span> Back to homepage</button>
              <span className="workspace-status"><i /> Secure clinical workspace</span>
            </div>
            {failed ? (
              <section className="legacy-error" role="alert">
                <h1>Prescription maker could not be loaded</h1>
                <p>Your existing patient data has not been changed. Open the preserved clinical workspace directly.</p>
                <a href={prescriptionRuntimeUrl}>Open prescription maker</a>
              </section>
            ) : (
              <iframe className="legacy-frame" src={prescriptionRuntimeUrl} title="Silver Oak Dental Clinic prescription maker" allow="clipboard-read; clipboard-write" onError={() => setFailed(true)} />
            )}
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
