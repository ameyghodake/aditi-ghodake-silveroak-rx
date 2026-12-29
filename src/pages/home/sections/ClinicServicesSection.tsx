import "./ClinicServicesSection.css";

const careHighlights = [
  {
    number: "01",
    title: "Restorative dentistry",
    description: "Care focused on restoring the function and appearance of damaged or weakened teeth, guided by an individual dental assessment.",
  },
  {
    number: "02",
    title: "Prosthetic dentistry",
    description: "Restorative options for missing or damaged teeth can be discussed with your dentist, based on your needs and clinical suitability.",
  },
  {
    number: "03",
    title: "A plan that makes sense",
    description: "Understand your dental concern, discuss suitable options, and ask questions before deciding on the next step.",
  },
];

export default function ClinicServicesSection() {
  return (
    <section className="clinic-services-section" id="services" aria-labelledby="services-title">
      <div className="clinic-services-heading">
        <p className="eyebrow dark"><span /> DENTAL CARE AT SILVER OAK</p>
        <h2 id="services-title">Thoughtful care for<br/><em>every step forward.</em></h2>
        <p>Silver Oak Dentistry is listed with a focus on restorative and prosthetic dentistry. The right care always begins with understanding your needs and discussing options with your dentist.</p>
      </div>
      <div className="clinic-services-grid">
        {careHighlights.map(item => (
          <article className="clinic-service-card" key={item.number}>
            <span className="clinic-service-number">{item.number}</span>
            <span className="clinic-service-mark" aria-hidden="true">✳</span>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </article>
        ))}
      </div>
      <p className="clinic-services-note">Please call the clinic to confirm the availability of a specific treatment or procedure.</p>
    </section>
  );
}
