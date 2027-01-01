import { clinicDoctors, clinicLocations, clinicIdentity } from "../../../content/homepage";
import "./ClinicProfileSection.css";

export default function ClinicProfileSection() {
  return (
    <section className="clinic-profile-section" id="clinic-profile" aria-labelledby="clinic-profile-title">
      <div className="clinic-profile-shell">
        <header className="clinic-profile-heading">
          <p className="clinic-profile-eyebrow">THE PEOPLE & PLACES BEHIND YOUR CARE</p>
          <h2 id="clinic-profile-title">A team with experience.<em>Care closer to you.</em></h2>
          <p>{clinicIdentity.subtitle}</p>
        </header>
        <div className="clinic-profile-team">
          {clinicDoctors.map((doctor) => (
            <article className="clinic-profile-doctor" key={doctor.id}>
              <span className="clinic-profile-doctor-mark" aria-hidden="true">{doctor.name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("")}</span>
              <div><h3>{doctor.name}</h3><p>{doctor.qualification}</p><small>{doctor.focus}</small></div>
            </article>
          ))}
        </div>
        <div className="clinic-profile-locations">
          <div className="clinic-profile-location-heading">
            <div><p className="clinic-profile-eyebrow">OUR CLINIC NETWORK</p><h3>Find a Silver Oak location</h3></div>
            <span>{clinicIdentity.trustBadge}</span>
          </div>
          <div className="clinic-profile-location-grid">
            {clinicLocations.map((location) => (
              <article className="clinic-profile-location" key={location.id}>
                <h4>{location.name}</h4>
                {location.address ? <p>{location.address}</p> : <p>Location details to be confirmed.</p>}
                {location.phoneDisplay ? <a href={location.phoneInternational ? `tel:${location.phoneInternational}` : undefined}>{location.phoneDisplay}</a> : <small>Contact details to be confirmed</small>}
                {location.fax ? <small>Fax: {location.fax}</small> : null}
                {location.contactStatus !== "provided" ? <small>Some branch details need confirmation</small> : null}
              </article>
            ))}
          </div>
        </div>
        <p className="clinic-profile-appointment">{clinicIdentity.appointmentPolicy}</p>
        <p className="clinic-profile-wifi">Wi-Fi facilitated clinic</p>
      </div>
    </section>
  );
}
