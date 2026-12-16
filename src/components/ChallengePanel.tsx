import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Flag,
  Flame,
  HelpCircle,
  MapPin,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { ChallengeMode, CountryData, RegionFilter } from '../types/country';
import { COUNTRIES, formatCompactNumber } from '../utils/countryUtils';
import { getCompassDirection, getGreatCircleDistanceKm } from '../utils/geoMath';

interface ChallengePanelProps {
  pickedMapCountry: CountryData | null;
  pickSeq: number;
  onHighlightState: (correctCca3: string | null, wrongCca3: string | null) => void;
  onInspectCountry: (country: CountryData) => void;
}

interface QuestionRound {
  target: CountryData;
  options: CountryData[];
}

const REGIONS: RegionFilter[] = [
  'All',
  'Europe',
  'Asia',
  'Americas',
  'Africa',
  'Oceania',
];

const MODE_LABELS: Array<{
  id: ChallengeMode;
  label: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: 'pinpoint', label: 'Map Finder', icon: MapPin },
  { id: 'flag', label: 'Flag Sprint', icon: Flag },
  { id: 'capital', label: 'Capital Match', icon: Compass },
];

function buildRound(
  mode: ChallengeMode,
  region: RegionFilter,
  excludeCca3?: string
): QuestionRound {
  const pool = COUNTRIES.filter((c) => {
    if (!c.independent) return false;
    if (region !== 'All' && c.region !== region) return false;
    if (mode === 'capital' && !c.capital.length) return false;
    if (mode === 'pinpoint' && c.area < 8000 && region === 'All') return false;
    return true;
  });

  const safePool = pool.length >= 4 ? pool : COUNTRIES.filter((c) => c.independent);
  const candidates = safePool.filter((c) => c.cca3 !== excludeCca3);
  const pickFrom = candidates.length ? candidates : safePool;
  const target = pickFrom[Math.floor(Math.random() * pickFrom.length)];

  // Choose 3 distractors preferring same region for fair challenge
  const sameRegion = safePool.filter(
    (c) => c.cca3 !== target.cca3 && c.region === target.region
  );
  const distractorPool =
    sameRegion.length >= 3
      ? sameRegion
      : safePool.filter((c) => c.cca3 !== target.cca3);

  const shuffled = distractorPool
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const options = [target, ...shuffled].sort(() => Math.random() - 0.5);
  return { target, options };
}

export const ChallengePanel: React.FC<ChallengePanelProps> = ({
  pickedMapCountry,
  pickSeq,
  onHighlightState,
  onInspectCountry,
}) => {
  const [mode, setMode] = useState<ChallengeMode>('pinpoint');
  const [region, setRegion] = useState<RegionFilter>('All');
  const [round, setRound] = useState<QuestionRound>(() =>
    buildRound('pinpoint', 'All')
  );

  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(() => {
    const saved = Number(window.localStorage.getItem('terra-best-streak') || '0');
    return Number.isFinite(saved) ? saved : 0;
  });

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [pinpointHint, setPinpointHint] = useState<string | null>(null);
  const [showClue, setShowClue] = useState(false);
  const [roundOutcome, setRoundOutcome] = useState<'won' | 'lost' | null>(null);

  const advanceRound = useCallback(
    (nextMode: ChallengeMode = mode, nextRegion: RegionFilter = region) => {
      const next = buildRound(nextMode, nextRegion, round.target.cca3);
      setRound(next);
      setSelectedOption(null);
      setAttemptsLeft(3);
      setPinpointHint(null);
      setShowClue(false);
      setRoundOutcome(null);
      onHighlightState(null, null);
    },
    [mode, region, round.target.cca3, onHighlightState]
  );

  const updateStreak = useCallback(
    (won: boolean) => {
      setAnsweredCount((n) => n + 1);
      if (won) {
        setScore((s) => s + 1);
        setStreak((st) => {
          const next = st + 1;
          if (next > bestStreak) {
            setBestStreak(next);
            window.localStorage.setItem('terra-best-streak', String(next));
          }
          return next;
        });
      } else {
        setStreak(0);
      }
    },
    [bestStreak]
  );

  // Handle direct map clicks when in Map Finder mode
  useEffect(() => {
    if (mode !== 'pinpoint' || !pickedMapCountry || pickSeq === 0 || roundOutcome) {
      return;
    }

    if (pickedMapCountry.cca3 === round.target.cca3) {
      setRoundOutcome('won');
      setPinpointHint(null);
      onHighlightState(round.target.cca3, null);
      updateStreak(true);
    } else {
      const dist = getGreatCircleDistanceKm(
        pickedMapCountry.latlng,
        round.target.latlng
      );
      const dir = getCompassDirection(
        pickedMapCountry.latlng,
        round.target.latlng
      );
      const nextAttempts = attemptsLeft - 1;
      setAttemptsLeft(nextAttempts);

      if (nextAttempts <= 0) {
        setRoundOutcome('lost');
        setPinpointHint(
          `You clicked ${pickedMapCountry.name}. Showing ${round.target.name} on the map.`
        );
        onHighlightState(round.target.cca3, pickedMapCountry.cca3);
        updateStreak(false);
      } else {
        setPinpointHint(
          `That's ${pickedMapCountry.name} — try ~${dist.toLocaleString(
            'en-US'
          )} km ${dir} (${nextAttempts} ${nextAttempts === 1 ? 'try' : 'tries'} left)`
        );
        onHighlightState(null, pickedMapCountry.cca3);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickSeq]);

  const handleSelectOption = (option: CountryData) => {
    if (roundOutcome) return;
    setSelectedOption(option.cca3);
    const won = option.cca3 === round.target.cca3;
    setRoundOutcome(won ? 'won' : 'lost');
    onHighlightState(round.target.cca3, won ? null : option.cca3);
    updateStreak(won);
  };

  const accuracy = useMemo(() => {
    if (!answeredCount) return 0;
    return Math.round((score / answeredCount) * 100);
  }, [score, answeredCount]);

  return (
    <aside className="country-panel challenge-panel" aria-label="Explore Challenges">
      <div className="panel-header">
        <div>
          <div className="panel-region-line">
            <span>Explore Challenge</span>
          </div>
          <h1 className="compare-title">Test Your Atlas Skills</h1>
        </div>
        <button
          type="button"
          className="panel-icon-btn"
          title="Reset session score"
          aria-label="Reset session score"
          onClick={() => {
            setScore(0);
            setAnsweredCount(0);
            setStreak(0);
            advanceRound(mode, region);
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {/* Mode Selector */}
      <div className="challenge-mode-tabs" role="tablist" aria-label="Challenge mode">
        {MODE_LABELS.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`challenge-mode-pill ${active ? 'is-active' : ''}`}
              onClick={() => {
                setMode(m.id);
                advanceRound(m.id, region);
              }}
            >
              <Icon size={13} />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Region Filter */}
      <div className="region-tabs challenge-region-tabs" role="tablist" aria-label="Challenge region">
        {REGIONS.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={region === r}
            className={`region-pill ${region === r ? 'is-active' : ''}`}
            onClick={() => {
              setRegion(r);
              advanceRound(mode, r);
            }}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Score Strip */}
      <div className="challenge-scoreboard">
        <div className="score-stat">
          <span className="score-num">
            {score}/{answeredCount}
          </span>
          <span className="score-lbl">Score ({accuracy}%)</span>
        </div>
        <div className="score-stat">
          <span className="score-num">
            <Flame size={13} className="streak-icon" /> {streak}
          </span>
          <span className="score-lbl">Streak</span>
        </div>
        <div className="score-stat">
          <span className="score-num">
            <Award size={13} className="best-icon" /> {bestStreak}
          </span>
          <span className="score-lbl">Best</span>
        </div>
      </div>

      {/* Prompt Card */}
      <div className="challenge-prompt-card">
        {mode === 'pinpoint' && (
          <>
            <span className="challenge-kicker">Click directly on the world map</span>
            <h2 className="challenge-question">
              Where is <span className="challenge-target">{round.target.name}</span>?
            </h2>
            {!roundOutcome && (
              <div className="challenge-clue-row">
                <button
                  type="button"
                  className="subnav-back"
                  onClick={() => setShowClue((v) => !v)}
                >
                  <HelpCircle size={13} />
                  <span>{showClue ? 'Hide hint' : 'Show hint'}</span>
                </button>
                <span className="attempts-badge">{attemptsLeft} tries left</span>
              </div>
            )}
            {showClue && !roundOutcome && (
              <p className="challenge-hint-text">
                Region: {round.target.subregion || round.target.region}
                {round.target.capital[0] ? ` · Capital: ${round.target.capital[0]}` : ''}
              </p>
            )}
            {pinpointHint && (
              <p className={`challenge-feedback ${roundOutcome === 'lost' ? 'is-error' : ''}`}>
                {pinpointHint}
              </p>
            )}
          </>
        )}

        {mode === 'flag' && (
          <>
            <span className="challenge-kicker">Identify this country flag</span>
            <div className="challenge-flag-showcase">
              <span
                className={`fi fi-${round.target.cca2.toLowerCase()} challenge-flag`}
                aria-label="Mystery country flag"
              />
            </div>
          </>
        )}

        {mode === 'capital' && (
          <>
            <span className="challenge-kicker">Match the capital & currency</span>
            <h2 className="challenge-question">
              Which country has the capital{' '}
              <span className="challenge-target">{round.target.capital[0]}</span>?
            </h2>
            <p className="challenge-hint-text">
              Region: {round.target.subregion || round.target.region}
              {round.target.currencies[0]
                ? ` · Currency: ${round.target.currencies[0].name}`
                : ''}
            </p>
          </>
        )}
      </div>

      {/* Options for Flag & Capital Modes */}
      {mode !== 'pinpoint' && (
        <div className="challenge-options">
          {round.options.map((opt) => {
            const isTarget = opt.cca3 === round.target.cca3;
            const isPicked = opt.cca3 === selectedOption;
            let stateClass = '';
            if (roundOutcome) {
              if (isTarget) stateClass = 'is-correct';
              else if (isPicked) stateClass = 'is-wrong';
            }
            return (
              <button
                key={opt.cca3}
                type="button"
                disabled={Boolean(roundOutcome)}
                className={`challenge-option-btn ${stateClass}`}
                onClick={() => handleSelectOption(opt)}
              >
                <span>{opt.name}</span>
                {roundOutcome && isTarget && <CheckCircle2 size={15} />}
                {roundOutcome && !isTarget && isPicked && <XCircle size={15} />}
              </button>
            );
          })}
        </div>
      )}

      {/* Round Result Footer */}
      {roundOutcome && (
        <div className={`challenge-result-banner ${roundOutcome === 'won' ? 'is-won' : 'is-lost'}`}>
          <div className="result-banner-top">
            <span className="result-banner-title">
              {roundOutcome === 'won' ? 'Correct!' : `Answer: ${round.target.name}`}
            </span>
            <span className="result-banner-facts">
              {round.target.capital[0] ? `${round.target.capital[0]} · ` : ''}
              Pop. {formatCompactNumber(round.target.population)}
            </span>
          </div>
          <div className="result-banner-actions">
            <button
              type="button"
              className="subnav-back"
              onClick={() => onInspectCountry(round.target)}
            >
              View in Atlas
            </button>
            <button
              type="button"
              className="next-round-btn"
              onClick={() => advanceRound(mode, region)}
            >
              <span>Next Question</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {!roundOutcome && (
        <div className="panel-footer">
          <span className="footer-coord">
            {mode === 'pinpoint'
              ? 'Country names hidden while playing'
              : 'Pick one of the 4 options above'}
          </span>
          <button
            type="button"
            className="meta-badge meta-badge-btn"
            onClick={() => advanceRound(mode, region)}
          >
            Skip
          </button>
        </div>
      )}
    </aside>
  );
};
