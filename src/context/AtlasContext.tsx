import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import type {
  Admin1RegionProperties,
  ChallengeMode,
  CountryData,
  RegionFilter,
  ThemeMode,
} from '../types/country';
import { COUNTRIES, COUNTRIES_BY_CCA3 } from '../utils/countryUtils';
import {
  fetchCountryAdmin1,
  hasAdmin1Map,
  type Admin1Feature,
} from '../utils/regionFacts';

interface ChallengeProgress {
  mode: ChallengeMode;
  region: RegionFilter;
  score: number;
  answeredCount: number;
  streak: number;
  bestStreak: number;
}

interface AtlasContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  advancedMode: boolean;
  toggleAdvancedMode: () => void;
  isGlobe3D: boolean;
  toggleGlobe3D: () => void;

  selectedCountry: CountryData | null;
  viewMode: 'world' | 'detail';
  selectedRegion: Admin1RegionProperties | null;
  detailFeatures: Admin1Feature[];
  isLoadingDetail: boolean;
  detailError: string | null;

  selectCountry: (country: CountryData) => void;
  clearCountrySelection: () => void;
  enterDetailMode: (country: CountryData) => void;
  exitDetailMode: () => void;
  selectRegion: (region: Admin1RegionProperties | null, recenter?: boolean) => void;
  selectRandomCountry: () => void;

  comparedCountries: CountryData[];
  compareWidth: number;
  setCompareWidth: (width: number) => void;
  addCompareCountry: (country: CountryData) => void;
  toggleCompareCountry: (country: CountryData) => void;
  removeCompareCountry: (cca3: string) => void;
  resetCompareDefault: () => void;

  challengeProgress: ChallengeProgress;
  setChallengeModeRegion: (mode: ChallengeMode, region: RegionFilter) => void;
  recordChallengeResult: (won: boolean) => void;
  resetChallengeSession: () => void;
  challengePick: { country: CountryData | null; seq: number };
  triggerChallengePick: (country: CountryData) => void;
  challengeHighlights: { correctCca3: string | null; wrongCca3: string | null };
  setChallengeHighlights: (correctCca3: string | null, wrongCca3: string | null) => void;

  focusRequest: number;
  resetRequest: number;
  detailFocusRequest: number;
  detailResetRequest: number;
  zoomCommand: { type: 'in' | 'out'; seq: number } | null;
  requestZoom: (type: 'in' | 'out') => void;
  requestResetView: (isDetail: boolean) => void;
  requestFocusSelected: () => void;
  requestFocusRegion: () => void;
}

const AtlasContext = createContext<AtlasContextValue | null>(null);

function loadSavedCountry(): CountryData | null {
  try {
    const hashQuery = window.location.hash.split('?')[1] ?? '';
    const params = new URLSearchParams(hashQuery || window.location.search);
    const code = params.get('c')?.toUpperCase();
    if (code && COUNTRIES_BY_CCA3.has(code)) {
      return COUNTRIES_BY_CCA3.get(code) ?? null;
    }
    const stored = window.localStorage.getItem('terra-selected-country');
    if (stored && COUNTRIES_BY_CCA3.has(stored)) {
      return COUNTRIES_BY_CCA3.get(stored) ?? null;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadSavedDetailFlag(country: CountryData | null): boolean {
  if (!country || !hasAdmin1Map(country.cca3)) return false;
  const hashQuery = window.location.hash.split('?')[1] ?? '';
  const params = new URLSearchParams(hashQuery || window.location.search);
  return params.get('view') === 'detail';
}

function getDefaultCompareList(): CountryData[] {
  try {
    const raw = window.localStorage.getItem('terra-compare-codes');
    if (raw) {
      const codes = JSON.parse(raw) as string[];
      const loaded = codes
        .map((c) => COUNTRIES_BY_CCA3.get(c))
        .filter((c): c is CountryData => Boolean(c));
      if (loaded.length >= 1) return loaded.slice(0, 5);
    }
  } catch {
    // fallback to defaults
  }
  return ['JPN', 'FRA']
    .map((code) => COUNTRIES_BY_CCA3.get(code))
    .filter((c): c is CountryData => Boolean(c));
}

function loadSavedCompareWidth(): number {
  const saved = Number(window.localStorage.getItem('terra-compare-width') || '470');
  if (Number.isFinite(saved) && saved >= 360 && saved <= 900) return saved;
  return 470;
}

function loadChallengeProgress(): ChallengeProgress {
  const bestFallback = Number(window.localStorage.getItem('terra-best-streak') || '0');
  try {
    const raw = window.localStorage.getItem('terra-challenge-progress');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChallengeProgress>;
      return {
        mode:
          parsed.mode === 'flag' || parsed.mode === 'capital'
            ? parsed.mode
            : 'pinpoint',
        region: parsed.region || 'All',
        score: Number(parsed.score) || 0,
        answeredCount: Number(parsed.answeredCount) || 0,
        streak: Number(parsed.streak) || 0,
        bestStreak: Math.max(Number(parsed.bestStreak) || 0, bestFallback || 0),
      };
    }
  } catch {
    // fallback
  }
  return {
    mode: 'pinpoint',
    region: 'All',
    score: 0,
    answeredCount: 0,
    streak: 0,
    bestStreak: Number.isFinite(bestFallback) ? bestFallback : 0,
  };
}

export const AtlasProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('terra-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [advancedMode, setAdvancedMode] = useState<boolean>(() => {
    return window.localStorage.getItem('terra-advanced-mode') !== 'false';
  });

  const [isGlobe3D, setIsGlobe3D] = useState<boolean>(() => {
    return window.localStorage.getItem('terra-globe-3d') !== 'false';
  });

  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(
    loadSavedCountry
  );
  const [viewMode, setViewMode] = useState<'world' | 'detail'>(() =>
    loadSavedDetailFlag(loadSavedCountry()) ? 'detail' : 'world'
  );

  const [comparedCountries, setComparedCountries] = useState<CountryData[]>(
    getDefaultCompareList
  );
  const [compareWidth, setCompareWidthState] = useState<number>(
    loadSavedCompareWidth
  );

  const [challengeProgress, setChallengeProgress] = useState<ChallengeProgress>(
    loadChallengeProgress
  );
  const [challengePick, setChallengePick] = useState<{
    country: CountryData | null;
    seq: number;
  }>({ country: null, seq: 0 });
  const [challengeHighlights, setChallengeHighlightsState] = useState<{
    correctCca3: string | null;
    wrongCca3: string | null;
  }>({ correctCca3: null, wrongCca3: null });

  const [focusRequest, setFocusRequest] = useState(0);
  const [resetRequest, setResetRequest] = useState(0);
  const [detailFocusRequest, setDetailFocusRequest] = useState(0);
  const [detailResetRequest, setDetailResetRequest] = useState(0);
  const [zoomCommand, setZoomCommand] = useState<{
    type: 'in' | 'out';
    seq: number;
  } | null>(null);

  const [detailFeatures, setDetailFeatures] = useState<Admin1Feature[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] =
    useState<Admin1RegionProperties | null>(null);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('terra-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem('terra-advanced-mode', String(advancedMode));
  }, [advancedMode]);

  useEffect(() => {
    window.localStorage.setItem('terra-globe-3d', String(isGlobe3D));
  }, [isGlobe3D]);

  useEffect(() => {
    if (selectedCountry) {
      window.localStorage.setItem('terra-selected-country', selectedCountry.cca3);
    } else {
      window.localStorage.removeItem('terra-selected-country');
    }
  }, [selectedCountry]);

  useEffect(() => {
    window.localStorage.setItem(
      'terra-compare-codes',
      JSON.stringify(comparedCountries.map((c) => c.cca3))
    );
  }, [comparedCountries]);

  useEffect(() => {
    window.localStorage.setItem('terra-compare-width', String(compareWidth));
  }, [compareWidth]);

  useEffect(() => {
    window.localStorage.setItem(
      'terra-challenge-progress',
      JSON.stringify(challengeProgress)
    );
    window.localStorage.setItem(
      'terra-best-streak',
      String(challengeProgress.bestStreak)
    );
  }, [challengeProgress]);

  // Load Admin-1 TopoJSON when entering detail mode
  useEffect(() => {
    if (viewMode !== 'detail' || !selectedCountry) {
      return;
    }

    const controller = new AbortController();
    setIsLoadingDetail(true);
    setDetailError(null);
    setDetailFeatures([]);
    setSelectedRegion(null);

    fetchCountryAdmin1(selectedCountry.cca3, controller.signal)
      .then((feats) => {
        if (!controller.signal.aborted) {
          setDetailFeatures(feats);
          setIsLoadingDetail(false);
        }
      })
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError') {
          setDetailError('Internal regional map unavailable for this territory.');
          setIsLoadingDetail(false);
        }
      });

    return () => controller.abort();
  }, [viewMode, selectedCountry]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleGlobe3D = useCallback(() => {
    setIsGlobe3D((prev) => !prev);
  }, []);

  const toggleAdvancedMode = useCallback(() => {
    setAdvancedMode((prev) => {
      const next = !prev;
      if (!next && viewMode === 'detail') {
        setViewMode('world');
        setSelectedRegion(null);
      }
      return next;
    });
  }, [viewMode]);

  const selectCountry = useCallback((country: CountryData) => {
    setSelectedCountry(country);
    setViewMode('world');
    setSelectedRegion(null);
    setFocusRequest((n) => n + 1);
  }, []);

  const clearCountrySelection = useCallback(() => {
    setViewMode('world');
    setSelectedRegion(null);
    setSelectedCountry(null);
    setResetRequest((n) => n + 1);
  }, []);

  const enterDetailMode = useCallback((country: CountryData) => {
    if (!hasAdmin1Map(country.cca3)) return;
    setSelectedCountry(country);
    setSelectedRegion(null);
    setViewMode('detail');
  }, []);

  const exitDetailMode = useCallback(() => {
    setViewMode('world');
    setSelectedRegion(null);
    setFocusRequest((n) => n + 1);
  }, []);

  const selectRegion = useCallback(
    (region: Admin1RegionProperties | null, recenter?: boolean) => {
      setSelectedRegion(region);
      if (recenter) {
        setDetailFocusRequest((n) => n + 1);
      }
    },
    []
  );

  const selectRandomCountry = useCallback(() => {
    const pool = COUNTRIES.filter(
      (c) => c.independent && c.cca3 !== selectedCountry?.cca3
    );
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) selectCountry(pick);
  }, [selectedCountry, selectCountry]);

  const setCompareWidth = useCallback((width: number) => {
    const clamped = Math.max(360, Math.min(920, Math.round(width)));
    setCompareWidthState(clamped);
  }, []);

  const addCompareCountry = useCallback((country: CountryData) => {
    setComparedCountries((prev) => {
      if (prev.some((c) => c.cca3 === country.cca3)) return prev;
      if (prev.length >= 5) return prev;
      return [...prev, country];
    });
  }, []);

  const toggleCompareCountry = useCallback((country: CountryData) => {
    setComparedCountries((prev) => {
      if (prev.some((c) => c.cca3 === country.cca3)) {
        return prev.length > 1
          ? prev.filter((c) => c.cca3 !== country.cca3)
          : prev;
      }
      if (prev.length >= 5) return prev;
      return [...prev, country];
    });
  }, []);

  const removeCompareCountry = useCallback((cca3: string) => {
    setComparedCountries((prev) =>
      prev.length > 1 ? prev.filter((c) => c.cca3 !== cca3) : prev
    );
  }, []);

  const resetCompareDefault = useCallback(() => {
    const defaults = ['JPN', 'FRA']
      .map((code) => COUNTRIES_BY_CCA3.get(code))
      .filter((c): c is CountryData => Boolean(c));
    setComparedCountries(defaults);
  }, []);

  const setChallengeModeRegion = useCallback(
    (mode: ChallengeMode, region: RegionFilter) => {
      setChallengeProgress((prev) => ({ ...prev, mode, region }));
    },
    []
  );

  const recordChallengeResult = useCallback((won: boolean) => {
    setChallengeProgress((prev) => {
      const nextStreak = won ? prev.streak + 1 : 0;
      return {
        ...prev,
        score: won ? prev.score + 1 : prev.score,
        answeredCount: prev.answeredCount + 1,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
    });
  }, []);

  const resetChallengeSession = useCallback(() => {
    setChallengeProgress((prev) => ({
      ...prev,
      score: 0,
      answeredCount: 0,
      streak: 0,
    }));
  }, []);

  const triggerChallengePick = useCallback((country: CountryData) => {
    setChallengePick((prev) => ({ country, seq: prev.seq + 1 }));
  }, []);

  const setChallengeHighlights = useCallback(
    (correctCca3: string | null, wrongCca3: string | null) => {
      setChallengeHighlightsState({ correctCca3, wrongCca3 });
    },
    []
  );

  const requestZoom = useCallback((type: 'in' | 'out') => {
    setZoomCommand((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const requestResetView = useCallback((isDetail: boolean) => {
    if (isDetail) {
      setDetailResetRequest((n) => n + 1);
    } else {
      setResetRequest((n) => n + 1);
    }
  }, []);

  const requestFocusSelected = useCallback(() => {
    setFocusRequest((n) => n + 1);
  }, []);

  const requestFocusRegion = useCallback(() => {
    setDetailFocusRequest((n) => n + 1);
  }, []);

  return (
    <AtlasContext.Provider
      value={{
        theme,
        toggleTheme,
        advancedMode,
        toggleAdvancedMode,
        isGlobe3D,
        toggleGlobe3D,
        selectedCountry,
        viewMode,
        selectedRegion,
        detailFeatures,
        isLoadingDetail,
        detailError,
        selectCountry,
        clearCountrySelection,
        enterDetailMode,
        exitDetailMode,
        selectRegion,
        selectRandomCountry,
        comparedCountries,
        compareWidth,
        setCompareWidth,
        addCompareCountry,
        toggleCompareCountry,
        removeCompareCountry,
        resetCompareDefault,
        challengeProgress,
        setChallengeModeRegion,
        recordChallengeResult,
        resetChallengeSession,
        challengePick,
        triggerChallengePick,
        challengeHighlights,
        setChallengeHighlights,
        focusRequest,
        resetRequest,
        detailFocusRequest,
        detailResetRequest,
        zoomCommand,
        requestZoom,
        requestResetView,
        requestFocusSelected,
        requestFocusRegion,
      }}
    >
      {children}
    </AtlasContext.Provider>
  );
};

export function useAtlas() {
  const ctx = useContext(AtlasContext);
  if (!ctx) {
    throw new Error('useAtlas must be used inside <AtlasProvider>');
  }
  return ctx;
}
