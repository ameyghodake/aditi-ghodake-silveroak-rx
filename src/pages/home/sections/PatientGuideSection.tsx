import { patientChecklist } from "../../../content/homepage";
import "./PatientGuideSection.css";

const checklistDetails = [
  "Include prescriptions, supplements, and any known allergies.",
  "A short note about timing, triggers, and changes can be useful.",
  "Bring reports or records that may help explain your dental history.",
  "It is okay to ask for a clear explanation before making a decision.",
];

function GuideIcon({ type }: { type: number }) {
  const paths = [
    <><path d="M8 4h8a2 2 0 0 1 2 2v14H6V6a2 2 0 0 1 2-2Z" /><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 17h3" /></>,
    <><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z" /><path d="M12 8v6M9 11h6" /></>,
    <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h5M8 16h8" /></>,
    <><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><circle cx="12" cy="12" r="5" /><path d="m10 12 1.4 1.4L14.5 10" /></>,
  ];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

export default function PatientGuideSection() {
  return (
    <section className="patient-guide-section" id="patient-guide" aria-labelledby="patient-guide-title">
      <div className="patient-guide-shell">
        <header className="patient-guide-heading">
          <div className="patient-guide-heading-main">
            <p className="patient-guide-eyebrow"><span aria-hidden="true" /> YOUR VISIT, MADE EASIER</p>
            <h2 id="patient-guide-title">A little preparation.<em>A more useful conversation.</em></h2>
            <p className="patient-guide-lede">A few simple things can help your dental professional understand your needs and make time for the questions that matter to you.</p>
          </div>
          <aside className="patient-guide-aside">
            <span className="patient-guide-aside-mark" aria-hidden="true">✳</span>
            <div><span className="patient-guide-aside-kicker">A GENTLE REMINDER</span><p>You do not need to have everything figured out before you arrive. Bring what you have, and ask what you are unsure about.</p></div>
          </aside>
        </header>

        <div className="patient-guide-panel">
          <div className="patient-guide-panel-head">
            <div><span className="patient-guide-panel-kicker">A FEW THINGS TO BRING OR THINK ABOUT</span><h3>Your visit checklist</h3></div>
            <span className="patient-guide-count">0{patientChecklist.length} <i /> ITEMS</span>
          </div>
          <ul className="patient-guide-list">
            {patientChecklist.map((item, index) => (
              <li key={item}>
                <span className="patient-guide-check"><GuideIcon type={index} /></span>
                <div className="patient-guide-item-copy">
                  <span className="patient-guide-item-number">0{index + 1} / 04</span>
                  <p>{item}</p>
                  <small>{checklistDetails[index]}</small>
                </div>
              </li>
            ))}
          </ul>
          <div className="patient-guide-panel-foot">
            <p><strong>Need to speak with us?</strong><span>If you have urgent or rapidly worsening symptoms, seek timely advice from a qualified dental or medical professional rather than waiting for a routine appointment.</span></p>
            <a href="tel:+917798363387">Call the clinic <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </section>
  );
}
