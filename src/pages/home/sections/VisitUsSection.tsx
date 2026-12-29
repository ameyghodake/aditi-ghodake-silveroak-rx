import { clinicDetails } from "../../../content/homepage";
import "./VisitUsSection.css";

export default function VisitUsSection() {
  return (
    <section className="visit-us-section" id="visit-us" aria-labelledby="visit-us-title">
      <div className="visit-us-copy">
        <p className="eyebrow"><span /> FIND YOUR WAY TO SILVER OAK</p>
        <h2 id="visit-us-title">Your healthier smile<br/><em>starts here.</em></h2>
        <p>We’re located near Shirala Naka in Uran Ishwarpur. Call ahead if you would like to check treatment availability or plan your visit.</p>
        <div className="visit-us-actions">
          <a className="button-light" href={clinicDetails.mapsUrl} target="_blank" rel="noreferrer">Get directions <span aria-hidden="true">↗</span></a>
          <a className="visit-call-link" href={`tel:${clinicDetails.phoneInternational}`}>Call {clinicDetails.phoneDisplay}</a>
        </div>
      </div>
      <div className="visit-details-card">
        <div className="visit-details-top">
          <span className="visit-pin" aria-hidden="true">⌖</span>
          <span className="visit-rating"><strong>{clinicDetails.rating}</strong><small>★ · {clinicDetails.reviewCount} Google reviews</small></span>
        </div>
        <div className="visit-detail">
          <span>VISIT US</span>
          <address>{clinicDetails.address}</address>
        </div>
        <div className="visit-detail">
          <span>OPENING HOURS</span>
          <strong>{clinicDetails.hours}</strong>
          <small>Hours shown on the public listing. Please call to confirm holiday timings.</small>
        </div>
        <a className="visit-map-link" href={clinicDetails.mapsUrl} target="_blank" rel="noreferrer">
          View Silver Oak Dentistry on Google Maps <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}
