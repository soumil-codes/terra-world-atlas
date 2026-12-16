import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-50m.json';
import type { AppSection, CountryData } from '../types/country';
import { resolveFeatureCountry } from '../utils/countryUtils';
import { getCompareColor } from '../utils/geoMath';

interface WorldMapProps {
  activeSection: AppSection;
  selectedCountry: CountryData | null;
  comparedCountries: CountryData[];
  challengeHighlights: {
    correctCca3: string | null;
    wrongCca3: string | null;
  };
  advancedMode: boolean;
  hasSidePanel: boolean;
  onSelectCountry: (country: CountryData) => void;
  onToggleCompareCountry: (country: CountryData) => void;
  onChallengePickCountry: (country: CountryData) => void;
  onEnterDetailMode: (country: CountryData) => void;
  focusRequest: number;
  resetRequest: number;
  zoomCommand: { type: 'in' | 'out'; seq: number } | null;
}

interface CountryFeature extends GeoJSON.Feature<GeoJSON.Geometry> {
  id?: string | number;
  properties: {
    name?: string;
  };
}

interface TooltipState {
  country: CountryData;
  x: number;
  y: number;
}

const ANT_MERIDIAN_ZOOM_OVERRIDES: Record<string, number> = {
  RUS: 2.3,
  USA: 2.5,
  FRA: 4.5,
  NZL: 4.6,
  FJI: 6.2,
  KIR: 4.5,
};

export const WorldMap: React.FC<WorldMapProps> = ({
  activeSection,
  selectedCountry,
  comparedCountries,
  challengeHighlights,
  advancedMode,
  hasSidePanel,
  onSelectCountry,
  onToggleCompareCountry,
  onChallengePickCountry,
  onEnterDetailMode,
  focusRequest,
  resetRequest,
  zoomCommand,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomLayerRef = useRef<SVGGElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const lastTapRef = useRef<{ cca3: string; time: number; wasFocused: boolean } | null>(null);

  const [size, setSize] = useState({ width: 1280, height: 760 });
  const [zoomScale, setZoomScale] = useState(1);
  const [hoveredCca3, setHoveredCca3] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // Parse TopoJSON geometries once
  const { features, featureByCca3 } = useMemo(() => {
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const fc = feature(topology, topology.objects.countries) as GeoJSON.FeatureCollection<
      GeoJSON.Geometry,
      { name?: string }
    >;

    const byCca3 = new Map<string, CountryFeature>();
    const list = fc.features as CountryFeature[];

    for (const f of list) {
      const resolved = resolveFeatureCountry(f.id, f.properties?.name);
      if (resolved) {
        const existing = byCca3.get(resolved.cca3);
        if (!existing || d3.geoArea(f) > d3.geoArea(existing)) {
          byCca3.set(resolved.cca3, f);
        }
      }
    }

    return { features: list, featureByCca3: byCca3 };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Natural Earth projection fitted cleanly inside open canvas
  const { projection, pathGenerator, spherePath, graticulePath } = useMemo(() => {
    const padLeft = size.width >= 920 ? 96 : 24;
    let padRight = 28;
    if (size.width >= 920 && hasSidePanel) {
      if (activeSection === 'compare') {
        padRight = comparedCountries.length > 2 ? 660 : 500;
      } else {
        padRight = 420;
      }
    }
    const padY = Math.max(28, size.height * 0.045);

    const proj = d3.geoNaturalEarth1().fitExtent(
      [
        [padLeft, padY],
        [Math.max(padLeft + 300, size.width - padRight), Math.max(padY + 200, size.height - padY)],
      ],
      { type: 'Sphere' }
    );
    const gen = d3.geoPath(proj);
    return {
      projection: proj,
      pathGenerator: gen,
      spherePath: gen({ type: 'Sphere' }) ?? '',
      graticulePath: gen(d3.geoGraticule10()) ?? '',
    };
  }, [size.width, size.height, hasSidePanel, activeSection, comparedCountries.length]);

  const renderedPaths = useMemo(() => {
    return features.map((f, index) => {
      const country = resolveFeatureCountry(f.id, f.properties?.name);
      const d = pathGenerator(f) ?? '';
      return {
        key: `${country?.cca3 ?? f.id ?? 'x'}-${index}`,
        d,
        country,
        rawName: f.properties?.name ?? '',
      };
    });
  }, [features, pathGenerator]);

  useEffect(() => {
    const svgEl = svgRef.current;
    const layerEl = zoomLayerRef.current;
    if (!svgEl || !layerEl) return;

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 16])
      .translateExtent([
        [-size.width * 0.25, -size.height * 0.25],
        [size.width * 1.25, size.height * 1.25],
      ])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        const { x, y, k } = event.transform;
        layerEl.setAttribute('transform', `translate(${x},${y}) scale(${k})`);
        setZoomScale(k);
      });

    zoomBehaviorRef.current = zoom;
    const selection = d3.select(svgEl);
    selection.call(zoom);
    selection.on('dblclick.zoom', null);

    return () => {
      selection.on('.zoom', null);
    };
  }, [size.width, size.height]);

  // Helper to smoothly zoom to a specific country
  const flyToCountry = (target: CountryData) => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    const isDesktop = size.width >= 920;
    const leftReserve = isDesktop ? 84 : 0;
    const rightReserve = isDesktop && hasSidePanel ? 420 : 0;
    const availableWidth = Math.max(240, size.width - leftReserve - rightReserve);
    const targetCenterX = leftReserve + availableWidth / 2;
    const targetCenterY = isDesktop ? size.height / 2 : size.height * 0.36;

    const feat = featureByCca3.get(target.cca3);
    let cx: number | null = null;
    let cy: number | null = null;
    let scale = 3.5;

    if (feat) {
      const [[x0, y0], [x1, y1]] = pathGenerator.bounds(feat);
      const dx = x1 - x0;
      const dy = y1 - y0;

      if (dx > size.width * 0.55 && target.latlng) {
        const pt = projection([target.latlng[1], target.latlng[0]]);
        if (pt) {
          cx = pt[0];
          cy = pt[1];
          scale = ANT_MERIDIAN_ZOOM_OVERRIDES[target.cca3] ?? 2.8;
        }
      } else if (Number.isFinite(dx) && Number.isFinite(dy) && dx > 0 && dy > 0) {
        cx = (x0 + x1) / 2;
        cy = (y0 + y1) / 2;
        const maxScale = target.area < 5000 ? 11 : 8;
        scale = Math.max(
          1.8,
          Math.min(maxScale, 0.52 / Math.max(dx / availableWidth, dy / size.height))
        );
      }
    }

    if (cx === null || cy === null) {
      const pt = projection([target.latlng[1], target.latlng[0]]);
      if (!pt) return;
      cx = pt[0];
      cy = pt[1];
      scale = target.area < 5000 ? 9 : 4.2;
    }

    const tx = targetCenterX - scale * cx;
    const ty = targetCenterY - scale * cy;

    d3.select(svgEl)
      .transition()
      .duration(720)
      .ease(d3.easeCubicOut)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  };

  // Focus selected country in Atlas or Insights mode
  useEffect(() => {
    if (
      (activeSection === 'atlas' || activeSection === 'insights') &&
      selectedCountry
    ) {
      flyToCountry(selectedCountry);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry, focusRequest, activeSection]);

  // Focus answered country in Challenge mode
  useEffect(() => {
    if (activeSection === 'challenges' && challengeHighlights.correctCca3) {
      const target = comparedCountries.find(() => false);
      void target;
      const feat = featureByCca3.get(challengeHighlights.correctCca3);
      if (feat) {
        const resolved = resolveFeatureCountry(feat.id, feat.properties?.name);
        if (resolved) flyToCountry(resolved);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeHighlights.correctCca3, activeSection]);

  // Reset to full world view
  useEffect(() => {
    if (resetRequest === 0) return;
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    d3.select(svgEl)
      .transition()
      .duration(550)
      .ease(d3.easeCubicOut)
      .call(zoom.transform, d3.zoomIdentity);
  }, [resetRequest]);

  // Zoom +/- controls
  useEffect(() => {
    if (!zoomCommand) return;
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    const factor = zoomCommand.type === 'in' ? 1.55 : 1 / 1.55;
    d3.select(svgEl)
      .transition()
      .duration(260)
      .ease(d3.easeCubicOut)
      .call(zoom.scaleBy, factor);
  }, [zoomCommand]);

  const neighborSet = useMemo(() => {
    if (activeSection !== 'atlas') return new Set<string>();
    return new Set(selectedCountry?.borders ?? []);
  }, [activeSection, selectedCountry]);

  const compareIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    comparedCountries.forEach((c, idx) => map.set(c.cca3, idx));
    return map;
  }, [comparedCountries]);

  // Geodesic arcs from primary compared country (#1) to others
  const compareArcs = useMemo(() => {
    if (activeSection !== 'compare' || comparedCountries.length < 2) return [];
    const base = comparedCountries[0];
    return comparedCountries.slice(1).map((target, i) => {
      const line: GeoJSON.LineString = {
        type: 'LineString',
        coordinates: [
          [base.latlng[1], base.latlng[0]],
          [target.latlng[1], target.latlng[0]],
        ],
      };
      return {
        key: `${base.cca3}-${target.cca3}`,
        d: pathGenerator(line) ?? '',
        color: getCompareColor(i + 1).fill,
      };
    });
  }, [activeSection, comparedCountries, pathGenerator]);

  const comparePins = useMemo(() => {
    if (activeSection !== 'compare') return [];
    return comparedCountries
      .map((c, idx) => {
        const pt = projection([c.latlng[1], c.latlng[0]]);
        if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
        return {
          cca3: c.cca3,
          x: pt[0],
          y: pt[1],
          color: getCompareColor(idx).fill,
          stroke: getCompareColor(idx).stroke,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [activeSection, comparedCountries, projection]);

  const markerPos = useMemo(() => {
    if (activeSection !== 'atlas' || !selectedCountry) return null;
    const pt = projection([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
    return { x: pt[0], y: pt[1] };
  }, [activeSection, selectedCountry, projection]);

  const showHoverTooltip = activeSection !== 'challenges';

  return (
    <div
      ref={containerRef}
      className="map-stage"
      style={{ '--zoom-scale': String(zoomScale) } as React.CSSProperties}
    >
      <svg
        ref={svgRef}
        className="world-svg"
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label="Interactive world map"
        onMouseDown={(e) => {
          if (e.detail > 1) e.preventDefault();
        }}
      >
        <defs>
          <filter id="selected-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="3.5" floodColor="var(--accent-glow)" floodOpacity="0.45" />
          </filter>
        </defs>

        <g ref={zoomLayerRef}>
          <path d={spherePath} className="map-sphere" />
          <path d={graticulePath} className="map-graticule" />

          <g className="countries-layer">
            {renderedPaths.map((item) => {
              const cca3 = item.country?.cca3;

              let isSelected = false;
              let isNeighbor = false;
              let customStyle: React.CSSProperties | undefined;
              let extraClass = '';

              if (activeSection === 'compare') {
                const cmpIdx = cca3 ? compareIndexMap.get(cca3) : undefined;
                if (cmpIdx !== undefined) {
                  const col = getCompareColor(cmpIdx);
                  isSelected = true;
                  customStyle = {
                    fill: col.fill,
                    stroke: col.stroke,
                  };
                }
              } else if (activeSection === 'challenges') {
                if (cca3 && challengeHighlights.correctCca3 === cca3) {
                  extraClass = 'is-challenge-correct';
                  isSelected = true;
                } else if (cca3 && challengeHighlights.wrongCca3 === cca3) {
                  extraClass = 'is-challenge-wrong';
                }
              } else if (activeSection === 'atlas' || activeSection === 'insights') {
                isSelected = Boolean(cca3 && selectedCountry?.cca3 === cca3);
                isNeighbor = Boolean(cca3 && !isSelected && neighborSet.has(cca3));
              }

              const isHovered = Boolean(cca3 && !isSelected && hoveredCca3 === cca3);

              const classes = [
                'country-path',
                item.country ? 'is-interactive' : 'is-unmapped',
                isSelected ? 'is-selected' : '',
                isNeighbor ? 'is-neighbor' : '',
                isHovered ? 'is-hovered' : '',
                extraClass,
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <path
                  key={item.key}
                  d={item.d}
                  className={classes}
                  style={customStyle}
                  filter={isSelected ? 'url(#selected-glow)' : undefined}
                  onMouseEnter={(e) => {
                    if (!item.country) return;
                    setHoveredCca3(item.country.cca3);
                    if (showHoverTooltip) {
                      setTooltip({
                        country: item.country,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }
                  }}
                  onMouseMove={(e) => {
                    if (!item.country || !showHoverTooltip) return;
                    setTooltip({
                      country: item.country,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onMouseLeave={() => {
                    setHoveredCca3(null);
                    setTooltip(null);
                  }}
                  onClick={() => {
                    const clicked = item.country;
                    if (!clicked) return;

                    if (activeSection === 'compare') {
                      onToggleCompareCountry(clicked);
                      return;
                    }

                    if (activeSection === 'challenges') {
                      onChallengePickCountry(clicked);
                      return;
                    }

                    const now = performance.now();
                    const prev = lastTapRef.current;
                    const isAlreadyFocused = selectedCountry?.cca3 === clicked.cca3;
                    const isDoubleTapOnFocused =
                      activeSection === 'atlas' &&
                      advancedMode &&
                      isAlreadyFocused &&
                      prev !== null &&
                      prev.cca3 === clicked.cca3 &&
                      prev.wasFocused &&
                      now - prev.time <= 420;

                    if (isDoubleTapOnFocused) {
                      lastTapRef.current = null;
                      onEnterDetailMode(clicked);
                      return;
                    }

                    if (
                      prev !== null &&
                      !prev.wasFocused &&
                      now - prev.time <= 350
                    ) {
                      return;
                    }

                    lastTapRef.current = {
                      cca3: clicked.cca3,
                      time: now,
                      wasFocused: isAlreadyFocused,
                    };

                    if (!isAlreadyFocused) {
                      onSelectCountry(clicked);
                    }
                  }}
                />
              );
            })}
          </g>

          {activeSection === 'compare' && (
            <g className="compare-arcs-layer" pointerEvents="none">
              {compareArcs.map((arc) => (
                <path
                  key={arc.key}
                  d={arc.d}
                  className="compare-arc"
                  style={{ stroke: arc.color }}
                />
              ))}
              {comparePins.map((pin) => (
                <g
                  key={pin.cca3}
                  transform={`translate(${pin.x}, ${pin.y}) scale(${1 / Math.sqrt(zoomScale)})`}
                >
                  <circle r="4.8" fill="#ffffff" stroke={pin.stroke} strokeWidth="2.2" />
                  <circle r="2.1" fill={pin.color} />
                </g>
              ))}
            </g>
          )}

          {markerPos && selectedCountry && (
            <g
              className="selected-pin"
              transform={`translate(${markerPos.x}, ${markerPos.y}) scale(${1 / Math.sqrt(zoomScale)})`}
              pointerEvents="none"
            >
              <circle r="11" className="pin-pulse" />
              <circle r="4.2" className="pin-core" />
            </g>
          )}
        </g>
      </svg>

      {tooltip && showHoverTooltip && (
        <div
          className="map-tooltip"
          style={{
            left: `${Math.min(size.width - 220, tooltip.x + 14)}px`,
            top: `${Math.max(12, tooltip.y - 44)}px`,
          }}
        >
          <span
            className={`fi fi-${tooltip.country.cca2.toLowerCase()} tooltip-flag`}
            aria-hidden="true"
          />
          <div className="tooltip-text">
            <span className="tooltip-name">{tooltip.country.name}</span>
            {tooltip.country.capital[0] && (
              <span className="tooltip-sub">{tooltip.country.capital[0]}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
