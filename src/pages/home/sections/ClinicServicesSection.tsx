import "./ClinicServicesSection.css";

const careOptions = [
  {
    number: "01",
    category: "RESTORE FUNCTION & FORM",
    title: "Restorative dentistry",
    description:
      "Care for teeth that are damaged or weakened, with options discussed after an individual dental assessment.",
    detail: "Understand the concern · Review suitable options",
    image: "./dental-care-restorative.svg",
    imageAlt: "",
  },
  {
    number: "02",
    category: "REPLACE & REBUILD",
    title: "Prosthetic dentistry",
    description:
      "Options for missing or damaged teeth can be explored with your dentist, based on your oral health and clinical suitability.",
    detail: "Explore possibilities · Discuss what may suit you",
    image: "./dental-care-prosthetic.svg",
    imageAlt: "",
  },
];

export default function ClinicServicesSection() {
  return (
    <section
      className="clinic-services-section"
      id="services"
      aria-labelledby="services-title"
    >
      <div className="dental-care-shell">
        <div className="dental-care-intro">
          <div className="dental-care-heading">
            <p className="dental-care-eyebrow">
              <span aria-hidden="true" />
              DENTAL CARE AT SILVER OAK
            </p>
            <h2 id="services-title">
              Care that helps you
              <em>move forward with confidence.</em>
            </h2>
          </div>
          <div className="dental-care-intro-copy">
            <p>
              The right next step starts with understanding your needs. We
              focus on restorative and prosthetic dentistry, with time to
              discuss your concerns and the options that may be appropriate.
            </p>
            <a className="dental-care-call-link" href="tel:+917798363387">
              Talk to the clinic <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div className="dental-care-options" aria-label="Dental care areas">
          {careOptions.map((option) => (
            <article className="dental-care-option" key={option.number}>
              <div className="dental-care-option-top">
                <span className="dental-care-number">{option.number}</span>
                <span className="dental-care-category">{option.category}</span>
              </div>
              <div className="dental-care-artwork" aria-hidden="true">
                <img src={option.image} alt={option.imageAlt} loading="eager" />
              </div>
              <div className="dental-care-option-copy">
                <h3>{option.title}</h3>
                <p>{option.description}</p>
                <span className="dental-care-detail">{option.detail}</span>
              </div>
            </article>
          ))}
        </div>

        <div className="dental-care-footer">
          <div className="dental-care-footer-mark" aria-hidden="true">✳</div>
          <div className="dental-care-footer-copy">
            <strong>Every smile has its own story.</strong>
            <p>Your dentist can explain the options after assessing your individual needs.</p>
          </div>
          <a className="dental-care-footer-link" href="tel:+917798363387">
            Ask about your care <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p className="dental-care-note">
          Please contact the clinic to confirm the availability of a specific treatment or procedure.
        </p>
      </div>
    </section>
  );
}
