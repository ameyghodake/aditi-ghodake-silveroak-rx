import { visitSteps } from "../../../content/homepage";
import "./CareJourneySection.css";

const stageLabels = [
  "START WITH YOU",
  "ASSESS & UNDERSTAND",
  "MAKE AN INFORMED CHOICE",
  "PLAN WHAT COMES NEXT",
];

function JourneyIcon({ type }: { type: number }) {
  const paths = [
    <><path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" /><path d="M8.5 11.5h7M12 8v7" /></>,
    <><path d="M4 12a8 8 0 1 0 2.35-5.65L4 8.7" /><path d="M4 4v4.7h4.7M12 8v4l2.8 1.8" /></>,
    <><path d="M12 3 4.5 7v5c0 4.5 3.2 7.6 7.5 9 4.3-1.4 7.5-4.5 7.5-9V7L12 3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></>,
    <><path d="M5 5h14v14H5z" /><path d="M8 9h8M8 13h5M8 17h3M16 16l1.5 1.5L20 15" /></>,
  ];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

export default function CareJourneySection() {
  return (
    <section className="journey-section" id="your-visit" aria-labelledby="journey-title">
      <div className="journey-shell">
        <header className="journey-intro">
          <p className="journey-eyebrow"><span aria-hidden="true" /> A CLEARER CARE JOURNEY</p>
          <h2 id="journey-title">Know what to expect.<em>Feel confident asking questions.</em></h2>
          <div className="journey-intro-aside">
            <p>Every person's needs are different. These simple steps help make a dental visit more informed and collaborative.</p>
            <a className="journey-guide-link" href="#patient-guide">Prepare for your visit <span aria-hidden="true">↘</span></a>
          </div>
        </header>

        <div className="journey-content">
          <div className="journey-progress">
            <span>YOUR VISIT, STEP BY STEP</span>
            <span className="journey-progress-count">01 <i /> 04</span>
          </div>
          <ol className="journey-list">
            {visitSteps.map((step, index) => (
              <li className="journey-step" key={step.number}>
                <div className="journey-step-top">
                  <span className="journey-number">{step.number}</span>
                  <span className="journey-step-label">{stageLabels[index]}</span>
                </div>
                <span className="journey-step-icon"><JourneyIcon type={index} /></span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                <span className="journey-step-mark" aria-hidden="true">↗</span>
              </li>
            ))}
          </ol>
          <p className="journey-reassurance"><span aria-hidden="true">✳</span> You can ask questions at any stage. Decisions about care should be made with your dental professional.</p>
        </div>
      </div>
    </section>
  );
}
