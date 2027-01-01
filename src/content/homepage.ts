import { clinicIdentity, clinicLocations, clinicDoctors, clinicServices } from "./clinic-profile";

export { clinicIdentity, clinicLocations, clinicDoctors, clinicServices };

export const clinicIntroduction = {
  eyebrow: "25 YEARS OF THOUGHTFUL DENTAL CARE",
  headline: "A healthier smile starts with",
  headlineEmphasis: "the right care.",
  description:
    "Silver Oak — Dentistry Beyond Artistry brings together experienced dental professionals and a considered range of dental treatments. Your care begins with a conversation and an individual assessment.",
  promise: "Celebrating 25 years of excellence",
  promiseDetail: "Speciality care · Clear guidance · Thoughtful follow-up",
};

export const clinicDetails = {
  address: clinicLocations[0].address + ", Islampur, Maharashtra, India",
  phoneDisplay: "+91 77983 63387",
  phoneInternational: "+917798363387",
  hours: "By appointment",
  rating: "Contact the clinic",
  reviewCount: "for current availability",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Silver+Oak+Dentistry+Islampur",
};

export const visitSteps = [
  { number: "01", title: "Tell us what matters", description: "Share what brought you in and the questions you would like answered." },
  { number: "02", title: "Understand your oral health", description: "Discuss the assessment with your dental professional." },
  { number: "03", title: "Review your options", description: "Talk through next steps, expected costs and alternatives." },
  { number: "04", title: "Know what happens next", description: "Understand home care instructions and whether follow-up is needed." },
];

export const patientChecklist = [
  "Bring a list of current medicines and known allergies.",
  "Note your symptoms and when they started.",
  "Bring previous dental records or reports, if available.",
  "Ask about treatment options, costs and aftercare.",
];
