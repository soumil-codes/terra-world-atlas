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
import { useAtlas } from '../context/AtlasContext';
import type { ChallengeMode, CountryData, RegionFilter } from '../types/country';
import { COUNTRIES, formatCompactNumber } from '../utils/countryUtils';
import { getCompassDirection, getGreatCircleDistanceKm } from '../utils/geoMath';

interface ChallengePanelProps {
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
  onInspectCountry,
}) => {
  const {
    challengeProgress,
    setChallengeModeRegion,
    recordChallengeResult,
    resetChallengeSession,
    challengePick,
    setChallengeHighlights,
  } = useAtlas();

  const { mode, region, score, answeredCount, streak, bestStreak } =
    challengeProgress;

  const [round, setRound] = useState<QuestionRound>(() =>
    buildRound(mode, region)
  );
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [pinpointHint, setPinpointHint] = useState<string | null>(null);
  const [showClue, setShowClue] = useState(false);
  const [roundOutcome, setRoundOutcome] = useState<'won' | 'lost' | null>(null);

  // Clear map highlights when leaving Challenges route
  useEffect(() => {
    return () => setChallengeHighlights(null, null);
  }, [setChallengeHighlights]);

  const advanceRound = useCallback(
    (nextMode: ChallengeMode = mode, nextRegion: RegionFilter = region) => {
      const next = buildRound(nextMode, nextRegion, round.target.cca3);
      setRound(next);
      setSelectedOption(null);
      setAttemptsLeft(3);
      setPinpointHint(null);
      setShowClue(false);
      setRoundOutcome(null);
      setChallengeHighlights(null, null);
    },
    [mode, region, round.target.cca3, setChallengeHighlights]
  );

  // Handle direct map clicks when in Map Finder mode
  useEffect(() => {
    if (
      mode !== 'pinpoint' ||
      !challengePick.country ||
      challengePick.seq === 0 ||
      roundOutcome
    ) {
      return;
    }

    const picked = challengePick.country;
    if (picked.cca3 === round.target.cca3) {
      setRoundOutcome('won');
      setPinpointHint(null);
      setChallengeHighlights(round.target.cca3, null);
      recordChallengeResult(true);
    } else {
      const dist = getGreatCircleDistanceKm(picked.latlng, round.target.latlng);
      const dir = getCompassDirection(picked.latlng, round.target.latlng);
      const nextAttempts = attemptsLeft - 1;
      setAttemptsLeft(nextAttempts);

      if (nextAttempts <= 0) {
        setRoundOutcome('lost');
        setPinpointHint(
          `You clicked ${picked.name}. Showing ${round.target.name} on the map.`
        );
        setChallengeHighlights(round.target.cca3, picked.cca3);
        recordChallengeResult(false);
      } else {
        setPinpointHint(
          `That's ${picked.name} — try ~${dist.toLocaleString(
            'en-US'
          )} km ${dir} (${nextAttempts} ${nextAttempts === 1 ? 'try' : 'tries'} left)`
        );
        setChallengeHighlights(null, picked.cca3);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengePick.seq]);

  const handleSelectOption = (option: CountryData) => {
    if (roundOutcome) return;
    setSelectedOption(option.cca3);
    const won = option.cca3 === round.target.cca3;
    setRoundOutcome(won ? 'won' : 'lost');
    setChallengeHighlights(round.target.cca3, won ? null : option.cca3);
    recordChallengeResult(won);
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
            resetChallengeSession();
            advanceRound(mode, region);
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>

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
                setChallengeModeRegion(m.id, region);
                advanceRound(m.id, region);
              }}
            >
              <Icon size={13} />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      <div className="region-tabs challenge-region-tabs" role="tablist" aria-label="Challenge region">
        {REGIONS.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={region === r}
            className={`region-pill ${region === r ? 'is-active' : ''}`}
            onClick={() => {
              setChallengeModeRegion(mode, r);
              advanceRound(mode, r);
            }}
          >
            {r}
          </button>
        ))}
      </div>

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
