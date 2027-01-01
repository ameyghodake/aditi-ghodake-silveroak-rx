import { motion, useReducedMotion } from "motion/react";
import { clinicDetails } from "../../../content/homepage";
import "./VisitUsSection.css";

const reveal = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.58, ease: "easeOut" as const } },
};

export default function VisitUsSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section className="visit-us-section" id="visit-us" aria-labelledby="visit-us-title">
      <div className="visit-us-shell">
        <motion.div
          className="visit-us-copy"
          initial={reduceMotion ? false : "hidden"}
          whileInView={reduceMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ staggerChildren: 0.1 }}
        >
          <motion.p className="visit-us-eyebrow" variants={reveal}>
            <span aria-hidden="true" /> FIND YOUR WAY TO SILVER OAK
          </motion.p>
          <motion.h2 id="visit-us-title" variants={reveal}>
            Your healthier smile
            <em>starts here.</em>
          </motion.h2>
          <motion.p className="visit-us-description" variants={reveal}>
            Thoughtful dental care, a little closer to home. Our Islampur branch is one of several Silver Oak locations. Choose your preferred branch above and contact the team to confirm appointment availability.
          </motion.p>

          <motion.div className="visit-us-actions" variants={reveal}>
            <a
              className="visit-directions-button"
              href={clinicDetails.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Get directions to Silver Oak Dentistry on Google Maps (opens in a new tab)"
            >
              <span className="visit-action-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
              </span>
              <span><strong>Get directions</strong><small>Open Google Maps</small></span>
              <span className="visit-action-arrow" aria-hidden="true">↗</span>
            </a>
            <a className="visit-call-button" href="tel:+917798363387" aria-label="Call Silver Oak Dentistry at +91 77983 63387" title="Call Silver Oak Dentistry">
              <span className="visit-call-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 16.5v3a1.5 1.5 0 0 1-1.65 1.5A18.5 18.5 0 0 1 3 4.65 1.5 1.5 0 0 1 4.5 3h3a1.5 1.5 0 0 1 1.5 1.3l.45 2.7a1.5 1.5 0 0 1-.43 1.3L7.7 9.6a15 15 0 0 0 6.7 6.7l1.3-1.32a1.5 1.5 0 0 1 1.3-.43l2.7.45a1.5 1.5 0 0 1 1.3 1.5Z" />
                </svg>
              </span>
              <span><strong>Call the clinic</strong><small>{clinicDetails.phoneDisplay}</small></span>
            </a>
            <a className="visit-message-button" href="https://wa.me/917798363387" target="_blank" rel="noopener noreferrer" aria-label="Message Silver Oak Dentistry on WhatsApp (opens in a new tab)">Message on WhatsApp <span aria-hidden="true">↗</span></a>
          </motion.div>
          <motion.p className="visit-us-note" variants={reveal}>
            <span aria-hidden="true">✳</span> Call ahead to confirm availability and timings.
          </motion.p>
        </motion.div>

        <motion.div
          className="visit-us-visual"
          initial={reduceMotion ? false : { opacity: 0, y: 22 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.72, delay: 0.12, ease: "easeOut" }}
        >
          <div className="visit-location-panel">
            <div className="visit-map-frame" aria-hidden="true">
              <img src="./visit-route-illustration.svg" alt="" loading="eager" />
              <span className="visit-route-caption">YOUR ROUTE TO SILVER OAK</span>
            </div>
            <div className="visit-details-card">
              <div className="visit-details-top">
                <div className="visit-card-heading">
                  <span className="visit-card-kicker">COME VISIT</span>
                  <strong>Silver Oak Dentistry</strong>
                  <span className="visit-card-location">Islampur, Maharashtra</span>
                </div>
                <span className="visit-rating" aria-label={`${clinicDetails.rating}, ${clinicDetails.reviewCount} Google reviews`}>
                  <strong>{clinicDetails.rating}</strong>
                  <small><span aria-hidden="true">★</span> {clinicDetails.reviewCount} Google reviews</small>
                </span>
              </div>
              <div className="visit-detail visit-address">
                <span className="visit-detail-icon" aria-hidden="true">⌖</span>
                <div><span className="visit-detail-label">OUR ADDRESS</span><address>{clinicDetails.address}</address></div>
              </div>
              <div className="visit-detail visit-hours">
                <span className="visit-detail-icon" aria-hidden="true">◷</span>
                <div><span className="visit-detail-label">OPENING HOURS</span><strong>{clinicDetails.hours}</strong><small>Hours may vary on holidays. Please call to confirm.</small></div>
              </div>
              <a className="visit-card-directions" href={clinicDetails.mapsUrl} target="_blank" rel="noopener noreferrer">
                Open location in Google Maps <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
