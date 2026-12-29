// Prescription output language preference (UI controls remain in English for clinic staff).
const RX_LANG_KEY = 'dentrx.prescription-language';
let RX_LANGUAGE = 'en';
try {
  RX_LANGUAGE = localStorage.getItem(RX_LANG_KEY) === 'mr' ? 'mr' : 'en';
} catch (_) { RX_LANGUAGE = 'en'; }

const RX_TRANSLATIONS = {
  'Patient name': 'रुग्णाचे नाव',
  'yrs': 'वर्षे',
  'Male': 'पुरुष',
  'Female': 'स्त्री',
  'Other': 'इतर',
  'Reg. No.': 'नोंदणी क्रमांक',
  'Allergies:': 'अॅलर्जी:',
  'Diagnosis:': 'निदान:',
  'Add medicines…': 'औषधे जोडा…',
  'Advice': 'सूचना',
  'Next visit:': 'पुढील भेट:',
  'Prescription': 'प्रिस्क्रिप्शन',
  'Patient:': 'रुग्ण:',
  'Medicines': 'औषधे',
  'Please find your prescription from our clinic attached.': 'आपले प्रिस्क्रिप्शन सोबत जोडले आहे.',
  'After food': 'जेवणानंतर',
  'Before breakfast': 'नाश्त्यापूर्वी',
  '1 hr before food': 'जेवणाच्या १ तास आधी',
  'Rinse 1 min, do not swallow': '१ मिनिट गुळण्या करा; गिळू नका',
  'Gargle, do not swallow': 'गुळण्या करा; गिळू नका',
  'Max 3 tabs/day if pain': 'वेदना असल्यास दिवसातून जास्तीत जास्त ३ गोळ्या',
  'Avoid hot food/drink for 2 hours': '२ तास गरम अन्न किंवा पेय घेणे टाळा',
  'Warm saline rinses 3–4 times a day': 'दिवसातून ३–४ वेळा कोमट मिठाच्या पाण्याने गुळण्या करा',
  'No spitting or rinsing for 24 hrs after extraction': 'दात काढल्यानंतर २४ तास थुंकू नका किंवा गुळण्या करू नका',
  'Soft diet for 2 days': '२ दिवस मऊ आहार घ्या',
  'Brush gently with soft brush': 'मऊ ब्रशने हलक्या हाताने दात घासा',
  'Return immediately if swelling or fever': 'सूज किंवा ताप आल्यास त्वरित क्लिनिकमध्ये या'
};

function rxText(value) {
  const text = String(value ?? '');
  return RX_LANGUAGE === 'mr' ? (RX_TRANSLATIONS[text] || text) : text;
}

function rxAdviceText(value) {
  return String(value ?? '').split('\\n').map(line => rxText(line)).join('\\n');
}

function setPrescriptionLanguage(language) {
  RX_LANGUAGE = language === 'mr' ? 'mr' : 'en';
  try { localStorage.setItem(RX_LANG_KEY, RX_LANGUAGE); } catch (_) { /* preference is optional */ }
  const english = $('rxLangEn'), marathi = $('rxLangMr');
  if (english && marathi) {
    english.classList.toggle('is-active', RX_LANGUAGE === 'en');
    marathi.classList.toggle('is-active', RX_LANGUAGE === 'mr');
    english.setAttribute('aria-pressed', String(RX_LANGUAGE === 'en'));
    marathi.setAttribute('aria-pressed', String(RX_LANGUAGE === 'mr'));
  }
  document.documentElement.lang = RX_LANGUAGE === 'mr' ? 'mr' : 'en';
  if (typeof renderPaper === 'function') renderPaper();
}

$('rxLangEn').addEventListener('click', () => setPrescriptionLanguage('en'));
$('rxLangMr').addEventListener('click', () => setPrescriptionLanguage('mr'));
setPrescriptionLanguage(RX_LANGUAGE);
