import Brand from "../../../components/Brand";
import { clinicIdentity } from "../../../content/homepage";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <Brand compact />
      <nav className="footer-nav" aria-label="Footer navigation">
        <a href="#services">Dental care</a>
        <a href="#your-visit">Your visit</a>
        <a href="#patient-guide">Prepare</a>
        <a href="#visit-us">Find us</a>
        <a className="workspace-link" href="./prescription-runtime.html">Staff workspace <span aria-hidden="true">↗</span></a>
      </nav>
      <p>{clinicIdentity.name} · {clinicIdentity.alternateName}</p>
      <a href="mailto:dr.rajkavathekar@gmail.com">dr.rajkavathekar@gmail.com</a>
      <p>{clinicIdentity.trustBadge}</p>
      <span>© {new Date().getFullYear()} Silver Oak Dentistry</span>
    </footer>
  );
}
