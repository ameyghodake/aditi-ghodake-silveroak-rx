import Brand from "../../../components/Brand";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <Brand compact />
      <nav className="footer-nav" aria-label="Footer navigation">
        <a href="#approach">Our approach</a>
        <a href="#your-visit">Your visit</a>
        <a href="#patient-guide">Patient guide</a>
      </nav>
      <p>Thoughtful care. Clear guidance. Healthier smiles.</p>
      <span>© {new Date().getFullYear()} Silver Oak Dental Clinic</span>
    </footer>
  );
}
