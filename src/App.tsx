import { motion } from "motion/react";
import Brand from "./components/Brand";
import HomePage from "./pages/HomePage";
import QuickActions from "./components/QuickActions";
import "./styles/homepage-navigation.css";

export default function App() {
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <Brand />
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#services">Dental care</a>
          <a href="#your-visit">Your visit</a>
          <a href="#patient-guide">Prepare</a>
          <a href="#visit-us">Find us</a>
        </nav>
        <a className="header-cta" href="tel:+917798363387">Call the clinic <span aria-hidden="true">↗</span></a>
      </header>
      <motion.main
        id="main-content"
        className="home-view"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <HomePage />
      </motion.main>
      <QuickActions />
    </div>
  );
}
