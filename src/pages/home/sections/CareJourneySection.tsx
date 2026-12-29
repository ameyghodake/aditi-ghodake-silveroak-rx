import { visitSteps } from "../../../content/homepage";

export default function CareJourneySection() {
  return (
    <section className="journey-section" id="your-visit" aria-labelledby="journey-title">
      <div className="journey-intro">
        <p className="eyebrow dark"><span /> A CLEARER CARE JOURNEY</p>
        <h2 id="journey-title">Know what to expect.<br/><em>Feel confident asking questions.</em></h2>
        <p>Every person's needs are different. These simple steps can help make a dental visit more informed and collaborative.</p>
      </div>
      <ol className="journey-list">
        {visitSteps.map(step => (
          <li className="journey-step" key={step.number}>
            <span className="journey-number">{step.number}</span>
            <div><h3>{step.title}</h3><p>{step.description}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
