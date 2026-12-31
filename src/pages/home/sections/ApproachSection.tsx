import "../../../styles/approach-section.css";

const principles = [
  {
    number: "01",
    title: "Listen first",
    description:
      "Every visit begins with understanding your concerns, priorities, and comfort.",
    image: "/approach-listen.svg",
    imageAlt: "",
    note: "Your concerns come first",
    featured: true,
  },
  {
    number: "02",
    title: "Explain clearly",
    description:
      "Understand your dental assessment and discuss the options available before deciding on next steps.",
    image: "/approach-explain.svg",
    imageAlt: "",
    note: "Clarity before decisions",
    featured: false,
  },
  {
    number: "03",
    title: "Care beyond today",
    description:
      "Leave with clear instructions and know what follow-up or ongoing care may be appropriate.",
    image: "/approach-follow-through.svg",
    imageAlt: "",
    note: "Support that continues",
    featured: false,
  },
];

export default function ApproachSection() {
  return (
    <section
      className="approach-section"
      id="approach"
      aria-labelledby="approach-title"
    >
      <div className="approach-shell">
        <div className="approach-intro">
          <div className="approach-heading">
            <p className="approach-eyebrow">
              <span aria-hidden="true" />
              THE SILVER OAK APPROACH
            </p>
            <h2 id="approach-title">
              Good care is more than a treatment.
              <em>It’s how you feel along the way.</em>
            </h2>
          </div>
          <div className="approach-intro-aside">
            <p>
              A positive dental experience is built on trust, understanding,
              and a plan that makes sense to you. We make room for questions
              and keep you involved at every step.
            </p>
            <a className="approach-text-link" href="#patient-guide">
              See what to expect <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div className="approach-principles" aria-label="Our care principles">
          {principles.map((principle) => (
            <article
              className={`approach-principle${principle.featured ? " approach-principle-featured" : ""}`}
              key={principle.number}
            >
              <div className="approach-principle-top">
                <span className="approach-number">{principle.number}</span>
                <span className="approach-principle-note">{principle.note}</span>
              </div>
              <div className="approach-artwork" aria-hidden="true">
                <img src={principle.image} alt={principle.imageAlt} loading="lazy" />
              </div>
              <div className="approach-principle-copy">
                <h3>{principle.title}</h3>
                <p>{principle.description}</p>
              </div>
              <span className="approach-card-index" aria-hidden="true">
                SILVER OAK · {principle.number}
              </span>
            </article>
          ))}
        </div>

        <div className="approach-footnote">
          <span className="approach-footnote-mark" aria-hidden="true">✳</span>
          <p>Thoughtful dentistry. Clear conversations. Care shaped around you.</p>
        </div>
      </div>
    </section>
  );
}
