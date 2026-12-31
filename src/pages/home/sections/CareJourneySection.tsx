import { visitSteps } from "../../../content/homepage";
import "./CareJourneySection.css";
const stageLabels = ["START WITH YOU", "ASSESS & UNDERSTAND", "MAKE AN INFORMED CHOICE", "PLAN WHAT COMES NEXT"];
export default function CareJourneySection() {
  return <section className="journey-section" id="your-visit" aria-labelledby="journey-title"><div className="journey-shell">
    <header className="journey-intro"><p className="journey-eyebrow"><span aria-hidden="true" /> A CLEARER CARE JOURNEY</p><h2 id="journey-title">Know what to expect.<em>Feel confident asking questions.</em></h2>
      <div className="journey-intro-aside"><p>Every person's needs are different. These simple steps help make a dental visit more informed and collaborative.</p><a className="journey-guide-link" href="#patient-guide">Prepare for your visit <span aria-hidden="true">↘</span></a></div>
    </header><div className="journey-content"><div className="journey-progress"><span>YOUR VISIT, STEP BY STEP</span><span>01 — 04</span></div>
      <ol className="journey-list">{visitSteps.map((step,index)=><li className="journey-step" key={step.number}><div className="journey-step-top"><span className="journey-number">{step.number}</span><span className="journey-step-label">{stageLabels[index]}</span></div><h3>{step.title}</h3><p>{step.description}</p><span className="journey-step-mark" aria-hidden="true">↗</span></li>)}</ol>
      <p className="journey-reassurance"><span aria-hidden="true">✳</span> You can ask questions at any stage. Decisions about care should be made with your dental professional.</p>
    </div></div></section>;
}