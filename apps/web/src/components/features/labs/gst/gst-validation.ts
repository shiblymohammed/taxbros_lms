/**
 * GSTIN and amount helpers for the GST practice portal.
 *
 * A GSTIN is 15 characters: 2-digit state code, 10-character PAN, entity number
 * (1-9 or A-Z), the letter Z, and a check digit. The check digit uses the same
 * base-36 weighting as the real system, so a mistyped GSTIN is caught here just
 * as the real portal would catch it.
 */

const GSTIN_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** State / UT codes that can begin a GSTIN (97 = Other Territory, 99 = Centre Jurisdiction). */
const GSTIN_STATE_CODES = new Set<string>([
  ...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, '0')),
  '97',
  '99',
]);

const GSTIN_SHAPE = /^[0-9]{2}[A-Z0-9]{10}[1-9A-Z]Z[0-9A-Z]$/;

/** Check digit for the first 14 characters of a GSTIN. */
export function computeGstinCheckDigit(first14: string): string {
  const base = GSTIN_CHARSET.length;
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const value = GSTIN_CHARSET.indexOf(first14[i]);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / base) + (product % base);
  }
  return GSTIN_CHARSET[(base - (sum % base)) % base];
}

/** Builds a GSTIN with a correct check digit from a state code and PAN. */
export function buildGstin(stateCode: string, pan: string, entity = '1'): string {
  const first14 = `${stateCode.padStart(2, '0')}${pan.toUpperCase()}${entity}Z`;
  return `${first14}${computeGstinCheckDigit(first14)}`;
}

/**
 * Returns an error message in the real portal's wording, or null when the GSTIN is valid.
 */
export function validateGstin(raw: string): string | null {
  const gstin = raw.trim().toUpperCase();
  if (!gstin) return 'GSTIN/UIN is mandatory.';
  if (gstin.length !== 15) return 'GSTIN/UIN must be of 15 characters.';
  if (!GSTIN_SHAPE.test(gstin)) return 'Enter a valid GSTIN/UIN.';
  if (!GSTIN_STATE_CODES.has(gstin.slice(0, 2))) {
    return 'Invalid state code in GSTIN/UIN.';
  }
  if (computeGstinCheckDigit(gstin.slice(0, 14)) !== gstin[14]) {
    return 'Invalid GSTIN/UIN. Please check the check digit (last character).';
  }
  return null;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`;
}

function belowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `${ONES[hundreds]} Hundred` : '', rest ? belowHundred(rest) : '']
    .filter(Boolean)
    .join(' ');
}

/** "Rupees One Lakh Seventy-Five Thousand Only", in the Indian numbering system used on challans. */
export function rupeesInWords(amount: number): string {
  let n = Math.floor(Math.max(0, amount));
  if (n === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh${lakh > 1 ? 's' : ''}`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  return `Rupees ${parts.join(' ')} Only`;
}
