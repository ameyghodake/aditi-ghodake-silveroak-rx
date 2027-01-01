import "../../../styles/approach-section.css";

const principles = [
  {
    number: "01",
    title: "Start with a conversation",
    description: "Tell us what is bothering you and what you would like help with.",
    image: "./approach-listen.svg",
    imageAlt: "",
    note: "Your concerns come first",
    featured: true,
  },
  {
    number: "02",
    title: "Understand your options",
    description: "Your dentist explains the assessment and suitable options in clear language.",
    image: "./approach-explain.svg",
    imageAlt: "",
    note: "Clarity before decisions",
    featured: false,
  },
  {
    number: "03",
    title: "Choose the next step",
    description: "Discuss costs, aftercare and follow-up before deciding how to proceed.",
    image: "./approach-follow-through.svg",
    imageAlt: "",
    note: "A plan that makes sense",
    featured: false,
  },
];

export default function ApproachSection() {
  return (
    <section
      className="approach-section"
      id="your-visit"
      aria-labelledby="approach-title"
    >
      <div className="approach-shell">
        <div className="approach-intro">
          <div className="approach-heading">
            <p className="approach-eyebrow">
              <span aria-hidden="true" />
              YOUR VISIT, MADE SIMPLE
            </p>
            <h2 id="approach-title">
              Know your next step.
              <em>Feel part of every decision.</em>
            </h2>
          </div>
          <div className="approach-intro-aside">
            <p>
              No pressure to know all the answers before you arrive. We listen,
              explain what we find and help you understand the choices.
            </p>
            <a className="approach-text-link" href="#patient-guide">
              What to bring <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div className="approach-principles" aria-label="Three steps in your visit">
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
                <img src={principle.image} alt={principle.imageAlt} loading="eager" />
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
      </div>
    </section>
  );
}
