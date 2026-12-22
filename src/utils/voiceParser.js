// Multilingual crop, navigation, language & number parser for EN / Telugu / Hindi voice input

const CROP_ALIASES = [
  {
    canonical: 'Guntur Red Chilli',
    category: 'Spices',
    aliases: ['red chilli', 'red chili', 'chilli', 'chili', 'mirchi', 'guntur', 'ఎర్ర మిర్చి', 'మిర్చి', 'మిరప', 'लाल मिर्च', 'मिर्च', 'मिर्ची'],
  },
  {
    canonical: 'Green Chilli',
    category: 'Vegetables',
    aliases: ['green chilli', 'green chili', 'పచ్చిమిర్చి', 'పచ్చి మిర్చి', 'हरी मिर्च'],
  },
  {
    canonical: 'Tomatoes',
    category: 'Vegetables',
    aliases: ['tomato', 'tomatoes', 'టమాటా', 'టమాటాలు', 'టొమాటో', 'టమోటా', 'टमाटर'],
  },
  {
    canonical: 'Onions',
    category: 'Vegetables',
    aliases: ['onion', 'onions', 'ullipaya', 'ఉల్లి', 'ఉల్లిపాయ', 'ఉల్లిపాయలు', 'प्याज', 'प्याज़', 'कांदा'],
  },
  {
    canonical: 'Sona Masoori Rice',
    category: 'Grains',
    aliases: ['sona masoori', 'rice', 'paddy', 'వరి', 'బియ్యం', 'సోనా మసూరి', 'चावल', 'धान'],
  },
  {
    canonical: 'Turmeric',
    category: 'Spices',
    aliases: ['turmeric', 'haldi', 'pasupu', 'పసుపు', 'हल्दी'],
  },
  {
    canonical: 'Brinjal',
    category: 'Vegetables',
    aliases: ['brinjal', 'eggplant', 'baingan', 'vankaya', 'వంకాయ', 'వంకాయలు', 'बैंगन'],
  },
  {
    canonical: 'Okra (Bhindi)',
    category: 'Vegetables',
    aliases: ['okra', 'bhindi', 'ladyfinger', 'lady finger', 'bendakaya', 'బెండకాయ', 'బెండకాయలు', 'भिंडी'],
  },
  {
    canonical: 'Potatoes',
    category: 'Vegetables',
    aliases: ['potato', 'potatoes', 'aloo', 'bangaladumpa', 'బంగాళాదుంప', 'ఆలుగడ్డ', 'आलू'],
  },
  {
    canonical: 'Mangoes (Banganapalli)',
    category: 'Fruits',
    aliases: ['mango', 'mangoes', 'mamidi', 'aam', 'మామిడి', 'మామిడిపండు', 'आम'],
  },
  {
    canonical: 'Bananas',
    category: 'Fruits',
    aliases: ['banana', 'bananas', 'arati', 'kela', 'అరటి', 'అరటిపండు', 'అరటిపళ్ళు', 'केला', 'केले'],
  },
  {
    canonical: 'Groundnut',
    category: 'Oilseeds',
    aliases: ['groundnut', 'peanut', 'peanuts', 'వేరుశెనగ', 'పల్లీ', 'పల్లీలు', 'मूंगफली', 'मूँगफली'],
  },
  {
    canonical: 'Cotton',
    category: 'Fibres',
    aliases: ['cotton', 'patti', 'kapas', 'పత్తి', 'कपास'],
  },
  {
    canonical: 'Maize',
    category: 'Grains',
    aliases: ['maize', 'corn', 'makka', 'మొక్కజొన్న', 'मक्का'],
  },
  {
    canonical: 'Cabbage',
    category: 'Vegetables',
    aliases: ['cabbage', 'gobhi', 'క్యాబేజీ', 'పత్తా గోబీ', 'पत्ता गोभी', 'गोभी'],
  },
];

// Sort longest alias first so "green chilli" matches before "chilli"
const SORTED_ALIASES = CROP_ALIASES.flatMap((c) =>
  c.aliases.map((a) => ({ alias: a.toLowerCase(), canonical: c.canonical, category: c.category }))
).sort((a, b) => b.alias.length - a.alias.length);

export function matchCropFromSpeech(text = '') {
  const normalized = String(text).toLowerCase().trim();
  if (!normalized) return null;

  for (const entry of SORTED_ALIASES) {
    if (normalized.includes(entry.alias)) {
      return { cropName: entry.canonical, category: entry.category };
    }
  }
  return null;
}

/**
 * Parse spoken numbers including Telugu/Hindi/English "quintal" shortcuts & ₹/kg hints.
 * Example: "Tomatoes 120 kg 28 rupees" -> { cropName: 'Tomatoes', category: 'Vegetables', weightKg: 120, pricePerKg: 28 }
 */
export function parseCropDetailsFromSpeech(text = '') {
  const raw = String(text).trim();
  const lower = raw.toLowerCase();
  const cropMatch = matchCropFromSpeech(lower);

  let weightKg = null;
  let pricePerKg = null;

  // Detect quintal phrases first ("2 quintal", "1 క్వింటాల్", "दो क्विंटल")
  const qtlRegex = /(\d+(?:\.\d+)?)\s*(?:quintal|quintals|qtl|క్వింటాల్|క్వింటాళ్ళు|क्विंटल)/i;
  const qtlMatch = lower.match(qtlRegex);
  if (qtlMatch) {
    weightKg = Math.round(Number(qtlMatch[1]) * 100);
  } else if (/(?:one quintal|1 quintal|ఒక క్వింటాల్|एक क्विंटल)/i.test(lower)) {
    weightKg = 100;
  }

  // Detect explicit kg
  const kgRegex = /(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos|kilogram|కిలో|కిలోలు|కేజీ|केजी|किलो)/i;
  const kgMatch = lower.match(kgRegex);
  if (kgMatch) {
    weightKg = Number(kgMatch[1]);
  }

  // Detect explicit price
  const priceRegex = /(?:₹|rs\.?|rupees?|price|ధర|రూపాయలు|రూ\.?|रुपये|रुपए|भाव|दाम)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rs\.?|rupees?|రూపాయలు|रुपये|रुपए)/i;
  const priceMatch = lower.match(priceRegex);
  if (priceMatch) {
    pricePerKg = Number(priceMatch[1] || priceMatch[2]);
  }

  // Fallback: if only bare numbers exist without units, infer first as weight
  if (weightKg === null && pricePerKg === null) {
    const nums = raw.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 1) weightKg = Number(nums[0]);
    if (nums && nums.length >= 2) pricePerKg = Number(nums[1]);
  }

  return {
    cropName: cropMatch?.cropName || '',
    category: cropMatch?.category || '',
    weightKg,
    pricePerKg,
    rawText: raw,
  };
}

/**
 * Parse global voice commands (navigate between pages, switch language, go back, or search crop).
 */
export function parseVoiceCommand(text = '') {
  const lower = String(text).toLowerCase().trim();
  if (!lower) return { type: 'none' };

  // Language switch commands
  if (/(?:telugu|తెలుగు|तेलुगु)/i.test(lower)) {
    return { type: 'language', lang: 'te' };
  }
  if (/(?:hindi|హిందీ|हिन्दी|हिंदी)/i.test(lower)) {
    return { type: 'language', lang: 'hi' };
  }
  if (/(?:english|ఇంగ్లీష్|అంగ్లం|इंग्लिश|अंग्रेजी|अंग्रेज़ी)/i.test(lower)) {
    return { type: 'language', lang: 'en' };
  }

  // Back command
  if (/(?:go back|back|previous|వెనక్కి|తిరిగి|पीछे|वापस)/i.test(lower)) {
    return { type: 'back' };
  }

  // Navigation commands
  if (/(?:mandi|mandis|మండీ|మండీలు|मंडी|मंडियाँ)/i.test(lower)) {
    return { type: 'navigate', view: 'mandi' };
  }
  if (/(?:driver|truck|transport|pool|డ్రైవర్|ట్రక్|రవాణా|ड्राइवर|ट्रक|परिवहन)/i.test(lower)) {
    return { type: 'navigate', view: 'driver' };
  }
  if (/(?:market|marketplace|buy|shop|order|మార్కెట్|కొనండి|కొనుగోలు|बाजार|बाज़ार|खरीद)/i.test(lower)) {
    return { type: 'navigate', view: 'consumer' };
  }
  if (/(?:farmer|farm|sell|crop|రైతు|పంట|అమ్మకం|किसान|फसल|बेच)/i.test(lower)) {
    return { type: 'navigate', view: 'farmer' };
  }

  // Crop search fallback
  const crop = matchCropFromSpeech(lower);
  if (crop) {
    return { type: 'search_crop', cropName: crop.cropName, category: crop.category };
  }

  return { type: 'text', text: String(text).trim() };
}

export function getSpeechLocale(langCode = 'en') {
  if (langCode === 'te') return 'te-IN';
  if (langCode === 'hi') return 'hi-IN';
  return 'en-IN';
}
