import { patientChecklist } from "../../../content/homepage";

export default function PatientGuideSection() {
  return (
    <section className="patient-guide-section" id="patient-guide" aria-labelledby="patient-guide-title">
      <div className="patient-guide-heading">
        <p className="eyebrow"><span /> A LITTLE PREPARATION GOES A LONG WAY</p>
        <h2 id="patient-guide-title">Make the most of<br/><em>your appointment.</em></h2>
        <p>A few notes before your visit can help your dental professional understand your needs and answer your questions.</p>
      </div>
      <div className="patient-checklist">
        <h3>A helpful checklist</h3>
        <ul>
          {patientChecklist.map(item => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}
        </ul>
        <p className="patient-note">If you have urgent or rapidly worsening symptoms, seek timely advice from a qualified dental or medical professional rather than waiting for a routine appointment.</p>
      </div>
    </section>
  );
}
