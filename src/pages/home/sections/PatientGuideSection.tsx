import { patientChecklist } from "../../../content/homepage";
import "./PatientGuideSection.css";

const checklistDetails = [
  "Include prescriptions, supplements, and any known allergies.",
  "A short note about timing, triggers, and changes can be useful.",
  "Bring reports or records that may help explain your dental history.",
  "It is okay to ask for a clear explanation before making a decision.",
];

export default function PatientGuideSection() {
  return (
    <section className="patient-guide-section" id="patient-guide" aria-labelledby="patient-guide-title">
      <div className="patient-guide-shell">
        <div className="patient-guide-heading">
          <p className="patient-guide-eyebrow"><span aria-hidden="true" /> YOUR VISIT, MADE EASIER</p>
          <h2 id="patient-guide-title">A little preparation.<em>A more useful conversation.</em></h2>
          <p>A few simple things can help your dental professional understand your needs and make time for the questions that matter to you.</p>
          <div className="patient-guide-aside">
            <span className="patient-guide-aside-mark" aria-hidden="true">✳</span>
            <p>You do not need to have everything figured out before you arrive. Bring what you have, and ask what you are unsure about.</p>
          </div>
        </div>
        <div className="patient-guide-panel">
          <div className="patient-guide-panel-head">
            <div><span>BEFORE YOU ARRIVE</span><h3>Your visit checklist</h3></div>
            <span className="patient-guide-count">0{patientChecklist.length} ITEMS</span>
          </div>
          <ul className="patient-guide-list">
            {patientChecklist.map((item, index) => (
              <li key={item}>
                <span className="patient-guide-check" aria-hidden="true">✓</span>
                <div><span className="patient-guide-item-number">0{index + 1}</span><p>{item}</p><small>{checklistDetails[index]}</small></div>
              </li>
            ))}
          </ul>
          <div className="patient-guide-panel-foot">
            <p>If you have urgent or rapidly worsening symptoms, seek timely advice from a qualified dental or medical professional rather than waiting for a routine appointment.</p>
            <a href="tel:+917798363387">Call the clinic <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </section>
  );
}
