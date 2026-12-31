import Brand from "../../../components/Brand";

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
      <p>Thoughtful care. Clear guidance. Healthier smiles.</p>
      <span>© {new Date().getFullYear()} Silver Oak Dentistry</span>
    </footer>
  );
}
