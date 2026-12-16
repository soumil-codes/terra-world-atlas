export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
}

export interface CountryData {
  cca2: string;
  cca3: string;
  ccn3: string | null;
  name: string;
  officialName: string;
  nativeName: string | null;
  altSpellings: string[];
  capital: string[];
  region: string;
  subregion: string;
  area: number;
  population: number | null;
  populationYear: string | null;
  currencies: CurrencyInfo[];
  languages: string[];
  borders: string[];
  latlng: [number, number];
  landlocked: boolean;
  independent: boolean;
  unMember: boolean;
  tld: string[];
  callingCode: string | null;
  demonym: string | null;
  timezones: string[];
}

export type ThemeMode = 'light' | 'dark';

export type AppSection =
  | 'atlas'
  | 'compare'
  | 'challenges'
  | 'insights'
  | 'about';

export type ChallengeMode = 'pinpoint' | 'flag' | 'capital';

export type RegionFilter =
  | 'All'
  | 'Africa'
  | 'Americas'
  | 'Asia'
  | 'Europe'
  | 'Oceania';

export interface Admin1RegionProperties {
  id: string;
  name: string;
  localName?: string;
  type: string;
  group?: string;
  code?: string;
  wikidataId?: string;
  wikipedia?: string;
  lat?: number;
  lng?: number;
}

export interface RegionInsight {
  description: string | null;
  summary: string | null;
  capital: string | null;
  population: number | null;
  areaKm2: number | null;
  wikipediaUrl: string | null;
  didYouKnow: string | null;
}
