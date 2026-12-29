import { motion } from "motion/react";
import type { Variants } from "motion/react";
import { carePrinciples } from "../../../content/homepage";

const fadeUp: Variants = { hidden: { opacity: 0, y: 22 }, visible: { opacity: 1, y: 0, transition: { duration: 0.56, ease: "easeOut" } } };
const stagger: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.12 } } };

export default function ApproachSection() {
  return (
    <section className="approach-section" id="approach" aria-labelledby="approach-title">
      <motion.div className="section-heading" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}>
        <p className="eyebrow dark"><span /> THE SILVER OAK APPROACH</p>
        <h2 id="approach-title">Good care is more than a treatment.<br/><em>It’s how you feel along the way.</em></h2>
        <p>We believe a positive dental experience is built on trust, understanding, and a plan that makes sense to you.</p>
      </motion.div>
      <motion.div className="approach-grid" variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
        {carePrinciples.map((principle, index) => (
          <motion.article className={`approach-card${index === 1 ? " featured" : ""}`} variants={fadeUp} key={principle.number}>
            <span className="card-number">{principle.number}</span>
            <span className="approach-icon" aria-hidden="true">{principle.symbol}</span>
            <h3>{principle.title}</h3>
            <p>{principle.description}</p>
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}
