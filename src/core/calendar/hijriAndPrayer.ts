import type { AppLanguage } from '../types';

export interface CityLocation {
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
}

export const PRESET_CITIES: CityLocation[] = [
  { nameAr: 'مكة المكرمة', nameEn: 'Mecca', lat: 21.4225, lon: 39.8262 },
  { nameAr: 'المدينة المنورة', nameEn: 'Medina', lat: 24.4672, lon: 39.6111 },
  { nameAr: 'الرياض', nameEn: 'Riyadh', lat: 24.7136, lon: 46.6753 },
  { nameAr: 'القاهرة', nameEn: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { nameAr: 'دبي', nameEn: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { nameAr: 'عمان', nameEn: 'Amman', lat: 31.9454, lon: 35.9284 },
  { nameAr: 'إسطنبول', nameEn: 'Istanbul', lat: 41.0082, lon: 28.9784 },
  { nameAr: 'لندن', nameEn: 'London', lat: 51.5072, lon: -0.1276 },
  { nameAr: 'نيويورك', nameEn: 'New York', lat: 40.7128, lon: -74.006 },
];

export const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

export const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  'Shaban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qadah',
  'Dhu al-Hijjah',
];

export interface HijriDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..30
  monthNameAr: string;
  monthNameEn: string;
  formattedAr: string;
  formattedEn: string;
}

export function getHijriDate(date: Date, offsetDays = 0): HijriDateParts {
  const adjusted = new Date(date.getTime() + offsetDays * 86400000);
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(adjusted);
    const day = Number(parts.find((p) => p.type === 'day')?.value || 1);
    const month = Number(parts.find((p) => p.type === 'month')?.value || 1);
    const yearStr = parts.find((p) => p.type === 'year')?.value || '1447';
    const year = Number(yearStr.replace(/\D/g, '')) || 1447;
    const mIdx = Math.max(0, Math.min(11, month - 1));
    const monthNameAr = HIJRI_MONTHS_AR[mIdx];
    const monthNameEn = HIJRI_MONTHS_EN[mIdx];
    return {
      year,
      month,
      day,
      monthNameAr,
      monthNameEn,
      formattedAr: `${day} ${monthNameAr} ${year} هـ`,
      formattedEn: `${day} ${monthNameEn} ${year} AH`,
    };
  } catch {
    return {
      year: 1448,
      month: 1,
      day: 1,
      monthNameAr: HIJRI_MONTHS_AR[0],
      monthNameEn: HIJRI_MONTHS_EN[0],
      formattedAr: '1 محرم 1448 هـ',
      formattedEn: '1 Muharram 1448 AH',
    };
  }
}

export interface IslamicOccasion {
  month: number;
  day: number;
  titleAr: string;
  titleEn: string;
}

export const ISLAMIC_OCCASIONS: IslamicOccasion[] = [
  { month: 1, day: 1, titleAr: 'رأس السنة الهجرية', titleEn: 'Islamic New Year' },
  { month: 1, day: 10, titleAr: 'يوم عاشوراء', titleEn: 'Day of Ashura' },
  { month: 7, day: 27, titleAr: 'الإسراء والمعراج', titleEn: 'Isra and Miraj' },
  { month: 9, day: 1, titleAr: 'بداية شهر رمضان', titleEn: 'Start of Ramadan' },
  { month: 10, day: 1, titleAr: 'عيد الفطر المبارك', titleEn: 'Eid al-Fitr' },
  { month: 12, day: 9, titleAr: 'يوم عرفة', titleEn: 'Day of Arafah' },
  { month: 12, day: 10, titleAr: 'عيد الأضحى المبارك', titleEn: 'Eid al-Adha' },
];

export function getDaysUntilOccasion(
  fromDate: Date,
  targetHijriMonth: number,
  targetHijriDay: number,
  hijriOffset = 0,
): number {
  const current = getHijriDate(fromDate, hijriOffset);
  if (current.month === targetHijriMonth && current.day === targetHijriDay) return 0;

  for (let i = 1; i <= 360; i++) {
    const probe = new Date(fromDate.getTime() + i * 86400000);
    const h = getHijriDate(probe, hijriOffset);
    if (h.month === targetHijriMonth && h.day === targetHijriDay) {
      return i;
    }
  }
  return 0;
}

export interface PrayerTimesResult {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  nextPrayer: {
    key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    labelAr: string;
    labelEn: string;
    time: string;
    minutesRemaining: number;
  };
}

const METHOD_ANGLES: Record<
  'MWL' | 'UmmAlQura' | 'Egyptian' | 'ISNA' | 'Karachi',
  { fajrAngle: number; ishaAngle?: number; ishaMinutesAfterMaghrib?: number }
> = {
  MWL: { fajrAngle: 18, ishaAngle: 17 },
  UmmAlQura: { fajrAngle: 18.5, ishaMinutesAfterMaghrib: 90 },
  Egyptian: { fajrAngle: 19.5, ishaAngle: 17.5 },
  ISNA: { fajrAngle: 15, ishaAngle: 15 },
  Karachi: { fajrAngle: 18, ishaAngle: 18 },
};

function degToRad(d: number) {
  return (d * Math.PI) / 180;
}
function radToDeg(r: number) {
  return (r * 180) / Math.PI;
}

function julianDay(date: Date): number {
  let y = date.getFullYear();
  let m = date.getMonth() + 1;
  const d = date.getDate();
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5;
}

function formatDecimalHours(hours: number): string {
  const normalized = ((hours % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60);
  const hh = m === 60 ? (h + 1) % 24 : h;
  const mm = m === 60 ? 0 : m;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function calculatePrayerTimes(
  date: Date,
  lat: number,
  lon: number,
  method: 'MWL' | 'UmmAlQura' | 'Egyptian' | 'ISNA' | 'Karachi' = 'UmmAlQura',
): PrayerTimesResult {
  const jd = julianDay(date);
  const d = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const l = (q + 1.915 * Math.sin(degToRad(g)) + 0.02 * Math.sin(degToRad(2 * g))) % 360;
  const e = 23.439 - 0.00000036 * d;
  const ra = radToDeg(Math.atan2(Math.cos(degToRad(e)) * Math.sin(degToRad(l)), Math.cos(degToRad(l)))) / 15;
  const eqTime = q / 15 - (((ra % 24) + 24) % 24);
  const fixedEqTime = eqTime > 12 ? eqTime - 24 : eqTime < -12 ? eqTime + 24 : eqTime;
  const decl = radToDeg(Math.asin(Math.sin(degToRad(e)) * Math.sin(degToRad(l))));

  const tzOffsetHours = -date.getTimezoneOffset() / 60;
  const dhuhrHours = 12 + tzOffsetHours - lon / 15 - fixedEqTime;

  const hourAngleForAlt = (altDeg: number): number => {
    const cosHa =
      (Math.sin(degToRad(altDeg)) - Math.sin(degToRad(lat)) * Math.sin(degToRad(decl))) /
      (Math.cos(degToRad(lat)) * Math.cos(degToRad(decl)));
    const clamped = Math.max(-1, Math.min(1, cosHa));
    return radToDeg(Math.acos(clamped)) / 15;
  };

  const params = METHOD_ANGLES[method];
  const fajrHours = dhuhrHours - hourAngleForAlt(-params.fajrAngle);
  const sunriseHours = dhuhrHours - hourAngleForAlt(-0.833);
  const asrAlt = radToDeg(Math.atan(1 / (1 + Math.tan(degToRad(Math.abs(lat - decl))))));
  const asrHours = dhuhrHours + hourAngleForAlt(asrAlt);
  const maghribHours = dhuhrHours + hourAngleForAlt(-0.833);
  const ishaHours = params.ishaMinutesAfterMaghrib
    ? maghribHours + params.ishaMinutesAfterMaghrib / 60
    : dhuhrHours + hourAngleForAlt(-(params.ishaAngle || 17));

  const list: Array<{
    key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    labelAr: string;
    labelEn: string;
    hours: number;
  }> = [
    { key: 'fajr', labelAr: 'الفجر', labelEn: 'Fajr', hours: fajrHours },
    { key: 'sunrise', labelAr: 'الشروق', labelEn: 'Sunrise', hours: sunriseHours },
    { key: 'dhuhr', labelAr: 'الظهر', labelEn: 'Dhuhr', hours: dhuhrHours },
    { key: 'asr', labelAr: 'العصر', labelEn: 'Asr', hours: asrHours },
    { key: 'maghrib', labelAr: 'المغرب', labelEn: 'Maghrib', hours: maghribHours },
    { key: 'isha', labelAr: 'العشاء', labelEn: 'Isha', hours: ishaHours },
  ];

  const nowHours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  let next = list.find((p) => p.hours > nowHours);
  let minutesRemaining = 0;
  if (next) {
    minutesRemaining = Math.max(1, Math.round((next.hours - nowHours) * 60));
  } else {
    next = list[0];
    minutesRemaining = Math.max(1, Math.round((next.hours + 24 - nowHours) * 60));
  }

  return {
    fajr: formatDecimalHours(fajrHours),
    sunrise: formatDecimalHours(sunriseHours),
    dhuhr: formatDecimalHours(dhuhrHours),
    asr: formatDecimalHours(asrHours),
    maghrib: formatDecimalHours(maghribHours),
    isha: formatDecimalHours(ishaHours),
    nextPrayer: {
      key: next.key,
      labelAr: next.labelAr,
      labelEn: next.labelEn,
      time: formatDecimalHours(next.hours),
      minutesRemaining,
    },
  };
}

export function formatTimeRemaining(minutes: number, lang: AppLanguage): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === 'ar') {
    return h > 0 ? `${h} س ${m} د` : `${m} دقيقة`;
  }
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
