import { useEffect, useState } from "react";
import { clinicDetails } from "../content/homepage";

/** Phone-only contact bar, shown between the hero and the footer. Also marks the current nav section. */
export default function QuickActions() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const onScreen = new Map<Element, boolean>();
    const edges = document.querySelectorAll(".hero-section, .site-footer");
    const edgeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => onScreen.set(entry.target, entry.isIntersecting));
      setVisible(onScreen.size === edges.length && ![...onScreen.values()].some(Boolean));
      // back at the top, no section is current
      if (entries.some((entry) => entry.isIntersecting && entry.target.matches(".hero-section"))) {
        document.querySelectorAll(".site-nav a").forEach((link) => link.removeAttribute("aria-current"));
      }
    });
    edges.forEach((element) => edgeObserver.observe(element));

    const links = [...document.querySelectorAll<HTMLAnchorElement>(".site-nav a[href^='#']")];
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
        links.forEach((link) => {
          if (link.hash === "#" + entry.target.id) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    links.forEach((link) => { const section = document.querySelector(link.hash); if (section) sectionObserver.observe(section); });

    return () => { edgeObserver.disconnect(); sectionObserver.disconnect(); };
  }, []);

  // not in the document until needed, so hidden duplicate links never reach assistive technology or crawlers
  if (!visible) return null;
  return (
    <nav className="quick-actions" aria-label="Quick contact">
      <a href="tel:+917798363387">Call</a>
      <a href={clinicDetails.mapsUrl} target="_blank" rel="noopener noreferrer">Directions</a>
      <a href="https://wa.me/917798363387" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    </nav>
  );
}
