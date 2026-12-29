// ---------- prescription composer ----------
const DENTAL_DIAGNOSIS_GROUPS = [
  { id: 'all', en: 'All diagnoses', mr: 'सर्व निदान' },
  { id: 'restorative', en: 'Caries & restorative', mr: 'दंतक्षय व रिस्टोरेटिव्ह' },
  { id: 'pulpal', en: 'Pulp & root', mr: 'पल्प व दाताचे मूळ' },
  { id: 'periodontal', en: 'Gums & periodontal', mr: 'हिरड्या व पेरिओडॉन्टल' },
  { id: 'oral-medicine', en: 'Oral medicine', mr: 'मुखरोग' },
  { id: 'surgery', en: 'Oral surgery', mr: 'मुखशस्त्रक्रिया' },
  { id: 'trauma', en: 'Dental trauma', mr: 'दंत दुखापत' },
  { id: 'pediatric', en: 'Paediatric dentistry', mr: 'बालदंतचिकित्सा' },
  { id: 'tmj', en: 'TMJ & occlusion', mr: 'जबड्याचा सांधा व दातांची जुळणी' },
  { id: 'prosthetic', en: 'Prosthetic & implants', mr: 'कृत्रिम दात व इम्प्लांट' }
];
const DENTAL_DIAGNOSES = [
  { id: 'dental-caries', group: 'restorative', en: 'Dental caries', mr: 'दंत क्षरण (दात किडणे)' },
  { id: 'recurrent-caries', group: 'restorative', en: 'Recurrent caries', mr: 'पुन्हा झालेला दंत क्षरण' },
  { id: 'deep-caries', group: 'restorative', en: 'Deep caries', mr: 'खोल दंत क्षरण' },
  { id: 'early-childhood-caries', group: 'restorative', en: 'Early childhood caries', mr: 'लहान मुलांमधील दंतक्षय' },
  { id: 'arrested-caries', group: 'restorative', en: 'Arrested caries', mr: 'स्थिरावलेला दंतक्षय' },
  { id: 'fractured-restoration', group: 'restorative', en: 'Fractured restoration', mr: 'तुटलेली दातांची फिलिंग' },
  { id: 'failed-restoration', group: 'restorative', en: 'Failed restoration', mr: 'निकामी झालेली फिलिंग' },
  { id: 'cracked-tooth', group: 'restorative', en: 'Cracked tooth syndrome', mr: 'दाताला तडा जाण्याची समस्या' },
  { id: 'enamel-fracture', group: 'restorative', en: 'Enamel fracture', mr: 'एनॅमलचा फ्रॅक्चर' },
  { id: 'dentin-hypersensitivity', group: 'restorative', en: 'Dentin hypersensitivity', mr: 'दातांची अतिसंवेदनशीलता' },
  { id: 'attrition', group: 'restorative', en: 'Attrition', mr: 'दात घासल्यामुळे होणारी झीज' },
  { id: 'abrasion', group: 'restorative', en: 'Abrasion', mr: 'बाह्य घर्षणामुळे दातांची झीज' },
  { id: 'erosion', group: 'restorative', en: 'Erosion', mr: 'आम्लामुळे दातांची झीज' },
  { id: 'fluorosis', group: 'restorative', en: 'Dental fluorosis', mr: 'दंत फ्लोरोसिस' },
  { id: 'enamel-hypoplasia', group: 'restorative', en: 'Enamel hypoplasia', mr: 'एनॅमलची अपुरी वाढ' },
  { id: 'tooth-discoloration', group: 'restorative', en: 'Tooth discoloration', mr: 'दातांचा रंग बदलणे' },

  { id: 'reversible-pulpitis', group: 'pulpal', en: 'Reversible pulpitis', mr: 'प्रतिवर्ती पल्पायटिस' },
  { id: 'symptomatic-irreversible-pulpitis', group: 'pulpal', en: 'Symptomatic irreversible pulpitis', mr: 'लक्षणांसह अपरिवर्तनीय पल्पायटिस' },
  { id: 'asymptomatic-irreversible-pulpitis', group: 'pulpal', en: 'Asymptomatic irreversible pulpitis', mr: 'लक्षणे नसलेला अपरिवर्तनीय पल्पायटिस' },
  { id: 'pulp-necrosis', group: 'pulpal', en: 'Pulp necrosis', mr: 'पल्प नेक्रोसिस' },
  { id: 'previously-initiated-therapy', group: 'pulpal', en: 'Previously initiated endodontic therapy', mr: 'पूर्वी सुरू केलेले रूट कॅनल उपचार' },
  { id: 'previously-treated-tooth', group: 'pulpal', en: 'Previously treated tooth', mr: 'पूर्वी रूट कॅनल उपचार केलेला दात' },
  { id: 'symptomatic-apical-periodontitis', group: 'pulpal', en: 'Symptomatic apical periodontitis', mr: 'मुळाच्या टोकाभोवती लक्षणीय दाह' },
  { id: 'asymptomatic-apical-periodontitis', group: 'pulpal', en: 'Asymptomatic apical periodontitis', mr: 'मुळाच्या टोकाभोवती लक्षणे नसलेला दाह' },
  { id: 'acute-apical-abscess', group: 'pulpal', en: 'Acute apical abscess', mr: 'तीव्र अपिकल फोड' },
  { id: 'chronic-apical-abscess', group: 'pulpal', en: 'Chronic apical abscess', mr: 'दीर्घकालीन अपिकल फोड' },
  { id: 'phoenix-abscess', group: 'pulpal', en: 'Phoenix abscess', mr: 'फिनिक्स फोड' },
  { id: 'external-root-resorption', group: 'pulpal', en: 'External root resorption', mr: 'बाह्य मूळ शोष' },
  { id: 'internal-root-resorption', group: 'pulpal', en: 'Internal root resorption', mr: 'अंतर्गत मूळ शोष' },
  { id: 'pulp-polyp', group: 'pulpal', en: 'Pulp polyp', mr: 'पल्प पॉलिप' },

  { id: 'dental-plaque', group: 'periodontal', en: 'Dental plaque', mr: 'दंत प्लाक' },
  { id: 'calculus', group: 'periodontal', en: 'Dental calculus', mr: 'दातांवरील टार्टर' },
  { id: 'plaque-gingivitis', group: 'periodontal', en: 'Plaque-induced gingivitis', mr: 'दंत प्लाकमुळे झालेला हिरडीचा शोथ' },
  { id: 'periodontitis', group: 'periodontal', en: 'Periodontitis', mr: 'पेरिओडॉन्टायटिस' },
  { id: 'periodontal-abscess', group: 'periodontal', en: 'Periodontal abscess', mr: 'हिरड्यांभोवतीचा फोड' },
  { id: 'necrotizing-gingivitis', group: 'periodontal', en: 'Necrotizing gingivitis', mr: 'नेक्रोटायझिंग जिंजिव्हायटिस' },
  { id: 'necrotizing-periodontitis', group: 'periodontal', en: 'Necrotizing periodontitis', mr: 'नेक्रोटायझिंग पेरिओडॉन्टायटिस' },
  { id: 'gingival-recession', group: 'periodontal', en: 'Gingival recession', mr: 'हिरड्या मागे सरकणे' },
  { id: 'gingival-enlargement', group: 'periodontal', en: 'Gingival enlargement', mr: 'हिरडीची वाढ' },
  { id: 'mucogingival-condition', group: 'periodontal', en: 'Mucogingival condition', mr: 'हिरड्या व श्लेष्मल त्वचेतील विकार' },
  { id: 'tooth-mobility', group: 'periodontal', en: 'Tooth mobility', mr: 'दात हलणे' },
  { id: 'peri-implant-mucositis', group: 'periodontal', en: 'Peri-implant mucositis', mr: 'इम्प्लांटभोवतीच्या हिरड्यांची सूज' },
  { id: 'peri-implantitis', group: 'periodontal', en: 'Peri-implantitis', mr: 'इम्प्लांटभोवतीचा दाह' },

  { id: 'aphthous-stomatitis', group: 'oral-medicine', en: 'Recurrent aphthous stomatitis', mr: 'वारंवार होणारे तोंडातील अल्सर' },
  { id: 'traumatic-ulcer', group: 'oral-medicine', en: 'Traumatic oral ulcer', mr: 'तोंडातील जखमी व्रण' },
  { id: 'oral-candidiasis', group: 'oral-medicine', en: 'Oral candidiasis', mr: 'तोंडातील कँडिडा संसर्ग' },
  { id: 'denture-stomatitis', group: 'oral-medicine', en: 'Denture stomatitis', mr: 'कवळीमुळे झालेली तोंडातील सूज' },
  { id: 'angular-cheilitis', group: 'oral-medicine', en: 'Angular cheilitis', mr: 'ओठांच्या कोपऱ्यातील सूज व भेगा' },
  { id: 'herpes-labialis', group: 'oral-medicine', en: 'Herpes labialis', mr: 'ओठांवरील हर्पिस' },
  { id: 'oral-lichen-planus', group: 'oral-medicine', en: 'Oral lichen planus', mr: 'ओरल लायकेन प्लॅनस' },
  { id: 'oral-submucous-fibrosis', group: 'oral-medicine', en: 'Oral submucous fibrosis', mr: 'तोंडातील उपश्लेष्मल तंतुमयता' },
  { id: 'leukoplakia', group: 'oral-medicine', en: 'Leukoplakia', mr: 'ल्युकोप्लाकिया' },
  { id: 'erythroplakia', group: 'oral-medicine', en: 'Erythroplakia', mr: 'एरिथ्रोप्लाकिया' },
  { id: 'potentially-malignant-disorder', group: 'oral-medicine', en: 'Oral potentially malignant disorder', mr: 'तोंडातील संभाव्य कर्कपूर्व विकार' },
  { id: 'non-healing-ulcer', group: 'oral-medicine', en: 'Non-healing oral ulcer (needs assessment)', mr: 'न भरून येणारा तोंडातील व्रण (तपासणी आवश्यक)' },
  { id: 'suspected-oral-malignancy', group: 'oral-medicine', en: 'Suspected oral malignancy (refer)', mr: 'तोंडाच्या कर्करोगाचा संशय (रेफर करा)' },
  { id: 'geographic-tongue', group: 'oral-medicine', en: 'Geographic tongue', mr: 'जिओग्राफिक जीभ' },
  { id: 'burning-mouth', group: 'oral-medicine', en: 'Burning mouth syndrome', mr: 'तोंडात जळजळ होण्याचा विकार' },
  { id: 'xerostomia', group: 'oral-medicine', en: 'Xerostomia', mr: 'तोंड कोरडे पडणे' },
  { id: 'mucocele', group: 'oral-medicine', en: 'Mucocele', mr: 'म्युकोसील' },
  { id: 'ranula', group: 'oral-medicine', en: 'Ranula', mr: 'रॅन्युला' },
  { id: 'sialolithiasis', group: 'oral-medicine', en: 'Sialolithiasis', mr: 'लाळग्रंथीतील खडा' },
  { id: 'salivary-gland-swelling', group: 'oral-medicine', en: 'Salivary gland swelling', mr: 'लाळग्रंथीची सूज' },

  { id: 'pericoronitis', group: 'surgery', en: 'Pericoronitis', mr: 'अर्धवट उगवलेल्या दाताभोवती हिरड्यांची सूज' },
  { id: 'impacted-third-molar', group: 'surgery', en: 'Impacted third molar', mr: 'अडकलेली अक्कलदाढ' },
  { id: 'retained-root', group: 'surgery', en: 'Retained root', mr: 'शिल्लक राहिलेले दाताचे मूळ' },
  { id: 'radicular-cyst', group: 'surgery', en: 'Radicular cyst', mr: 'रॅडिक्युलर दंत पुटी' },
  { id: 'dentigerous-cyst', group: 'surgery', en: 'Dentigerous cyst', mr: 'डेंटिजरस दंत पुटी' },
  { id: 'odontogenic-infection', group: 'surgery', en: 'Odontogenic infection', mr: 'दातापासून उद्भवलेला संसर्ग' },
  { id: 'odontogenic-abscess', group: 'surgery', en: 'Odontogenic abscess', mr: 'दातापासून उद्भवलेला फोड' },
  { id: 'facial-cellulitis', group: 'surgery', en: 'Facial cellulitis', mr: 'चेहऱ्याच्या मऊ ऊतींचा पसरता संसर्ग' },
  { id: 'trismus', group: 'surgery', en: 'Trismus', mr: 'तोंड उघडण्यास अडचण' },
  { id: 'dry-socket', group: 'surgery', en: 'Alveolar osteitis (dry socket)', mr: 'दात काढल्यानंतरची कोरडी जखम' },
  { id: 'oroantral-communication', group: 'surgery', en: 'Oroantral communication', mr: 'तोंड व मॅक्सिलरी सायनस यांतील जोड' },
  { id: 'delayed-socket-healing', group: 'surgery', en: 'Delayed post-extraction healing', mr: 'दात काढल्यानंतर जखम भरण्यास विलंब' },

  { id: 'crown-fracture-uncomplicated', group: 'trauma', en: 'Uncomplicated crown fracture', mr: 'पल्प न उघडलेला मुकुटाचा फ्रॅक्चर' },
  { id: 'crown-fracture-complicated', group: 'trauma', en: 'Complicated crown fracture', mr: 'पल्प उघड झालेला मुकुटाचा फ्रॅक्चर' },
  { id: 'root-fracture', group: 'trauma', en: 'Root fracture', mr: 'दाताच्या मुळाचा फ्रॅक्चर' },
  { id: 'tooth-concussion', group: 'trauma', en: 'Tooth concussion', mr: 'दाताला झालेला धक्का' },
  { id: 'tooth-subluxation', group: 'trauma', en: 'Tooth subluxation', mr: 'दाताचे सबलक्सेशन' },
  { id: 'lateral-luxation', group: 'trauma', en: 'Lateral luxation', mr: 'दात बाजूला सरकणे' },
  { id: 'extrusive-luxation', group: 'trauma', en: 'Extrusive luxation', mr: 'दात बाहेरच्या दिशेने सरकणे' },
  { id: 'intrusive-luxation', group: 'trauma', en: 'Intrusive luxation', mr: 'दात हाडात आत ढकलला जाणे' },
  { id: 'tooth-avulsion', group: 'trauma', en: 'Tooth avulsion', mr: 'दात पूर्णपणे बाहेर पडणे' },
  { id: 'alveolar-fracture', group: 'trauma', en: 'Alveolar process fracture', mr: 'दातांना आधार देणाऱ्या हाडाचा फ्रॅक्चर' },
  { id: 'soft-tissue-injury', group: 'trauma', en: 'Oral soft-tissue injury', mr: 'तोंडातील मऊ ऊतींची दुखापत' },

  { id: 'retained-primary-tooth', group: 'pediatric', en: 'Retained primary tooth', mr: 'पडायचा राहिलेला दुधाचा दात' },
  { id: 'delayed-eruption', group: 'pediatric', en: 'Delayed tooth eruption', mr: 'दात उगवण्यास विलंब' },
  { id: 'eruption-cyst', group: 'pediatric', en: 'Eruption cyst', mr: 'दात उगवताना तयार होणारी सिस्ट' },
  { id: 'premature-space-loss', group: 'pediatric', en: 'Space loss after premature tooth loss', mr: 'अकाली दात पडल्यामुळे जागा कमी होणे' },

  { id: 'tmd', group: 'tmj', en: 'Temporomandibular disorder', mr: 'जबड्याच्या सांध्याचा विकार' },
  { id: 'myofascial-pain', group: 'tmj', en: 'Myofascial pain dysfunction', mr: 'स्नायूंशी संबंधित चेहऱ्याची वेदना' },
  { id: 'disc-displacement-reduction', group: 'tmj', en: 'Disc displacement with reduction', mr: 'डिस्कचे पुनःस्थितीकरणासह विस्थापन' },
  { id: 'disc-displacement-no-reduction', group: 'tmj', en: 'Disc displacement without reduction', mr: 'डिस्कचे पुनःस्थितीकरणाशिवाय विस्थापन' },
  { id: 'bruxism', group: 'tmj', en: 'Bruxism', mr: 'दात घासणे किंवा घट्ट आवळणे' },
  { id: 'malocclusion', group: 'tmj', en: 'Malocclusion', mr: 'दातांची अयोग्य जुळणी' },
  { id: 'crowding', group: 'tmj', en: 'Dental crowding', mr: 'दातांची गर्दी' },
  { id: 'spacing', group: 'tmj', en: 'Dental spacing', mr: 'दातांमधील फट' },
  { id: 'anterior-open-bite', group: 'tmj', en: 'Anterior open bite', mr: 'पुढील दातांमधील उघडी चावण्याची जागा' },
  { id: 'deep-bite', group: 'tmj', en: 'Deep bite', mr: 'खोल चावा' },
  { id: 'crossbite', group: 'tmj', en: 'Crossbite', mr: 'क्रॉसबाइट' },

  { id: 'partial-edentulism', group: 'prosthetic', en: 'Partial edentulism', mr: 'काही दात नसणे' },
  { id: 'complete-edentulism', group: 'prosthetic', en: 'Complete edentulism', mr: 'सर्व दात नसणे' },
  { id: 'ill-fitting-denture', group: 'prosthetic', en: 'Ill-fitting denture', mr: 'नीट न बसणारी कवळी' },
  { id: 'fractured-denture', group: 'prosthetic', en: 'Fractured denture', mr: 'तुटलेली कवळी' },
  { id: 'denture-trauma', group: 'prosthetic', en: 'Traumatic denture ulcer', mr: 'कवळीमुळे झालेला व्रण' },
  { id: 'crown-decementation', group: 'prosthetic', en: 'Prosthetic crown decementation', mr: 'क्राउनचे सिमेंट सुटणे' }
];
const DENTAL_MEDICINE_GROUPS = [
  { id: 'all', en: 'All medicines', mr: 'सर्व औषधे' },
  { id: 'analgesics', en: 'Pain relief', mr: 'वेदनाशामक' },
  { id: 'oral-care', en: 'Mouth care', mr: 'तोंडाची निगा' },
  { id: 'local-anaesthesia', en: 'Local anaesthesia', mr: 'स्थानिक भूल' },
  { id: 'antimicrobials', en: 'Antibiotics · restricted', mr: 'प्रतिजैविके · मर्यादित वापर' }
];
const DENTAL_MEDICINES = [
  { id: 'paracetamol', name: 'Paracetamol', group: 'analgesics', en: 'Analgesic', mr: 'वेदनाशामक' },
  { id: 'ibuprofen', name: 'Ibuprofen', group: 'analgesics', en: 'NSAID analgesic', mr: 'दाह व वेदना कमी करणारे औषध' },
  { id: 'diclofenac', name: 'Diclofenac', group: 'analgesics', en: 'NSAID analgesic · patient-specific risk review', mr: 'दाह व वेदना कमी करणारे औषध · रुग्णानुसार जोखीम तपासणी' },
  { id: 'clove-oil', name: 'Clove oil', group: 'oral-care', en: 'Traditional dental topical agent', mr: 'दातांसाठी बाह्योपचार' },
  { id: 'chlorhexidine', name: 'Chlorhexidine gluconate mouthwash', group: 'oral-care', en: 'Antiseptic mouthwash', mr: 'जंतुनाशक माउथवॉश' },
  { id: 'povidone-iodine', name: 'Povidone-iodine mouthwash', group: 'oral-care', en: 'Antiseptic mouthwash', mr: 'जंतुनाशक माउथवॉश' },
  { id: 'tannic-acid-gum-paint', name: 'Tannic acid astringent gum paint', group: 'oral-care', en: 'Astringent gum paint', mr: 'हिरड्यांसाठी अॅस्ट्रिंजंट पेंट' },
  { id: 'lignocaine-topical', name: 'Lignocaine 2% topical gel', group: 'local-anaesthesia', en: 'Topical anaesthetic · formulation listed in oral-care pathway', mr: 'बाह्य वापरासाठी स्थानिक भूल देणारे औषध' },
  { id: 'lignocaine-injection', name: 'Lignocaine 2% injection', group: 'local-anaesthesia', en: 'Injectable local anaesthetic · dental professional use', mr: 'इंजेक्शनद्वारे दिले जाणारे स्थानिक भूलकारक' },
  { id: 'amoxicillin', name: 'Amoxicillin', group: 'antimicrobials', en: 'Antibiotic · restricted indication', mr: 'प्रतिजैविक · विशिष्ट कारण असल्यासच' },
  { id: 'metronidazole', name: 'Metronidazole', group: 'antimicrobials', en: 'Antibiotic · restricted indication', mr: 'प्रतिजैविक · विशिष्ट कारण असल्यासच' },
  { id: 'amox-clav', name: 'Amoxicillin + clavulanic acid', group: 'antimicrobials', en: 'Antibiotic · restricted indication', mr: 'प्रतिजैविक · विशिष्ट कारण असल्यासच' }
];
let selectedDiagnosisIds = new Set();
let activeDiagnosisCategory = 'all';
let activeMedicineCategory = 'all';
function catalogLanguage() {
  const languageInput = $('rxLanguage');
  return languageInput && languageInput.value === 'mr' ? 'mr' : 'en';
}
function renderLanguageControl() {
  const language = catalogLanguage();
  const enSelected = language === 'en';
  $('rxLanguageControl').innerHTML =
    '<span id="rxLanguageLabel" class="rx-language-label">Prescription language <small>औषधपत्राची भाषा</small></span>' +
    '<div class="rx-language-buttons" role="group" aria-labelledby="rxLanguageLabel">' +
      '<button type="button" id="langEn" class="rx-language-button" data-rx-language="en" aria-pressed="' + enSelected + '">English</button>' +
      '<button type="button" id="langMr" class="rx-language-button" data-rx-language="mr" aria-pressed="' + !enSelected + '">मराठी</button>' +
    '</div><span class="rx-language-status" role="status" aria-live="polite">' +
      (enSelected ? 'English selected' : 'मराठी आवृत्ती निवडली') + '</span>' +
    '<input type="hidden" id="rxLanguage" value="' + language + '">';
}
function diagnosisLabel(item, language) {
  return item[language] || item.en;
}
function diagnosisText() {
  const language = catalogLanguage();
  const selected = DENTAL_DIAGNOSES.filter(item => selectedDiagnosisIds.has(item.id)).map(item => diagnosisLabel(item, language));
  const custom = $('dx').value.trim();
  return selected.concat(custom ? [custom] : []).join('; ');
}
function renderDiagnosisCatalog() {
  const language = catalogLanguage();
  const query = $('dxSearch').value.trim().toLocaleLowerCase();
  $('dxSearchOptions').innerHTML = DENTAL_DIAGNOSES.map(item =>
    '<option value="' + esc(item.en) + '"></option><option value="' + esc(item.mr) + '"></option>'
  ).join('');
  $('dxCategories').innerHTML =
    '<label for="dxCategorySelect">Browse by dental specialty</label>' +
    '<select id="dxCategorySelect" data-dx-category aria-label="Filter diagnoses by category">' +
    DENTAL_DIAGNOSIS_GROUPS.map(group =>
      '<option value="' + group.id + '"' + (activeDiagnosisCategory === group.id ? ' selected' : '') + '>' +
      esc(group[language] || group.en) + '</option>'
    ).join('') + '</select>';
  const rows = DENTAL_DIAGNOSES.filter(item =>
    (activeDiagnosisCategory === 'all' || item.group === activeDiagnosisCategory) &&
    (!query || (item.en + ' ' + item.mr).toLocaleLowerCase().includes(query))
  );
  $('dxChips').innerHTML = rows.map(item => {
    const selected = selectedDiagnosisIds.has(item.id);
    const primary = diagnosisLabel(item, language);
    const secondary = diagnosisLabel(item, language === 'en' ? 'mr' : 'en');
    return '<button type="button" class="catalog-pill' + (selected ? ' is-selected' : '') +
      '" data-dx-id="' + item.id + '" aria-pressed="' + selected + '">' +
      '<span>' + esc(primary) + '</span><small>' + esc(secondary) + '</small>' +
      '<span class="catalog-pill-state" aria-hidden="true">' + (selected ? '✓' : '+') + '</span></button>';
  }).join('') || '<p class="catalog-empty">No diagnoses match this search.</p>';
  const count = selectedDiagnosisIds.size;
  $('dxSelectionSummary').textContent = count ?
    (language === 'mr' ? count + ' निदाने निवडली' : count + ' diagnosis' + (count === 1 ? '' : 'es') + ' selected') :
    (language === 'mr' ? 'निदान निवडण्यासाठी वरील पर्याय निवडा.' : 'Select one or more diagnoses above.');
}
function renderMedicineCatalog() {
  const language = catalogLanguage();
  const query = $('medCatalogSearch').value.trim().toLocaleLowerCase();
  $('medSearchOptions').innerHTML = DENTAL_MEDICINES.map(item =>
    '<option value="' + esc(item.name) + '"></option><option value="' + esc(item[language] || item.en) + '"></option>'
  ).join('');
  $('medCategories').innerHTML =
    '<label for="medCategorySelect">Browse by medicine type</label>' +
    '<select id="medCategorySelect" data-med-category aria-label="Filter medicines by category">' +
    DENTAL_MEDICINE_GROUPS.map(group =>
      '<option value="' + group.id + '"' + (activeMedicineCategory === group.id ? ' selected' : '') + '>' +
      esc(group[language] || group.en) + '</option>'
    ).join('') + '</select>';
  const rows = DENTAL_MEDICINES.filter(item =>
    (activeMedicineCategory === 'all' || item.group === activeMedicineCategory) &&
    (!query || (item.name + ' ' + item.en + ' ' + item.mr).toLocaleLowerCase().includes(query))
  );
  $('tplChips').innerHTML = rows.map(item => {
    const alreadyAdded = meds.some(m => String(m.n || '').trim().toLocaleLowerCase() === item.name.toLocaleLowerCase());
    return '<button type="button" class="medicine-catalog-pill' + (alreadyAdded ? ' is-added' : '') +
      '" data-medicine-id="' + item.id + '"' + (alreadyAdded ? ' disabled aria-disabled="true"' : '') + '>' +
      '<span><b>' + esc(item.name) + '</b><small>' + esc(item[language] || item.en) + '</small></span>' +
      '<span class="catalog-pill-state" aria-hidden="true">' + (alreadyAdded ? 'Added' : '+ Add') + '</span></button>';
  }).join('') || '<p class="catalog-empty">No medicines match this search.</p>';
  $('medicineCatalogNotice').textContent = activeMedicineCategory === 'antimicrobials'
    ? 'Restricted category: antibiotics are not routine treatment for toothache, pulpitis or uncomplicated gingivitis. Confirm a bacterial indication and current ICMR guidance before selecting.'
    : 'Selecting a medicine adds its name only. Strength, dosage, route, frequency, duration and quantity stay blank for the prescribing clinician to enter. Check patient-specific allergies, medical history, pregnancy status, renal/hepatic risk, bleeding risk and interactions. No interaction or contraindication checker is connected.';
}
function renderAdviceChips() {
  const language = catalogLanguage();
  $('advChips').innerHTML = ADV.map((item, index) =>
    '<button type="button" data-advice-index="' + index + '">' +
    esc(language === 'mr' ? translateStandardAdvice(item) : item) + '</button>'
  ).join('');
}
function renderChips() {
  renderLanguageControl();
  renderDiagnosisCatalog();
  renderMedicineCatalog();
  renderAdviceChips();
}
$('rxLanguageControl').addEventListener('click', event => {
  const button = event.target.closest('[data-rx-language]');
  if (button) setPrescriptionLanguage(button.dataset.rxLanguage);
});
$('dxCategories').addEventListener('change', event => {
  const select = event.target.closest('[data-dx-category]');
  if (!select) return;
  activeDiagnosisCategory = select.value;
  renderDiagnosisCatalog();
});
$('dxChips').addEventListener('click', event => {
  const button = event.target.closest('[data-dx-id]');
  if (!button) return;
  const id = button.dataset.dxId;
  if (selectedDiagnosisIds.has(id)) selectedDiagnosisIds.delete(id);
  else selectedDiagnosisIds.add(id);
  renderDiagnosisCatalog();
  renderPaper();
});
$('dxSearch').addEventListener('input', renderDiagnosisCatalog);
$('medCategories').addEventListener('change', event => {
  const select = event.target.closest('[data-med-category]');
  if (!select) return;
  activeMedicineCategory = select.value;
  renderMedicineCatalog();
});
$('medCatalogSearch').addEventListener('input', renderMedicineCatalog);
$('tplChips').addEventListener('click', event => {
  const button = event.target.closest('[data-medicine-id]');
  if (!button || button.disabled) return;
  const item = DENTAL_MEDICINES.find(medicine => medicine.id === button.dataset.medicineId);
  if (!item) return;
  addMed({ n: item.name });
  if (item.group === 'antimicrobials') {
    toast('Antibiotic name added only. Confirm indication and enter the regimen from current clinical guidance.');
  } else {
    toast(item.name + ' added. Complete all medicine details before saving.');
  }
});
$('advChips').addEventListener('click', event => {
  const button = event.target.closest('[data-advice-index]');
  if (!button) return;
  const item = ADV[Number(button.dataset.adviceIndex)];
  const value = catalogLanguage() === 'mr' ? translateStandardAdvice(item) : item;
  $('advice').value += ($('advice').value ? '\n' : '') + value;
  renderPaper();
});
const RX_TEXT = {
  en: {
    prescription: 'Prescription', patient: 'Patient', date: 'Date', years: 'yrs',
    allergies: 'Allergies', noKnownAllergies: 'No known allergies', notRecorded: 'Not recorded',
    diagnosis: 'Diagnosis', medicines: 'Medicines', generic: 'Generic', strength: 'Strength',
    dosage: 'Dosage', route: 'Route', frequency: 'Frequency', duration: 'Duration',
    quantity: 'Qty', instructions: 'Special instructions', advice: 'Advice',
    nextVisit: 'Next visit', footer: 'Get well soon'
  },
  mr: {
    prescription: 'औषधपत्र', patient: 'रुग्ण', date: 'दिनांक', years: 'वर्षे',
    allergies: 'ॲलर्जी', noKnownAllergies: 'माहितीनुसार कोणतीही ॲलर्जी नाही',
    diagnosis: 'निदान', medicines: 'औषधे', generic: 'औषधाचे जेनेरिक नाव', strength: 'सक्रिय घटकाचे प्रमाण',
    dosage: 'मात्रा', route: 'औषध देण्याचा मार्ग', frequency: 'औषध देण्याची वारंवारता', duration: 'कालावधी',
    quantity: 'एकूण प्रमाण', instructions: 'विशेष सूचना', advice: 'रुग्णांसाठी सूचना',
    nextVisit: 'पुढील भेट', footer: 'लवकर बरे व्हा'
  }
};
const RX_ADVICE_MR = {
  'Avoid hot food/drink for 2 hours': '२ तास गरम अन्न किंवा पेय घेणे टाळा.',
  'Warm saline rinses 3–4 times a day': 'दिवसातून ३–४ वेळा कोमट मिठाच्या पाण्याने चूळ भरा.',
  'No spitting or rinsing for 24 hrs after extraction': 'दात काढल्यानंतर २४ तास थुंकणे किंवा चूळ भरणे टाळा.',
  'Soft diet for 2 days': '२ दिवस मऊ आहार घ्या.',
  'Brush gently with soft brush': 'मऊ टूथब्रशने हलक्या हाताने दात घासा.',
  'Return immediately if swelling or fever': 'सूज किंवा ताप आल्यास त्वरित दवाखान्यात या.'
};
function translateStandardAdvice(text) {
  return RX_ADVICE_MR[text] || text;
}
function prescriptionAdvice(text, language) {
  if (language !== 'mr') return String(text || '');
  return String(text || '').split('\n').map(line => translateStandardAdvice(line)).join('\n');
}
function rxText(language) {
  return RX_TEXT[language === 'mr' ? 'mr' : 'en'];
}
const RX_ROUTE_MR = {
  Oral: 'तोंडावाटे',
  Topical: 'स्थानिक वापरासाठी',
  Buccal: 'गालाच्या आतील बाजूस',
  Sublingual: 'जिभेखाली',
  Inhalation: 'श्वासावाटे',
  Other: 'इतर'
};
function medicineRouteLabel(route, language) {
  return language === 'mr' ? (RX_ROUTE_MR[route] || route) : route;
}
function patientGenderLabel(gender, language) {
  if (language !== 'mr') return gender || '';
  return ({ Male: 'पुरुष', Female: 'स्त्री', Other: 'इतर' })[gender] || gender || '';
}
function allergyLabel(patient, language) {
  const value = String(patient && patient.allergies || '').trim();
  if (!value) return '';
  return value === 'No known allergies' ? rxText(language).noKnownAllergies : value;
}
function setPrescriptionLanguage(language) {
  const selected = language === 'mr' ? 'mr' : 'en';
  if (selected === catalogLanguage()) return;
  $('rxLanguage').value = selected;
  renderChips();
  renderPaper();
}

function emptyMedicine() {
  return { n: '', generic: '', strength: '', dose: '', route: '', frequency: '', duration: '', quantity: '', instructions: '' };
}
function addMed(m = emptyMedicine()) {
  meds.push({ ...emptyMedicine(), ...m });
  lastAdded = meds.length - 1;
  renderMeds(lastAdded);
  renderPaper();
  renderMedicineCatalog();
}
function medicineValue(m, key) {
  if (!m || typeof m !== 'object') return '';
  const legacy = { frequency: 'f', duration: 'd', instructions: 'i' };
  const value = m[key] || (legacy[key] ? m[legacy[key]] : '');
  return value == null ? '' : String(value);
}
function renderMeds(newIdx = -1) {
  const routes = ['', 'Oral', 'Topical', 'Buccal', 'Sublingual', 'Inhalation', 'Other'];
  const fields = [
    ['n', 'Medicine name', 'text', true],
    ['generic', 'Generic name', 'text', false],
    ['strength', 'Strength', 'text', true],
    ['dose', 'Dosage', 'text', true],
    ['route', 'Route', 'select', true],
    ['frequency', 'Frequency', 'text', true],
    ['duration', 'Duration', 'text', true],
    ['quantity', 'Quantity', 'text', true],
    ['instructions', 'Special instructions', 'text', false],
  ];
  $('meds').innerHTML = meds.map((m, i) => `
    <fieldset class="med${i === newIdx ? ' in' : ''}" data-med-index="${i}">
      <legend>Medicine ${i + 1}</legend>
      <div class="med-fields">
        ${fields.map(([key, label, type, required]) => `
          <div class="med-field ${key === 'n' || key === 'instructions' ? 'med-field-wide' : ''}">
            <label for="med-${i}-${key}">${label}${required ? ' *' : ''}</label>
            ${type === 'select'
              ? `<select id="med-${i}-${key}" data-k="${key}" data-i="${i}" ${required ? 'required' : ''}>${routes.map(route => `<option value="${route}" ${medicineValue(m, key) === route ? 'selected' : ''}>${route || 'Select route'}</option>`).join('')}</select>`
              : `<input id="med-${i}-${key}" type="text" data-k="${key}" data-i="${i}" value="${esc(medicineValue(m, key))}" maxlength="160" ${required ? 'required' : ''}>`}
          </div>`).join('')}
      </div>
      <button type="button" class="btn x med-remove" data-del="${i}" aria-label="Remove medicine ${i + 1}">Remove</button>
    </fieldset>`).join('');
  $('meds').querySelectorAll('[data-k]').forEach(el => {
    const update = () => {
      meds[Number(el.dataset.i)][el.dataset.k] = el.value;
      lastAdded = -1;
      renderPaper();
    };
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  $('meds').querySelectorAll('[data-del]').forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.del);
    meds.splice(index, 1);
    lastAdded = -1;
    renderMeds();
    renderPaper();
    renderMedicineCatalog();
  }));
}
$('addMed').onclick = () => addMed();

function syncAllergyInput(render = true) {
  const status = $('pAllStatus').value;
  const known = status === 'known';
  $('pAll').disabled = !known;
  $('pAll').required = false;
  $('pAll').placeholder = known ? 'Enter documented allergy details' : 'Select Known allergies to enter details';
  if (render) renderPaper();
}
$('pAllStatus').addEventListener('change', () => syncAllergyInput());
const curPatient = () => ({
  name: $('pName').value.trim(),
  phone: $('pPhone').value.trim(),
  age: $('pAge').value,
  gender: $('pGen').value,
  allergies: $('pAllStatus').value === 'none' ? 'No known allergies' : $('pAllStatus').value === 'known' ? $('pAll').value.trim() : '',
  allergyStatus: $('pAllStatus').value,
  diabetesStatus: $('pDiabetes').value,
  hypertensionStatus: $('pHypertension').value,
  bpSystolic: $('pBpSystolic').value.trim(),
  bpDiastolic: $('pBpDiastolic').value.trim(),
  glucoseType: $('pGlucoseType').value,
  glucoseValue: $('pGlucose').value.trim(),
  hba1c: $('pHbA1c').value.trim(),
  vitalsRecordedAt: ''
});
function hasClinicalMeasurements(patient) {
  return Boolean(patient && (patient.bpSystolic || patient.bpDiastolic || patient.glucoseValue || patient.hba1c));
}
function patientRecordIssues(patient) {
  const issues = [];
  if (patient.allergyStatus === 'known' && !String(patient.allergies || '').trim()) issues.push('Enter the documented allergy details, or change the allergy status.');
  const systolic = String(patient.bpSystolic || '').trim();
  const diastolic = String(patient.bpDiastolic || '').trim();
  if (Boolean(systolic) !== Boolean(diastolic)) issues.push('Enter both systolic and diastolic blood pressure values, or leave both blank.');
  if (systolic && (!Number.isFinite(Number(systolic)) || Number(systolic) < 1 || Number(systolic) > 400)) issues.push('Check the systolic blood pressure value (mmHg).');
  if (diastolic && (!Number.isFinite(Number(diastolic)) || Number(diastolic) < 1 || Number(diastolic) > 300)) issues.push('Check the diastolic blood pressure value (mmHg).');
  const glucose = String(patient.glucoseValue || '').trim();
  const glucoseType = String(patient.glucoseType || '').trim();
  if (Boolean(glucose) !== Boolean(glucoseType)) issues.push('Select a glucose reading type and enter its mg/dL value together.');
  if (glucose && (!Number.isFinite(Number(glucose)) || Number(glucose) < 1 || Number(glucose) > 1500)) issues.push('Check the blood glucose value (mg/dL).');
  const hba1c = String(patient.hba1c || '').trim();
  if (hba1c && (!Number.isFinite(Number(hba1c)) || Number(hba1c) < 0 || Number(hba1c) > 30)) issues.push('Check the HbA1c value (%).');
  return issues;
}
function patientMedicalSummary(patient) {
  const p = patient || {};
  const rows = [];
  const allergyText = p.allergies || (p.allergyStatus === 'none' ? 'No known allergies' : p.allergyStatus === 'known' ? 'Known allergies — details not recorded' : 'Not recorded');
  rows.push('Allergy: ' + allergyText);
  if (p.diabetesStatus === 'yes') rows.push('Diabetes reported');
  else if (p.diabetesStatus === 'no') rows.push('No known diabetes');
  if (p.hypertensionStatus === 'yes') rows.push('Hypertension reported');
  else if (p.hypertensionStatus === 'no') rows.push('No known hypertension');
  if (p.bpSystolic && p.bpDiastolic) rows.push('BP ' + p.bpSystolic + '/' + p.bpDiastolic + ' mmHg');
  const glucoseNames = { fasting: 'Fasting glucose', random: 'Random glucose', postprandial: '2-hour post-meal glucose' };
  if (p.glucoseValue && p.glucoseType) rows.push((glucoseNames[p.glucoseType] || 'Blood glucose') + ' ' + p.glucoseValue + ' mg/dL');
  if (p.hba1c) rows.push('HbA1c ' + p.hba1c + '%');
  if (p.vitalsRecordedAt) rows.push('Last measured ' + new Date(p.vitalsRecordedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }));
  return rows.join(' · ');
}
const curRx = () => ({
  date: today(),
  language: $('rxLanguage').value === 'mr' ? 'mr' : 'en',
  patient: curPatient(),
  dx: diagnosisText(),
  meds: meds.map(m => ({
    ...m,
    frequency: medicineValue(m, 'frequency'),
    duration: medicineValue(m, 'duration'),
    instructions: medicineValue(m, 'instructions'),
  })),
  advice: $('advice').value.trim(),
  follow: $('follow').value
});
function medicineIssues(list) {
  const issues = [];
  const required = ['n', 'strength', 'dose', 'route', 'frequency', 'duration', 'quantity'];
  list.forEach((medicine, index) => {
    const missing = required.filter(key => !medicineValue(medicine, key).trim());
    if (missing.length) issues.push(`Medicine ${index + 1}: missing ${missing.map(key => ({ n: 'name', dose: 'dosage', frequency: 'frequency', duration: 'duration', quantity: 'quantity', strength: 'strength', route: 'route' }[key] || key)).join(', ')}`);
  });
  const seen = new Set();
  list.forEach((medicine, index) => {
    const name = medicineValue(medicine, 'n').trim();
    const strength = medicineValue(medicine, 'strength').trim();
    const key = `${name.toLowerCase()}|${strength.toLowerCase()}`;
    if (name && seen.has(key)) issues.push(`Possible duplicate medicine at entry ${index + 1}: ${name}`);
    if (name) seen.add(key);
  });
  return issues;
}
function paperHTML(r) {
  const s = db.settings, p = r.patient, L = rxText(r.language);
  const allergies = allergyLabel(p, r.language);
  const advice = prescriptionAdvice(r.advice, r.language);
  return `
   <div class="hd"><div class="cn">${esc(s.clinic)}</div>
    <div class="dn"><b>${esc(s.doc)}</b>${s.qual ? `, ${esc(s.qual)}` : ''}${s.reg ? ` · Reg. No. ${esc(s.reg)}` : ''}</div>
    <small>${esc(s.addr)}${s.phone ? ' · ' + esc(s.phone) : ''}</small><div class="gold"></div></div>
   <div class="meta"><span><b>${L.patient}:</b> ${esc(p.name) || '—'}${p.age ? `, ${esc(p.age)} ${L.years}` : ''}${p.gender ? `, ${esc(patientGenderLabel(p.gender, r.language))}` : ''}</span><span><b>${L.date}:</b> ${esc(r.date)}</span></div>
   ${allergies ? `<div class="meta"><span><b>${L.allergies}:</b> ${esc(allergies)}</span></div>` : ''}
   ${r.dx ? `<div class="meta"><span><b>${L.diagnosis}:</b> ${esc(r.dx)}</span></div>` : ''}
   <div class="rx">℞</div>
   <div class="rx-section-title">${L.medicines}</div>
   <ol>${r.meds.map(m => {
     const details = [
       m.generic ? `${L.generic}: ${m.generic}` : '',
       m.strength ? `${L.strength}: ${m.strength}` : '',
       m.dose ? `${L.dosage}: ${m.dose}` : '',
       m.route ? `${L.route}: ${medicineRouteLabel(m.route, r.language)}` : '',
       medicineValue(m, 'frequency') ? `${L.frequency}: ${medicineValue(m, 'frequency')}` : '',
       medicineValue(m, 'duration') ? `${L.duration}: ${medicineValue(m, 'duration')}` : '',
       m.quantity ? `${L.quantity}: ${m.quantity}` : '',
     ].filter(Boolean).join(' · ');
     const instructions = medicineValue(m, 'instructions');
     return `<li><b>${esc(m.n)}</b><br><span>${esc(details)}</span>${instructions ? `<br><small>${L.instructions}: ${esc(instructions)}</small>` : ''}</li>`;
   }).join('') || '<li style="color:#aaa;list-style:none;margin-left:-22px">Add medicines…</li>'}</ol>
   ${advice ? `<div class="adv"><b>${L.advice}</b><br>${esc(advice).replace(/\n/g, '<br>')}</div>` : ''}
   ${r.follow ? `<p><b>${L.nextVisit}:</b> ${fmtDate(r.follow)}</p>` : ''}
   <div class="sig"><b>${esc(s.doc)}</b><br><small>${esc(s.qual)}</small></div>
   <div class="ft">${L.footer} · ${esc(s.clinic)}</div>`;
}
function renderPaper() {
  const r = curRx();
  const issues = medicineIssues(r.meds);
  const html = issues.length ? `<div class="warn" role="alert"><b>Medicine details need attention</b><ul>${issues.map(issue => `<li>${esc(issue)}</li>`).join('')}</ul><span>No drug-interaction checking is enabled.</span></div>` : '';
  if ($('warns').innerHTML !== html) $('warns').innerHTML = html;
  $('paper').setAttribute('lang', r.language === 'mr' ? 'mr' : 'en');
  $('paper').innerHTML = paperHTML(r);
  if (lastAdded >= 0) { const li = $('paper').querySelectorAll('ol li')[lastAdded]; if (li) li.classList.add('new'); lastAdded = -1 }
}
['pName', 'pPhone', 'pAge', 'pGen', 'pAll', 'dx', 'advice', 'follow'].forEach(id => $(id).addEventListener('input', renderPaper));
['pDiabetes', 'pHypertension', 'pBpSystolic', 'pBpDiastolic', 'pGlucoseType', 'pGlucose', 'pHbA1c'].forEach(id => $(id).addEventListener('change', () => {
  $('pMedicalStatus').textContent = 'Current readings will be saved with this visit. Record BP as systolic and diastolic; pair each glucose result with its reading type. No automatic interpretation is applied.';
}));

function renderPatientSelect() {
  $('pDl').innerHTML = db.patients.map(p => `<option value="${esc(p.name)} (${esc(p.phone)})"></option>`).join('');
}
const pickSaved = () => {
  const v = $('pSel').value.trim().toLowerCase(); if (!v) return;
  const p = db.patients.find(x => `${x.name} (${x.phone})`.toLowerCase() === v);
  if (p) { fillPatient(p); $('pSel').blur() }
};
$('pSel').addEventListener('input', pickSaved); $('pSel').addEventListener('change', pickSaved);
function fillPatient(p) {
  $('pName').value = p.name;
  $('pPhone').value = p.phone;
  $('pAge').value = p.age || '';
  $('pGen').value = p.gender || 'Male';
  $('pAllStatus').value = p.allergyStatus || (p.allergies === 'No known allergies' ? 'none' : p.allergies ? 'known' : 'unknown');
  $('pAll').value = p.allergies === 'No known allergies' ? '' : p.allergies || '';
  $('pDiabetes').value = p.diabetesStatus || 'unknown';
  $('pHypertension').value = p.hypertensionStatus || 'unknown';
  // Previous readings stay in the patient summary; they are not copied into a new visit.
  $('pBpSystolic').value = '';
  $('pBpDiastolic').value = '';
  $('pGlucoseType').value = '';
  $('pGlucose').value = '';
  $('pHbA1c').value = '';
  $('pMedicalStatus').textContent = p.vitalsRecordedAt
    ? 'Previous record: ' + patientMedicalSummary(p) + '. These readings are historical; re-enter them only after measuring again during this visit.'
    : 'Blood pressure and glucose readings are saved with this visit. The app does not interpret or classify results.';
  syncAllergyInput(false);
  renderPaper();
}
function upsertPatient(p) {
  const key = normPhone(p.phone);
  const i = db.patients.findIndex(x => normPhone(x.phone) === key && String(x.name || '').trim().toLowerCase() === String(p.name || '').trim().toLowerCase());
  let obj;
  if (i >= 0) {
    const existing = db.patients[i];
    obj = {
      ...existing,
      ...p,
      // Unspecified status/readings must not erase the most recently documented patient history.
      allergies: String(p.allergies || '').trim() ? p.allergies : existing.allergies || '',
      allergyStatus: p.allergyStatus && p.allergyStatus !== 'unknown' ? p.allergyStatus : existing.allergyStatus || (existing.allergies === 'No known allergies' ? 'none' : existing.allergies ? 'known' : 'unknown'),
      diabetesStatus: p.diabetesStatus && p.diabetesStatus !== 'unknown' ? p.diabetesStatus : existing.diabetesStatus || 'unknown',
      hypertensionStatus: p.hypertensionStatus && p.hypertensionStatus !== 'unknown' ? p.hypertensionStatus : existing.hypertensionStatus || 'unknown',
      bpSystolic: p.bpSystolic || existing.bpSystolic || '',
      bpDiastolic: p.bpDiastolic || existing.bpDiastolic || '',
      glucoseType: p.glucoseValue ? p.glucoseType : existing.glucoseType || '',
      glucoseValue: p.glucoseValue || existing.glucoseValue || '',
      hba1c: p.hba1c || existing.hba1c || '',
      vitalsRecordedAt: hasClinicalMeasurements(p) ? p.vitalsRecordedAt : existing.vitalsRecordedAt || ''
    };
    db.patients[i] = obj;
  } else { obj = { ...p, uid: uuid() }; db.patients.push(obj) }
  return mark(obj);
}
