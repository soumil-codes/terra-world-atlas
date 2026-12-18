import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { AppSection, CountryData, ThemeMode } from '../types/country';
import { getCompareColor } from '../utils/geoMath';
import { getWorldGeoData } from '../utils/worldGeo';

interface WorldMapProps {
  activeSection: AppSection;
  theme: ThemeMode;
  selectedCountry: CountryData | null;
  comparedCountries: CountryData[];
  compareWidth: number;
  challengeHighlights: {
    correctCca3: string | null;
    wrongCca3: string | null;
  };
  advancedMode: boolean;
  isGlobe3D: boolean;
  hasSidePanel: boolean;
  onSelectCountry: (country: CountryData) => void;
  onToggleCompareCountry: (country: CountryData) => void;
  onChallengePickCountry: (country: CountryData) => void;
  onEnterDetailMode: (country: CountryData) => void;
  focusRequest: number;
  resetRequest: number;
  zoomCommand: { type: 'in' | 'out'; seq: number } | null;
}

interface GlobePalette {
  oceanHi: string;
  sphereFill: string;
  oceanRim: string;
  sphereStroke: string;
  atmoInner: string;
  graticuleStroke: string;
  landFill: string;
  landStroke: string;
  landHover: string;
  landHoverStroke: string;
  landNeighbor: string;
  landNeighborStroke: string;
  landSelected: string;
  landSelectedStroke: string;
  accentGlow: string;
}

const DEFAULT_GLOBE_ROT: [number, number] = [-15, -20];

const LIGHT_GLOBE_PALETTE: GlobePalette = {
  oceanHi: '#eceef2',
  sphereFill: '#d8dce2',
  oceanRim: '#c2c8d1',
  sphereStroke: 'rgba(100, 110, 124, 0.28)',
  atmoInner: 'rgba(107, 114, 128, 0.18)',
  graticuleStroke: 'rgba(107, 114, 128, 0.18)',
  landFill: '#fafafa',
  landStroke: '#c7ccd4',
  landHover: '#e5e8ed',
  landHoverStroke: '#8b94a3',
  landNeighbor: '#e2e6ec',
  landNeighborStroke: '#94a3b8',
  landSelected: '#2563eb',
  landSelectedStroke: '#1e40af',
  accentGlow: '#2563eb',
};

const DARK_GLOBE_PALETTE: GlobePalette = {
  oceanHi: '#164e91',
  sphereFill: '#0b2a57',
  oceanRim: '#051633',
  sphereStroke: 'rgba(96, 165, 250, 0.28)',
  atmoInner: 'rgba(56, 189, 248, 0.30)',
  graticuleStroke: 'rgba(96, 165, 250, 0.16)',
  landFill: '#15315b',
  landStroke: '#325d96',
  landHover: '#214a85',
  landHoverStroke: '#60a5fa',
  landNeighbor: '#1c4e96',
  landNeighborStroke: '#60a5fa',
  landSelected: '#0ea5e9',
  landSelectedStroke: '#bae6fd',
  accentGlow: '#38bdf8',
};

const ANT_MERIDIAN_ZOOM_OVERRIDES: Record<string, number> = {
  RUS: 2.3,
  USA: 2.5,
  FRA: 4.5,
  NZL: 4.6,
  FJI: 6.2,
  KIR: 4.5,
};

function pointInBounds(
  lon: number,
  lat: number,
  bounds: [[number, number], [number, number]],
  pad = 0.6
): boolean {
  const [[minLon, minLat], [maxLon, maxLat]] = bounds;
  if (lat < minLat - pad || lat > maxLat + pad) return false;
  if (minLon <= maxLon) {
    return lon >= minLon - pad && lon <= maxLon + pad;
  }
  return lon >= minLon - pad || lon <= maxLon + pad;
}

export const WorldMap: React.FC<WorldMapProps> = ({
  activeSection,
  theme,
  selectedCountry,
  comparedCountries,
  compareWidth,
  challengeHighlights,
  advancedMode,
  isGlobe3D,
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoomLayerRef = useRef<SVGGElement>(null);
  const selectedPinRef = useRef<SVGGElement>(null);
  const comparePinsGroupRef = useRef<SVGGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const lastTapRef = useRef<{ cca3: string; time: number; wasFocused: boolean } | null>(null);

  // Imperative 3D globe state (avoids React re-renders during 60fps drag/zoom/flyTo)
  const globeViewRef = useRef<{ rot: [number, number]; zoom: number }>({
    rot: DEFAULT_GLOBE_ROT,
    zoom: 1,
  });
  const isInteractingRef = useRef(false);
  const dragMovedRef = useRef(0);
  const drawRafRef = useRef<number | null>(null);
  const animRafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const drawGlobeNowRef = useRef<() => void>(() => {});
  const renderedMetricsRef = useRef<{ cx: number; cy: number; baseRadius: number } | null>(null);
  const animMetricsRef = useRef<{ cx: number; cy: number; baseRadius: number } | null>(null);
  const hoveredCca3Ref = useRef<string | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: -999, y: -999 });
  const paletteRef = useRef<GlobePalette>(
    theme === 'dark' ? DARK_GLOBE_PALETTE : LIGHT_GLOBE_PALETTE
  );
  paletteRef.current = theme === 'dark' ? DARK_GLOBE_PALETTE : LIGHT_GLOBE_PALETTE;

  const [size, setSize] = useState({ width: 1280, height: 760 });
  const [hoveredSvgCca3, setHoveredSvgCca3] = useState<string | null>(null);
  const [tooltipCountry, setTooltipCountry] = useState<CountryData | null>(null);
  const [cursorStyle, setCursorStyle] = useState<'grab' | 'grabbing' | 'pointer'>('grab');

  const { features, fastFeatures, featureBounds, featureByCca3, countryByFeatureIndex } =
    useMemo(() => getWorldGeoData(), []);

  const sphereGeo = useMemo(() => ({ type: 'Sphere' as const }), []);
  const graticuleGeo = useMemo(() => d3.geoGraticule10(), []);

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

  // Keep palette ref synced synchronously with active theme before drawing
  useEffect(() => {
    paletteRef.current = theme === 'dark' ? DARK_GLOBE_PALETTE : LIGHT_GLOBE_PALETTE;
  }, [theme]);

  const layoutMetrics = useMemo(() => {
    const padLeft = 28;
    let padRight = 28;
    if (size.width >= 920 && hasSidePanel) {
      padRight =
        activeSection === 'compare' ? Math.min(size.width * 0.62, compareWidth + 40) : 420;
    }
    const padTop = size.width >= 920 ? 86 : 112;
    const padBottom = Math.max(28, size.height * 0.045);
    const rightBound = Math.max(padLeft + 260, size.width - padRight);
    const bottomBound = Math.max(padTop + 180, size.height - padBottom);
    const availW = rightBound - padLeft;
    const availH = bottomBound - padTop;
    return {
      padLeft,
      padTop,
      rightBound,
      bottomBound,
      baseRadius: Math.min(availW, availH) * 0.455,
      centerX: (padLeft + rightBound) / 2,
      centerY: (padTop + bottomBound) / 2,
    };
  }, [size.width, size.height, hasSidePanel, activeSection, compareWidth]);

  const neighborSet = useMemo(() => {
    if (activeSection !== 'atlas') return new Set<string>();
    return new Set(selectedCountry?.borders ?? []);
  }, [activeSection, selectedCountry]);

  const compareIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    comparedCountries.forEach((c, idx) => map.set(c.cca3, idx));
    return map;
  }, [comparedCountries]);

  const showHoverTooltip = activeSection !== 'challenges';

  const handleCountryClick = useCallback(
    (clicked: CountryData) => {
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

      if (prev !== null && !prev.wasFocused && now - prev.time <= 350) {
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
    },
    [
      activeSection,
      advancedMode,
      selectedCountry,
      onToggleCompareCountry,
      onChallengePickCountry,
      onEnterDetailMode,
      onSelectCountry,
    ]
  );

  // ======================== 3D Canvas Globe Engine ========================

  const buildGlobeProjection = useCallback(() => {
    const { rot, zoom } = globeViewRef.current;
    return d3
      .geoOrthographic()
      .scale(layoutMetrics.baseRadius * zoom)
      .translate([layoutMetrics.centerX, layoutMetrics.centerY])
      .clipAngle(90)
      .rotate([rot[0], rot[1], 0]);
  }, [layoutMetrics]);

  const drawGlobeNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isGlobe3D) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(size.width * dpr);
    const targetH = Math.round(size.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    const { rot, zoom } = globeViewRef.current;
    const activeMetrics = animMetricsRef.current ?? {
      cx: layoutMetrics.centerX,
      cy: layoutMetrics.centerY,
      baseRadius: layoutMetrics.baseRadius,
    };
    renderedMetricsRef.current = activeMetrics;
    const radius = activeMetrics.baseRadius * zoom;
    const cx = activeMetrics.cx;
    const cy = activeMetrics.cy;
    const pal = paletteRef.current;

    const proj = d3
      .geoOrthographic()
      .scale(radius)
      .translate([cx, cy])
      .clipAngle(90)
      .rotate([rot[0], rot[1], 0]);
    const path = d3.geoPath(proj, ctx);

    // 1. Soft outer atmospheric halo (no expensive CSS filter rasterization)
    const atmoR = radius * 1.11;
    const atmoGrad = ctx.createRadialGradient(cx, cy, radius * 0.88, cx, cy, atmoR);
    atmoGrad.addColorStop(0, pal.atmoInner);
    atmoGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, atmoR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Lit 3D ocean sphere
    const oceanGrad = ctx.createRadialGradient(
      cx - radius * 0.28,
      cy - radius * 0.3,
      radius * 0.06,
      cx,
      cy,
      radius
    );
    oceanGrad.addColorStop(0, pal.oceanHi);
    oceanGrad.addColorStop(0.62, pal.sphereFill);
    oceanGrad.addColorStop(1, pal.oceanRim);

    ctx.beginPath();
    path(sphereGeo);
    ctx.fillStyle = oceanGrad;
    ctx.fill();

    // 3. Subtle latitude/longitude graticule clipped strictly inside globe
    ctx.beginPath();
    path(graticuleGeo);
    ctx.strokeStyle = pal.graticuleStroke;
    ctx.lineWidth = 0.65 / Math.sqrt(zoom);
    ctx.stroke();

    // 4. Batched neutral land rendering (LOD simplified during drag/spin at low zoom)
    const useFast = isInteractingRef.current && zoom < 2.2;
    const activeFeatures = useFast ? fastFeatures : features;
    const specialIndices: Array<{
      index: number;
      fill: string;
      stroke: string;
      lineWidth: number;
      glow?: boolean;
    }> = [];

    const invScale = 1 / Math.sqrt(zoom);
    const hovered = isInteractingRef.current ? null : hoveredCca3Ref.current;

    ctx.beginPath();
    for (let i = 0; i < activeFeatures.length; i++) {
      const country = countryByFeatureIndex[i];
      const cca3 = country?.cca3;
      let handledSpecial = false;

      if (activeSection === 'compare') {
        const cmpIdx = cca3 ? compareIndexMap.get(cca3) : undefined;
        if (cmpIdx !== undefined) {
          const col = getCompareColor(cmpIdx);
          specialIndices.push({
            index: i,
            fill: col.fill,
            stroke: col.stroke,
            lineWidth: 1.35 * invScale,
            glow: true,
          });
          handledSpecial = true;
        }
      } else if (activeSection === 'challenges') {
        if (cca3 && challengeHighlights.correctCca3 === cca3) {
          specialIndices.push({
            index: i,
            fill: '#10b981',
            stroke: '#047857',
            lineWidth: 1.5 * invScale,
            glow: true,
          });
          handledSpecial = true;
        } else if (cca3 && challengeHighlights.wrongCca3 === cca3) {
          specialIndices.push({
            index: i,
            fill: '#ef4444',
            stroke: '#b91c1c',
            lineWidth: 1.35 * invScale,
          });
          handledSpecial = true;
        }
      } else if (activeSection === 'atlas') {
        if (cca3 && selectedCountry?.cca3 === cca3) {
          specialIndices.push({
            index: i,
            fill: pal.landSelected,
            stroke: pal.landSelectedStroke,
            lineWidth: 1.45 * invScale,
            glow: true,
          });
          handledSpecial = true;
        } else if (cca3 && neighborSet.has(cca3)) {
          specialIndices.push({
            index: i,
            fill: pal.landNeighbor,
            stroke: pal.landNeighborStroke,
            lineWidth: 0.9 * invScale,
          });
          handledSpecial = true;
        }
      }

      if (!handledSpecial && cca3 && hovered === cca3) {
        specialIndices.push({
          index: i,
          fill: pal.landHover,
          stroke: pal.landHoverStroke,
          lineWidth: 1.05 * invScale,
        });
        handledSpecial = true;
      }

      if (!handledSpecial) {
        path(activeFeatures[i]);
      }
    }
    ctx.fillStyle = pal.landFill;
    ctx.fill();
    ctx.strokeStyle = pal.landStroke;
    ctx.lineWidth = 0.65 * invScale;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 5. Draw highlighted countries on top
    for (const item of specialIndices) {
      ctx.save();
      if (item.glow && !isInteractingRef.current) {
        ctx.shadowColor = pal.accentGlow;
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      path(activeFeatures[item.index]);
      ctx.fillStyle = item.fill;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      path(activeFeatures[item.index]);
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = item.lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Crisp outer limb rim stroke
    ctx.beginPath();
    path(sphereGeo);
    ctx.strokeStyle = pal.sphereStroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    const centerGeo: [number, number] = [-rot[0], -rot[1]];

    // 6. Compare mode arcs and pins
    if (activeSection === 'compare' && comparedCountries.length >= 2) {
      const base = comparedCountries[0];
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.8 * invScale;
      for (let i = 1; i < comparedCountries.length; i++) {
        const target = comparedCountries[i];
        const line: GeoJSON.LineString = {
          type: 'LineString',
          coordinates: [
            [base.latlng[1], base.latlng[0]],
            [target.latlng[1], target.latlng[0]],
          ],
        };
        ctx.beginPath();
        path(line);
        ctx.strokeStyle = getCompareColor(i).fill;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (activeSection === 'compare') {
      comparedCountries.forEach((c, idx) => {
        if (d3.geoDistance([c.latlng[1], c.latlng[0]], centerGeo) > Math.PI / 2 - 0.02) {
          return;
        }
        const pt = proj([c.latlng[1], c.latlng[0]]);
        if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return;
        const col = getCompareColor(idx);
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 4.8, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = col.stroke;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 2.1, 0, Math.PI * 2);
        ctx.fillStyle = col.fill;
        ctx.fill();
      });
    }

    // 7. Selected Country pin (Atlas mode)
    if (activeSection === 'atlas' && selectedCountry) {
      const dist = d3.geoDistance(
        [selectedCountry.latlng[1], selectedCountry.latlng[0]],
        centerGeo
      );
      if (dist <= Math.PI / 2 - 0.02) {
        const pt = proj([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
        if (pt && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = pal.landSelectedStroke;
          ctx.stroke();
        }
      }
    }
  }, [
    isGlobe3D,
    size.width,
    size.height,
    layoutMetrics,
    sphereGeo,
    graticuleGeo,
    fastFeatures,
    features,
    countryByFeatureIndex,
    activeSection,
    compareIndexMap,
    challengeHighlights.correctCca3,
    challengeHighlights.wrongCca3,
    selectedCountry,
    neighborSet,
    comparedCountries,
  ]);

  drawGlobeNowRef.current = drawGlobeNow;

  const scheduleGlobeDraw = useCallback(() => {
    if (animRafRef.current !== null || drawRafRef.current !== null) return;
    drawRafRef.current = requestAnimationFrame(() => {
      drawRafRef.current = null;
      drawGlobeNowRef.current();
    });
  }, []);

  const scheduleSettlePass = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      isInteractingRef.current = false;
      scheduleGlobeDraw();
    }, 90);
  }, [scheduleGlobeDraw]);

  const animateGlobeTo = useCallback(
    (targetRot: [number, number], targetZoom: number, duration = 680) => {
      if (drawRafRef.current !== null) {
        cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }

      const startRot = globeViewRef.current.rot;
      const startZoom = globeViewRef.current.zoom;
      const startMetrics = renderedMetricsRef.current ?? {
        cx: layoutMetrics.centerX,
        cy: layoutMetrics.centerY,
        baseRadius: layoutMetrics.baseRadius,
      };
      const endMetrics = {
        cx: layoutMetrics.centerX,
        cy: layoutMetrics.centerY,
        baseRadius: layoutMetrics.baseRadius,
      };
      const lonDiff = (((targetRot[0] - startRot[0]) % 360) + 540) % 360 - 180;
      const endRot: [number, number] = [
        startRot[0] + lonDiff,
        Math.max(-82, Math.min(82, targetRot[1])),
      ];
      const clampedZoom = Math.max(1, Math.min(8, targetZoom));
      let t0: number | null = null;
      isInteractingRef.current = true;

      const step = (now: number) => {
        if (t0 === null) t0 = now;
        const raw = Math.max(0, Math.min(1, (now - t0) / Math.max(1, duration)));
        // Cubic ease out
        const eased = 1 - Math.pow(1 - raw, 3);
        globeViewRef.current = {
          rot: [
            startRot[0] + (endRot[0] - startRot[0]) * eased,
            startRot[1] + (endRot[1] - startRot[1]) * eased,
          ],
          zoom: startZoom + (clampedZoom - startZoom) * eased,
        };
        animMetricsRef.current = {
          cx: startMetrics.cx + (endMetrics.cx - startMetrics.cx) * eased,
          cy: startMetrics.cy + (endMetrics.cy - startMetrics.cy) * eased,
          baseRadius:
            startMetrics.baseRadius + (endMetrics.baseRadius - startMetrics.baseRadius) * eased,
        };
        drawGlobeNowRef.current();
        if (raw < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          animRafRef.current = null;
          animMetricsRef.current = null;
          isInteractingRef.current = false;
          drawGlobeNowRef.current();
        }
      };

      animRafRef.current = requestAnimationFrame(step);
    },
    [layoutMetrics]
  );

  // Redraw 3D globe immediately whenever visual props or theme change
  useEffect(() => {
    if (isGlobe3D) {
      scheduleGlobeDraw();
    }
  }, [isGlobe3D, theme, drawGlobeNow, scheduleGlobeDraw]);

  // Cleanup animations & timers on unmount
  useEffect(() => {
    return () => {
      if (drawRafRef.current !== null) cancelAnimationFrame(drawRafRef.current);
      if (animRafRef.current !== null) cancelAnimationFrame(animRafRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, []);

  // Spatial hit-test on 3D Globe
  const findCountryAtPoint = useCallback(
    (offsetX: number, offsetY: number): CountryData | null => {
      const { zoom } = globeViewRef.current;
      const radius = layoutMetrics.baseRadius * zoom;
      const dx = offsetX - layoutMetrics.centerX;
      const dy = offsetY - layoutMetrics.centerY;
      if (dx * dx + dy * dy > radius * radius) return null;

      const proj = buildGlobeProjection();
      const geo = proj.invert?.([offsetX, offsetY]);
      if (!geo || !Number.isFinite(geo[0]) || !Number.isFinite(geo[1])) return null;
      const [lon, lat] = geo;

      for (let i = 0; i < features.length; i++) {
        const country = countryByFeatureIndex[i];
        if (!country) continue;
        if (!pointInBounds(lon, lat, featureBounds[i], 0.5)) continue;
        if (d3.geoContains(features[i], [lon, lat])) {
          return country;
        }
      }
      return null;
    },
    [layoutMetrics, buildGlobeProjection, features, countryByFeatureIndex, featureBounds]
  );

  // Wire 3D Canvas Drag + Wheel Zoom OR 2D SVG Zoom
  useEffect(() => {
    if (isGlobe3D) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const selection = d3.select(canvas);
      selection.on('.drag', null);

      const drag = d3
        .drag<HTMLCanvasElement, unknown>()
        .on('start', () => {
          dragMovedRef.current = 0;
        })
        .on('drag', (event: d3.D3DragEvent<HTMLCanvasElement, unknown, unknown>) => {
          const stepDist = Math.hypot(event.dx, event.dy);
          dragMovedRef.current += stepDist;
          if (dragMovedRef.current <= 2.5) return;

          if (animRafRef.current !== null) {
            cancelAnimationFrame(animRafRef.current);
            animRafRef.current = null;
            animMetricsRef.current = null;
          }
          if (settleTimerRef.current !== null) {
            window.clearTimeout(settleTimerRef.current);
            settleTimerRef.current = null;
          }
          if (!isInteractingRef.current) {
            isInteractingRef.current = true;
            setCursorStyle('grabbing');
            setTooltipCountry(null);
          }

          const cur = globeViewRef.current;
          const sens = 0.28 / Math.max(1, cur.zoom);
          globeViewRef.current = {
            ...cur,
            rot: [
              cur.rot[0] + event.dx * sens,
              Math.max(-82, Math.min(82, cur.rot[1] - event.dy * sens)),
            ],
          };
          scheduleGlobeDraw();
        })
        .on('end', () => {
          if (dragMovedRef.current > 2.5) {
            setCursorStyle(hoveredCca3Ref.current ? 'pointer' : 'grab');
            scheduleSettlePass();
          }
        });

      selection.call(drag);

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        if (animRafRef.current !== null) {
          cancelAnimationFrame(animRafRef.current);
          animRafRef.current = null;
          animMetricsRef.current = null;
        }
        isInteractingRef.current = true;
        const factor = Math.exp(-e.deltaY * 0.0015);
        const cur = globeViewRef.current;
        globeViewRef.current = {
          ...cur,
          zoom: Math.max(1, Math.min(8, cur.zoom * factor)),
        };
        scheduleGlobeDraw();
        scheduleSettlePass();
      };

      canvas.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        selection.on('.drag', null);
        canvas.removeEventListener('wheel', onWheel);
      };
    }

    // 2D Flat Map SVG zoom (direct DOM update, zero React re-renders per wheel/pan tick)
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
        containerRef.current?.style.setProperty('--zoom-scale', String(k));
        const pinScale = 1 / Math.sqrt(k);
        if (selectedPinRef.current) {
          const base = selectedPinRef.current.dataset.pos;
          if (base) {
            selectedPinRef.current.setAttribute('transform', `translate(${base}) scale(${pinScale})`);
          }
        }
        if (comparePinsGroupRef.current) {
          const children = comparePinsGroupRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const el = children[i] as SVGGElement;
            const base = el.dataset.pos;
            if (base) el.setAttribute('transform', `translate(${base}) scale(${pinScale})`);
          }
        }
      });

    zoomBehaviorRef.current = zoom;
    const selection = d3.select(svgEl);
    selection.call(zoom);
    selection.on('dblclick.zoom', null);

    return () => {
      selection.on('.zoom', null);
    };
  }, [isGlobe3D, size.width, size.height, scheduleGlobeDraw, scheduleSettlePass]);

  // ======================== 2D Flat Projection Data ========================

  const { projection2D, pathGenerator2D, spherePath2D, graticulePath2D } = useMemo(() => {
    if (isGlobe3D) {
      return {
        projection2D: null,
        pathGenerator2D: null,
        spherePath2D: '',
        graticulePath2D: '',
      };
    }
    const proj = d3.geoNaturalEarth1().fitExtent(
      [
        [layoutMetrics.padLeft, layoutMetrics.padTop],
        [layoutMetrics.rightBound, layoutMetrics.bottomBound],
      ],
      sphereGeo
    );
    const gen = d3.geoPath(proj);
    return {
      projection2D: proj,
      pathGenerator2D: gen,
      spherePath2D: gen(sphereGeo) ?? '',
      graticulePath2D: gen(graticuleGeo) ?? '',
    };
  }, [isGlobe3D, layoutMetrics, sphereGeo, graticuleGeo]);

  const renderedPaths2D = useMemo(() => {
    if (isGlobe3D || !pathGenerator2D) return [];
    return features.map((f, index) => ({
      key: `${countryByFeatureIndex[index]?.cca3 ?? f.id ?? 'x'}-${index}`,
      d: pathGenerator2D(f) ?? '',
      country: countryByFeatureIndex[index],
    }));
  }, [isGlobe3D, features, countryByFeatureIndex, pathGenerator2D]);

  const flyToCountry = (target: CountryData) => {
    if (isGlobe3D) {
      if (!target.latlng) return;
      const targetRot: [number, number] = [-target.latlng[1], -target.latlng[0]];
      let targetZoom = 1.55;
      if (target.area < 4000) targetZoom = 4.8;
      else if (target.area < 45000) targetZoom = 3.5;
      else if (target.area < 300000) targetZoom = 2.6;
      else if (target.area < 1600000) targetZoom = 1.95;
      animateGlobeTo(targetRot, targetZoom, 700);
      return;
    }

    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom || !projection2D || !pathGenerator2D) return;

    const isDesktop = size.width >= 920;
    const rightReserve = isDesktop && hasSidePanel ? 420 : 0;
    const availableWidth = Math.max(240, size.width - rightReserve);
    const targetCenterX = availableWidth / 2;
    const targetCenterY = isDesktop ? (size.height + 64) / 2 : size.height * 0.36;

    const feat = featureByCca3.get(target.cca3);
    let cx: number | null = null;
    let cy: number | null = null;
    let scale = 3.5;

    if (feat) {
      const [[x0, y0], [x1, y1]] = pathGenerator2D.bounds(feat);
      const dx = x1 - x0;
      const dy = y1 - y0;

      if (dx > size.width * 0.55 && target.latlng) {
        const pt = projection2D([target.latlng[1], target.latlng[0]]);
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
      const pt = projection2D([target.latlng[1], target.latlng[0]]);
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

  useEffect(() => {
    if (activeSection === 'atlas' && selectedCountry) {
      flyToCountry(selectedCountry);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry, focusRequest, activeSection, isGlobe3D]);

  useEffect(() => {
    if (activeSection === 'compare') {
      if (isGlobe3D) {
        const base = comparedCountries[0];
        const targetRot: [number, number] = base?.latlng
          ? [-base.latlng[1], -base.latlng[0]]
          : DEFAULT_GLOBE_ROT;
        animateGlobeTo(targetRot, 1.05, 550);
        return;
      }
      const svgEl = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      if (!svgEl || !zoom) return;
      d3.select(svgEl)
        .transition()
        .duration(550)
        .ease(d3.easeCubicOut)
        .call(zoom.transform, d3.zoomIdentity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, comparedCountries.length, compareWidth, isGlobe3D]);

  useEffect(() => {
    if (
      activeSection === 'challenges' &&
      !challengeHighlights.correctCca3 &&
      !challengeHighlights.wrongCca3
    ) {
      if (isGlobe3D) {
        animateGlobeTo(DEFAULT_GLOBE_ROT, 1, 550);
        return;
      }
      const svgEl = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      if (!svgEl || !zoom) return;
      d3.select(svgEl)
        .transition()
        .duration(550)
        .ease(d3.easeCubicOut)
        .call(zoom.transform, d3.zoomIdentity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, challengeHighlights.correctCca3, challengeHighlights.wrongCca3, isGlobe3D]);

  useEffect(() => {
    if (activeSection === 'challenges' && challengeHighlights.correctCca3) {
      const idx = countryByFeatureIndex.findIndex(
        (c) => c?.cca3 === challengeHighlights.correctCca3
      );
      const target = idx >= 0 ? countryByFeatureIndex[idx] : undefined;
      if (target) flyToCountry(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeHighlights.correctCca3, activeSection, isGlobe3D]);

  useEffect(() => {
    if (resetRequest === 0) return;
    if (isGlobe3D) {
      animateGlobeTo(DEFAULT_GLOBE_ROT, 1, 550);
      return;
    }
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    d3.select(svgEl)
      .transition()
      .duration(550)
      .ease(d3.easeCubicOut)
      .call(zoom.transform, d3.zoomIdentity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetRequest, isGlobe3D]);

  useEffect(() => {
    if (!zoomCommand) return;
    if (isGlobe3D) {
      const factor = zoomCommand.type === 'in' ? 1.55 : 1 / 1.55;
      const nextZoom = Math.max(1, Math.min(8, globeViewRef.current.zoom * factor));
      animateGlobeTo(globeViewRef.current.rot, nextZoom, 260);
      return;
    }
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    const factor = zoomCommand.type === 'in' ? 1.55 : 1 / 1.55;
    d3.select(svgEl)
      .transition()
      .duration(260)
      .ease(d3.easeCubicOut)
      .call(zoom.scaleBy, factor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCommand, isGlobe3D]);

  const compareArcs2D = useMemo(() => {
    if (isGlobe3D || activeSection !== 'compare' || comparedCountries.length < 2 || !pathGenerator2D) {
      return [];
    }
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
        d: pathGenerator2D(line) ?? '',
        color: getCompareColor(i + 1).fill,
      };
    });
  }, [isGlobe3D, activeSection, comparedCountries, pathGenerator2D]);

  const comparePins2D = useMemo(() => {
    if (isGlobe3D || activeSection !== 'compare' || !projection2D) return [];
    return comparedCountries
      .map((c, idx) => {
        const pt = projection2D([c.latlng[1], c.latlng[0]]);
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
  }, [isGlobe3D, activeSection, comparedCountries, projection2D]);

  const markerPos2D = useMemo(() => {
    if (isGlobe3D || activeSection !== 'atlas' || !selectedCountry || !projection2D) return null;
    const pt = projection2D([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
    return { x: pt[0], y: pt[1] };
  }, [isGlobe3D, activeSection, selectedCountry, projection2D]);

  const moveTooltipDom = (clientX: number, clientY: number) => {
    pointerPosRef.current = { x: clientX, y: clientY };
    const el = tooltipRef.current;
    if (!el) return;
    el.style.left = `${Math.min(size.width - 220, clientX + 14)}px`;
    el.style.top = `${Math.max(12, clientY - 44)}px`;
  };

  useEffect(() => {
    if (tooltipCountry && tooltipRef.current) {
      tooltipRef.current.style.left = `${Math.min(size.width - 220, pointerPosRef.current.x + 14)}px`;
      tooltipRef.current.style.top = `${Math.max(12, pointerPosRef.current.y - 44)}px`;
    }
  }, [tooltipCountry, size.width]);

  return (
    <div
      ref={containerRef}
      className={`map-stage ${isGlobe3D ? 'is-3d-globe' : ''}`}
    >
      {isGlobe3D ? (
        <canvas
          ref={canvasRef}
          className="world-canvas"
          style={{ cursor: cursorStyle }}
          role="img"
          aria-label="Interactive 3D world globe"
          onMouseDown={(e) => {
            if (e.detail > 1) e.preventDefault();
          }}
          onMouseMove={(e) => {
            if (isInteractingRef.current) return;
            pointerPosRef.current = { x: e.clientX, y: e.clientY };
            const rect = e.currentTarget.getBoundingClientRect();
            const found = findCountryAtPoint(e.clientX - rect.left, e.clientY - rect.top);
            const nextCca3 = found?.cca3 ?? null;
            if (nextCca3 !== hoveredCca3Ref.current) {
              hoveredCca3Ref.current = nextCca3;
              setCursorStyle(nextCca3 ? 'pointer' : 'grab');
              scheduleGlobeDraw();
              if (showHoverTooltip) {
                setTooltipCountry(found);
              }
            } else if (found && showHoverTooltip) {
              moveTooltipDom(e.clientX, e.clientY);
            }
          }}
          onMouseLeave={() => {
            if (hoveredCca3Ref.current !== null) {
              hoveredCca3Ref.current = null;
              setCursorStyle('grab');
              scheduleGlobeDraw();
            }
            setTooltipCountry(null);
          }}
          onClick={(e) => {
            if (dragMovedRef.current > 5) {
              dragMovedRef.current = 0;
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const clicked = findCountryAtPoint(e.clientX - rect.left, e.clientY - rect.top);
            if (clicked) {
              handleCountryClick(clicked);
            }
          }}
        />
      ) : (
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
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="3.5"
                floodColor="var(--accent-glow)"
                floodOpacity="0.45"
              />
            </filter>
          </defs>

          <g ref={zoomLayerRef}>
            <path d={spherePath2D} className="map-sphere" />
            <path d={graticulePath2D} className="map-graticule" />

            <g className="countries-layer">
              {renderedPaths2D.map((item) => {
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
                } else if (activeSection === 'atlas') {
                  isSelected = Boolean(cca3 && selectedCountry?.cca3 === cca3);
                  isNeighbor = Boolean(cca3 && !isSelected && neighborSet.has(cca3));
                }

                const isHovered = Boolean(cca3 && !isSelected && hoveredSvgCca3 === cca3);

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
                      setHoveredSvgCca3(item.country.cca3);
                      if (showHoverTooltip) {
                        setTooltipCountry(item.country);
                        requestAnimationFrame(() => moveTooltipDom(e.clientX, e.clientY));
                      }
                    }}
                    onMouseMove={(e) => {
                      if (!item.country || !showHoverTooltip) return;
                      moveTooltipDom(e.clientX, e.clientY);
                    }}
                    onMouseLeave={() => {
                      setHoveredSvgCca3(null);
                      setTooltipCountry(null);
                    }}
                    onClick={() => {
                      if (item.country) handleCountryClick(item.country);
                    }}
                  />
                );
              })}
            </g>

            {activeSection === 'compare' && (
              <g className="compare-arcs-layer" pointerEvents="none">
                {compareArcs2D.map((arc) => (
                  <path
                    key={arc.key}
                    d={arc.d}
                    className="compare-arc"
                    style={{ stroke: arc.color }}
                  />
                ))}
                <g ref={comparePinsGroupRef}>
                  {comparePins2D.map((pin) => (
                    <g
                      key={pin.cca3}
                      data-pos={`${pin.x}, ${pin.y}`}
                      transform={`translate(${pin.x}, ${pin.y})`}
                    >
                      <circle r="4.8" fill="#ffffff" stroke={pin.stroke} strokeWidth="2.2" />
                      <circle r="2.1" fill={pin.color} />
                    </g>
                  ))}
                </g>
              </g>
            )}

            {markerPos2D && selectedCountry && (
              <g
                ref={selectedPinRef}
                className="selected-pin"
                data-pos={`${markerPos2D.x}, ${markerPos2D.y}`}
                transform={`translate(${markerPos2D.x}, ${markerPos2D.y})`}
                pointerEvents="none"
              >
                <circle r="11" className="pin-pulse" />
                <circle r="4.2" className="pin-core" />
              </g>
            )}
          </g>
        </svg>
      )}

      {tooltipCountry && showHoverTooltip && (
        <div ref={tooltipRef} className="map-tooltip">
          <span
            className={`fi fi-${tooltipCountry.cca2.toLowerCase()} tooltip-flag`}
            aria-hidden="true"
          />
          <div className="tooltip-text">
            <span className="tooltip-name">{tooltipCountry.name}</span>
            {tooltipCountry.capital[0] && (
              <span className="tooltip-sub">{tooltipCountry.capital[0]}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
