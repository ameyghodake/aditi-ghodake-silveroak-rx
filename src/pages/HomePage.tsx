import HeroSection from "./home/sections/HeroSection";
import ApproachSection from "./home/sections/ApproachSection";
import CareJourneySection from "./home/sections/CareJourneySection";
import PatientGuideSection from "./home/sections/PatientGuideSection";
import WorkspaceSection from "./home/sections/WorkspaceSection";
import SiteFooter from "./home/sections/SiteFooter";

export default function HomePage({ onOpenPrescription }: { onOpenPrescription: () => void }) {
  return (
    <div className="home-page" id="home">
      <HeroSection onOpenPrescription={onOpenPrescription} />
      <ApproachSection />
      <CareJourneySection />
      <PatientGuideSection />
      <WorkspaceSection onOpenPrescription={onOpenPrescription} />
      <SiteFooter />
    </div>
  );
}
