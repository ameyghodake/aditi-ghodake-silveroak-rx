import { motion } from "motion/react";
import type { Variants } from "motion/react";
import { clinicIntroduction } from "../../../content/homepage";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.56, ease: "easeOut" } },
};
const stagger: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };

export default function HeroSection({ onOpenPrescription }: { onOpenPrescription: () => void }) {
  return (
    <section className="hero-section" aria-labelledby="hero-title">
      <div className="hero-grain" aria-hidden="true" />
      <div className="hero-inner">
        <motion.div className="hero-copy" variants={stagger} initial="hidden" animate="visible">
          <motion.p className="eyebrow" variants={fadeUp}><span /> {clinicIntroduction.eyebrow}</motion.p>
          <motion.h1 id="hero-title" variants={fadeUp}>
            {clinicIntroduction.headline} <em>{clinicIntroduction.headlineEmphasis}</em>
          </motion.h1>
          <motion.p className="hero-description" variants={fadeUp}>{clinicIntroduction.description}</motion.p>
          <motion.div className="hero-actions" variants={fadeUp}>
            <button className="button-primary" onClick={onOpenPrescription}>
              Open prescription maker <span aria-hidden="true">↗</span>
            </button>
            <a className="text-link" href="#approach">Explore our approach <span aria-hidden="true">↓</span></a>
          </motion.div>
          <motion.div className="hero-note" variants={fadeUp}>
            <span className="note-icon" aria-hidden="true">✳</span>
            <span><strong>{clinicIntroduction.promise}</strong><small>{clinicIntroduction.promiseDetail}</small></span>
          </motion.div>
        </motion.div>
        <motion.div className="hero-art" initial={{ opacity: 0, scale: 0.94, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.16, ease: "easeOut" }}>
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-panel">
            <div className="art-panel-top"><span>THE SILVER OAK DIFFERENCE</span><span>✳</span></div>
            <div className="tooth-illustration" aria-hidden="true">
              <svg viewBox="0 0 260 300" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M58 35C34 47 28 79 38 116C48 153 61 179 72 221C80 252 88 280 105 278C124 276 119 220 137 193C145 181 153 183 161 199C176 230 175 278 194 279C215 280 222 239 230 205C240 163 254 127 251 88C248 48 224 27 192 31C166 34 151 48 132 47C111 45 86 21 58 35Z" fill="#E7EDE7" stroke="#F8F7F1" strokeWidth="5"/>
                <path d="M67 57C52 71 53 101 62 131" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity=".8"/>
                <path d="M110 75C119 89 119 112 111 130" stroke="#C7D8CF" strokeWidth="5" strokeLinecap="round"/>
                <path d="M164 69C179 57 201 59 213 73" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity=".8"/>
              </svg>
            </div>
            <div className="art-caption"><span>01 / YOUR CARE JOURNEY</span><strong>Clarity at every step.</strong></div>
          </div>
          <div className="floating-seal"><span>SO</span><small>CARE<br/>WITH INTENTION</small></div>
          <div className="art-caption-out">SILVER OAK <span>·</span> DENTAL CLINIC</div>
        </motion.div>
      </div>
      <div className="hero-bottom"><span>01 — WELCOME</span><a href="#approach">SCROLL TO DISCOVER ↓</a></div>
    </section>
  );
}
