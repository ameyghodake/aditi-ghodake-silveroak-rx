import HeroSection from "./home/sections/HeroSection";
import ClinicServicesSection from "./home/sections/ClinicServicesSection";
import ApproachSection from "./home/sections/ApproachSection";
import PatientGuideSection from "./home/sections/PatientGuideSection";
import VisitUsSection from "./home/sections/VisitUsSection";
import SiteFooter from "./home/sections/SiteFooter";
import ClinicProfileSection from "./home/sections/ClinicProfileSection";

export default function HomePage() {
  return (
    <div className="home-page" id="home">
      <HeroSection />
      <ClinicServicesSection />
      <ApproachSection />
      <PatientGuideSection />
      <ClinicProfileSection />
      <VisitUsSection />
      <SiteFooter />
    </div>
  );
}
