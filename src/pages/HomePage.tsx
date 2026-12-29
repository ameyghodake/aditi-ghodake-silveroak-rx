import HeroSection from "./home/sections/HeroSection";
import ApproachSection from "./home/sections/ApproachSection";
import CareJourneySection from "./home/sections/CareJourneySection";
import PatientGuideSection from "./home/sections/PatientGuideSection";
import ClinicServicesSection from "./home/sections/ClinicServicesSection";
import VisitUsSection from "./home/sections/VisitUsSection";
import SiteFooter from "./home/sections/SiteFooter";

export default function HomePage() {
  return (
    <div className="home-page" id="home">
      <HeroSection />
      <ApproachSection />
      <ClinicServicesSection />
      <CareJourneySection />
      <PatientGuideSection />
      <VisitUsSection />
      <SiteFooter />
    </div>
  );
}
