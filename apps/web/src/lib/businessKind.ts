/**
 * What a company does, in a handful of plain groups. The research writes a sector in its own words ("Telecom billing
 * software"), which is good to read but never twice the same, so it can't group anything by itself.
 */
export type BusinessKind = 'tech' | 'health' | 'shops' | 'makers' | 'money' | 'services' | 'other';

export const BUSINESS_KINDS: { id: BusinessKind; label: string }[] = [
  { id: 'tech', label: 'Software and tech' },
  { id: 'health', label: 'Health' },
  { id: 'shops', label: 'Food, shops and brands' },
  { id: 'makers', label: 'Makers and builders' },
  { id: 'money', label: 'Money and payments' },
  { id: 'services', label: 'People and services' },
  { id: 'other', label: 'Everything else' },
];

/** First match wins, so the order matters: "Payment software" is about money, "Healthcare schools" are schools. */
const WORDS: [BusinessKind, RegExp][] = [
  ['money', /\b(financ\w*|payments?|invest\w*|asset management|mortgages?|insur\w*|bank\w*|lending|wealth)\b/],
  ['services', /\b(schools?|education|training|staffing|legal|law|consult\w*|services)\b/],
  ['tech', /\b(software|technology|telematics|data|internet|cloud|cyber\w*|semiconductors?|telecom\w*|record keeping|ai)\b/],
  ['health', /\b(medical|health\w*|biotech\w*|pharma\w*|drugs?|dental|hospitals?|clinics?|diagnostics?)\b/],
  ['shops', /\b(retail\w*|foods?|groc\w*|drinks?|beverages?|cosmetics|beauty|clothing|apparel|fashion|re-commerce|e-commerce|consumer|restaurants?(?! packaging))\b/],
  ['makers', /\b(manufactur\w*|industrial|products|equipment|machin\w*|instruments?|lighting|radios?|concrete|packaging|robot\w*|home ?build\w*|construction|power|testing|engineering|aerospace|electronics)\b/],
];

export function businessKind(sector: string | undefined): BusinessKind {
  const all = (sector ?? '').toLowerCase();
  // What's in brackets explains the words before it ("prepaid cards and drug copay help"): only a second try.
  for (const words of [all.replace(/\([^)]*\)/g, ' '), all]) {
    const hit = WORDS.find(([, re]) => re.test(words));
    if (hit) return hit[0];
  }
  return 'other';
}
