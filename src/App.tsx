import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Variants } from "motion/react";

type View = "home" | "prescription";
const prescriptionRuntimeUrl = new URL("./prescription-runtime.html", document.baseURI).toString();
const fadeUp: Variants = { hidden: { opacity: 0, y: 22 }, visible: { opacity: 1, y: 0, transition: { duration: 0.56, ease: "easeOut" } } };
const stagger: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };

function Brand({ compact = false, onHome }: { compact?: boolean; onHome?: () => void }) {
  return <a className={`brand-lockup${compact ? " compact" : ""}`} href="#home" onClick={event => { if (onHome) { event.preventDefault(); onHome(); } }} aria-label="Silver Oak Dental Clinic home">
    <span className="brand-mark"><img src="./tooth.svg" alt="" /></span>
    <span className="brand-copy"><strong>Silver Oak</strong><small>Dental Clinic</small></span>
  </a>;
}

function Home({ onOpenPrescription }: { onOpenPrescription: () => void }) {
  return <div className="home-page" id="home">
    <section className="hero-section">
      <div className="hero-grain" aria-hidden="true" />
      <div className="hero-inner">
        <motion.div className="hero-copy" variants={stagger} initial="hidden" animate="visible">
          <motion.p className="eyebrow" variants={fadeUp}><span /> CARE THAT FEELS PERSONAL</motion.p>
          <motion.h1 variants={fadeUp}>A healthier smile starts with <em>thoughtful care.</em></motion.h1>
          <motion.p className="hero-description" variants={fadeUp}>Welcome to Silver Oak Dental Clinic. A calm, considered approach to dental care, with clear guidance at every step.</motion.p>
          <motion.div className="hero-actions" variants={fadeUp}>
            <button className="button-primary" onClick={onOpenPrescription}>Open prescription maker <span aria-hidden="true">↗</span></button>
            <a className="text-link" href="#approach">Explore our approach <span aria-hidden="true">↓</span></a>
          </motion.div>
          <motion.div className="hero-note" variants={fadeUp}><span className="note-icon" aria-hidden="true">✳</span><span><strong>Carefully considered.</strong><small>Clear communication. Thoughtful follow-up.</small></span></motion.div>
        </motion.div>
        <motion.div className="hero-art" initial={{ opacity: 0, scale: 0.94, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.16, ease: "easeOut" }}>
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-panel">
            <div className="art-panel-top"><span>THE SILVER OAK DIFFERENCE</span><span>✳</span></div>
            <div className="tooth-illustration" aria-hidden="true"><svg viewBox="0 0 260 300" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M58 35C34 47 28 79 38 116C48 153 61 179 72 221C80 252 88 280 105 278C124 276 119 220 137 193C145 181 153 183 161 199C176 230 175 278 194 279C215 280 222 239 230 205C240 163 254 127 251 88C248 48 224 27 192 31C166 34 151 48 132 47C111 45 86 21 58 35Z" fill="#E7EDE7" stroke="#F8F7F1" strokeWidth="5"/>
              <path d="M67 57C52 71 53 101 62 131" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity=".8"/>
              <path d="M110 75C119 89 119 112 111 130" stroke="#C7D8CF" strokeWidth="5" strokeLinecap="round"/>
              <path d="M164 69C179 57 201 59 213 73" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity=".8"/>
            </svg></div>
            <div className="art-caption"><span>01 / YOUR CARE JOURNEY</span><strong>Clarity at every step.</strong></div>
          </div>
          <div className="floating-seal"><span>SO</span><small>CARE<br/>WITH INTENTION</small></div>
          <div className="art-caption-out">SILVER OAK <span>·</span> DENTAL CLINIC</div>
        </motion.div>
      </div>
      <div className="hero-bottom"><span>01 — WELCOME</span><span>SCROLL TO DISCOVER ↓</span></div>
    </section>
    <section className="approach-section" id="approach">
      <motion.div className="section-heading" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}>
        <p className="eyebrow dark"><span /> THE SILVER OAK APPROACH</p>
        <h2>Good care is more than a treatment.<br/><em>It’s how you feel along the way.</em></h2>
        <p>We believe a positive dental experience is built on trust, understanding, and a plan that makes sense to you.</p>
      </motion.div>
      <motion.div className="approach-grid" variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
        <motion.article className="approach-card" variants={fadeUp}><span className="card-number">01</span><span className="approach-icon">◌</span><h3>Listen first</h3><p>Every visit begins with understanding your concerns, priorities, and comfort.</p></motion.article>
        <motion.article className="approach-card featured" variants={fadeUp}><span className="card-number">02</span><span className="approach-icon">✳</span><h3>Explain clearly</h3><p>Know what to expect with straightforward explanations and considered treatment guidance.</p></motion.article>
        <motion.article className="approach-card" variants={fadeUp}><span className="card-number">03</span><span className="approach-icon">⌁</span><h3>Care beyond today</h3><p>Thoughtful instructions and follow-up help you stay informed after your visit.</p></motion.article>
      </motion.div>
    </section>
    <section className="workspace-section">
      <div className="workspace-copy"><p className="eyebrow"><span /> FOR THE CLINICAL TEAM</p><h2>Carefully prepared.<br/><em>Clearly communicated.</em></h2>
        <p>Access the clinic's prescription workspace to prepare patient prescriptions, preview documents, and manage follow-up records.</p>
        <button className="button-light" onClick={onOpenPrescription}>Go to prescription maker <span aria-hidden="true">↗</span></button>
      </div>
      <div className="workspace-preview" aria-hidden="true"><div className="preview-window">
        <div className="preview-toolbar"><span/><span/><span/><b>Silver Oak · Prescription</b></div>
        <div className="preview-body"><div className="preview-sidebar"><i/><i/><i/><i/></div><div className="preview-document"><small>SILVER OAK DENTAL CLINIC</small><strong>Prescription</strong><i/><i/><i/><div/></div></div>
      </div><span className="preview-label">CLINICAL WORKSPACE / 02</span></div>
    </section>
    <footer className="site-footer"><Brand compact /><p>Thoughtful care. Clear guidance. Healthier smiles.</p><span>© {new Date().getFullYear()} Silver Oak Dental Clinic</span></footer>
  </div>;
}

export default function App() {
  const [view, setView] = useState<View>("home");
  const [failed, setFailed] = useState(false);
  const openPrescription = () => { setFailed(false); setView("prescription"); window.scrollTo({ top: 0, behavior: "auto" }); };
  return <div className={`site-shell view-${view}`}>
    <header className="site-header">
      <Brand onHome={() => setView("home")} />
      <nav className="site-nav" aria-label="Main navigation">
        <button className={view === "home" ? "active" : ""} onClick={() => setView("home")} aria-current={view === "home" ? "page" : undefined}>Home</button>
        <button className={view === "prescription" ? "active" : ""} onClick={openPrescription} aria-current={view === "prescription" ? "page" : undefined}>Prescription Maker</button>
      </nav>
      <button className="header-cta" onClick={openPrescription}>Open workspace <span aria-hidden="true">↗</span></button>
    </header>
    <AnimatePresence mode="wait">
      {view === "home" ? <motion.main key="home" className="home-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        <Home onOpenPrescription={openPrescription} />
      </motion.main> : <motion.main key="prescription" className="prescription-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        <div className="workspace-bar"><button onClick={() => setView("home")} className="back-home"><span aria-hidden="true">←</span> Back to homepage</button><span className="workspace-status"><i /> Secure clinical workspace</span></div>
        {failed ? <section className="legacy-error" role="alert"><h1>Prescription maker could not be loaded</h1><p>Your existing patient data has not been changed. Open the preserved clinical workspace directly.</p><a href={prescriptionRuntimeUrl}>Open prescription maker</a></section> :
          <iframe className="legacy-frame" src={prescriptionRuntimeUrl} title="Silver Oak Dental Clinic prescription maker" allow="clipboard-read; clipboard-write" onError={() => setFailed(true)} />}
      </motion.main>}
    </AnimatePresence>
  </div>;
}
