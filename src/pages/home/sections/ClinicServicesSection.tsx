import { clinicServices, clinicLocations } from "../../../content/homepage";
import "./ClinicServicesSection.css";

export default function ClinicServicesSection() {
  return (
    <section className="clinic-services-section" id="services" aria-labelledby="services-title">
      <div className="dental-care-shell">
        <div className="dental-care-intro">
          <div className="dental-care-heading">
            <p className="dental-care-eyebrow"><span aria-hidden="true" /> DENTAL CARE AT SILVER OAK</p>
            <h2 id="services-title">Specialist care for <em>every stage of your smile.</em></h2>
          </div>
          <div className="dental-care-intro-copy">
            <p>Explore the treatments offered across our clinic network. Your dentist will assess your needs and explain the clinically appropriate options before treatment.</p>
            <a className="dental-care-call-link" href="#clinic-profile">Meet our dental team <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="dental-care-options dental-care-service-grid" aria-label="Dental treatments">
          {clinicServices.map((service, index) => (
            <article className="dental-care-option dental-care-service-card" key={service}>
              <div className="dental-care-option-top">
                <span className="dental-care-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="dental-care-category">SILVER OAK DENTAL CARE</span>
              </div>
              <div className="dental-care-option-copy"><h3>{service}</h3></div>
            </article>
          ))}
        </div>
        <div className="dental-care-footer">
          <div className="dental-care-footer-mark" aria-hidden="true">✳</div>
          <div className="dental-care-footer-copy">
            <strong>Care begins with a conversation.</strong>
            <p>Ask our team which services are available at your preferred location.</p>
          </div>
          <a className="dental-care-footer-link" href="#visit-us">Find a clinic <span aria-hidden="true">↗</span></a>
        </div>
        <p className="dental-care-note">Treatment availability varies by location and clinician. Please contact your preferred branch to confirm.</p>
      </div>
    </section>
  );
}
