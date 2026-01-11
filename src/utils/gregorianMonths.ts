// Gregorian month names in Arabic
const gregorianMonths = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

// Islamic month names (Hijri) for conversion
const hijriMonths = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
];

export function getGregorianMonthName(monthIndex: number): string {
  return gregorianMonths[monthIndex] || "";
}

export function convertToGregorianMonth(monthString: string, year?: number): string {
  // Try to find which Gregorian month to use based on current date
  const now = new Date();
  const currentYear = year || now.getFullYear();
  
  // Check if it's already a Gregorian month name
  for (let i = 0; i < gregorianMonths.length; i++) {
    if (monthString.includes(gregorianMonths[i])) {
      return monthString; // Already Gregorian
    }
  }
  
  // Check if it's an Islamic month and convert based on position
  for (let i = 0; i < hijriMonths.length; i++) {
    if (monthString.includes(hijriMonths[i])) {
      // Map Islamic month to approximate Gregorian month
      // This is an approximation - actual conversion requires hijri-gregorian conversion
      const islamicToGregorian: { [key: number]: number } = {
        0: 7,  // Muharram ~Aug
        1: 8,  // Safar ~Sep
        2: 9,  // Rabi al-awwal ~Oct
        3: 10, // Rabi al-thani ~Nov
        4: 11, // Jumada al-awwal ~Dec
        5: 0,  // Jumada al-thani ~Jan
        6: 1,  // Rajab ~Feb
        7: 2,  // Sha'ban ~Mar
        8: 3,  // Ramadan ~Apr
        9: 4,  // Shawwal ~May
        10: 5, // Dhu al-Qi'dah ~Jun
        11: 6, // Dhu al-Hijjah ~Jul
      };
      const gregorianMonth = islamicToGregorian[i];
      return `${gregorianMonths[gregorianMonth]} ${currentYear}`;
    }
  }
  
  return monthString; // Return as-is if can't determine
}

export function formatDateWithGregorianMonth(date: Date, options?: Intl.DateTimeFormatOptions): string {
  const monthName = getGregorianMonthName(date.getMonth());
  const day = date.getDate();
  const year = date.getFullYear();
  
  if (options?.weekday) {
    const weekdayFormatter = new Intl.DateTimeFormat("ar-EG", { weekday: options.weekday });
    const weekday = weekdayFormatter.format(date);
    return `${weekday} ${day} ${monthName} ${year}`;
  }
  
  return `${day} ${monthName} ${year}`;
}
