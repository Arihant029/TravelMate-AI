const CITY_TO_IATA = {
  // India
  mumbai: 'BOM',
  bombay: 'BOM',
  delhi: 'DEL',
  'new delhi': 'DEL',
  goa: 'GOI',
  panaji: 'GOI',
  panjim: 'GOI',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  chennai: 'MAA',
  madras: 'MAA',
  kolkata: 'CCU',
  calcutta: 'CCU',
  hyderabad: 'HYD',
  pune: 'PNQ',
  jaipur: 'JAI',
  kochi: 'COK',
  cochin: 'COK',
  ahmedabad: 'AMD',
  srinagar: 'SXR',
  kashmir: 'SXR',
  jammu: 'IXJ',
  leh: 'IXL',
  ladakh: 'IXL',
  udaipur: 'UDR',
  varanasi: 'VNS',
  amritsar: 'ATQ',
  chandigarh: 'IXC',
  bagdogra: 'IXB',
  darjeeling: 'IXB',
  thiruvananthapuram: 'TRV',
  trivandrum: 'TRV',
  visakhapatnam: 'VTZ',
  lucknow: 'LKO',
  patna: 'PAT',
  bhubaneswar: 'BBI',
  indore: 'IDR',
  guwahati: 'GAU',
  nagpur: 'NAG',
  coimbatore: 'CJB',
  madurai: 'IXM',
  mangalore: 'IXE',
  mangaluru: 'IXE',
  surat: 'STV',
  dehradun: 'DED',
  rishikesh: 'DED',
  'port blair': 'IXZ',
  andaman: 'IXZ',
  kerala: 'COK',
  manali: 'KUU',
  shimla: 'SLV',
  // International
  dubai: 'DXB',
  'abu dhabi': 'AUH',
  singapore: 'SIN',
  bangkok: 'BKK',
  thailand: 'BKK',
  phuket: 'HKT',
  bali: 'DPS',
  denpasar: 'DPS',
  'kuala lumpur': 'KUL',
  london: 'LHR',
  paris: 'CDG',
  tokyo: 'HND',
  japan: 'HND',
  zurich: 'ZRH',
  switzerland: 'ZRH',
  rome: 'FCO',
  italy: 'FCO',
  milan: 'MXP',
  male: 'MLE',
  maldives: 'MLE',
  hanoi: 'HAN',
  vietnam: 'HAN',
  'ho chi minh': 'SGN',
  saigon: 'SGN',
  kathmandu: 'KTM',
  colombo: 'CMB',
  doha: 'DOH',
  'new york': 'JFK',
  'san francisco': 'SFO',
  toronto: 'YYZ',
  sydney: 'SYD',
  melbourne: 'MEL',
  frankfurt: 'FRA',
  amsterdam: 'AMS',
  istanbul: 'IST',
  seoul: 'ICN',
  'hong kong': 'HKG',
  reykjavik: 'KEF',
  iceland: 'KEF',
}

/**
 * Resolves a city/destination string (e.g. "Goa, India" or "BOM") to a 3-letter IATA code.
 * Returns null if no known IATA code matches.
 */
export function resolveCityToIata(input) {
  const raw = String(input || '').trim()
  if (!raw) return null

  if (/^[A-Za-z]{3}$/.test(raw)) {
    return raw.toUpperCase()
  }

  const normalized = raw.toLowerCase().replace(/\s+/g, ' ').trim()
  if (CITY_TO_IATA[normalized]) {
    return CITY_TO_IATA[normalized]
  }

  const primaryPart = normalized.split(',')[0].trim()
  if (CITY_TO_IATA[primaryPart]) {
    return CITY_TO_IATA[primaryPart]
  }

  return null
}
