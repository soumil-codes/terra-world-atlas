import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { Admin1RegionProperties, CountryData } from '../types/country';
import type { Admin1Feature } from '../utils/regionFacts';

interface CountryDetailMapProps {
  country: CountryData;
  features: Admin1Feature[];
  selectedRegion: Admin1RegionProperties | null;
  onSelectRegion: (region: Admin1RegionProperties) => void;
  focusRequest: number;
  resetRequest: number;
  zoomCommand: { type: 'in' | 'out'; seq: number } | null;
}

interface TooltipState {
  region: Admin1RegionProperties;
  x: number;
  y: number;
}

const NATURAL_EARTH_COUNTRIES = new Set([
  'RUS',
  'CAN',
  'GRL',
  'NOR',
  'SWE',
  'FIN',
  'CHL',
  'NZL',
  'FJI',
  'ATA',
  'ARG',
]);

export const CountryDetailMap: React.FC<CountryDetailMapProps> = ({
  country,
  features,
  selectedRegion,
  onSelectRegion,
  focusRequest,
  resetRequest,
  zoomCommand,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomLayerRef = useRef<SVGGElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const currentTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);

  const [size, setSize] = useState({ width: 1280, height: 760 });
  const [zoomScale, setZoomScale] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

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

  // Choose core mainland features for initial framing (prevents distant overseas territories from shrinking mainland)
  const fitCollection = useMemo<GeoJSON.FeatureCollection>(() => {
    if (country.cca3 === 'USA') {
      // geoAlbersUsa natively places Alaska & Hawaii neatly alongside the lower 48
      return {
        type: 'FeatureCollection',
        features: features.filter(
          (f) =>
            !['Puerto Rico', 'Guam', 'United States Virgin Islands', 'American Samoa', 'Northern Mariana Islands'].includes(
              f.properties.name
            )
        ),
      };
    }

    const origin: [number, number] = [country.latlng[1], country.latlng[0]];
    const core = features.filter((f) => {
      const c = d3.geoCentroid(f);
      if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) return false;
      return d3.geoDistance(c, origin) < 0.42; // ~2,650 km radius
    });

    const chosen = core.length >= 2 ? core : features;
    return { type: 'FeatureCollection', features: chosen };
  }, [country.cca3, country.latlng, features]);

  // Tailored projection for the country
  const { pathGenerator, renderedRegions, groupToneMap } = useMemo(() => {
    const isDesktop = size.width >= 920;
    const leftPad = isDesktop ? 40 : 24;
    const rightPad = isDesktop ? 440 : 24;
    const topPad = isDesktop ? 136 : 140;
    const bottomPad = isDesktop ? 44 : Math.max(24, size.height * 0.48);

    const bounds: [[number, number], [number, number]] = [
      [leftPad, topPad],
      [Math.max(leftPad + 120, size.width - rightPad), Math.max(topPad + 120, size.height - bottomPad)],
    ];

    let projection: d3.GeoProjection;
    if (country.cca3 === 'USA') {
      projection = d3.geoAlbersUsa().fitExtent(bounds, fitCollection);
    } else if (NATURAL_EARTH_COUNTRIES.has(country.cca3)) {
      projection = d3
        .geoNaturalEarth1()
        .rotate([-country.latlng[1], 0])
        .fitExtent(bounds, fitCollection);
    } else {
      projection = d3
        .geoMercator()
        .rotate([-country.latlng[1], 0])
        .fitExtent(bounds, fitCollection);
    }

    const gen = d3.geoPath(projection);

    // Deterministic macro-region tones (0..5)
    const tones = new Map<string, number>();
    let nextTone = 0;
    for (const f of features) {
      const key = f.properties.group || f.properties.id;
      if (!tones.has(key)) {
        tones.set(key, nextTone % 6);
        nextTone += 1;
      }
    }

    const items = features
      .map((f, idx) => {
        const d = gen(f) ?? '';
        if (!d) return null;
        const b = gen.bounds(f);
        const bw = b[1][0] - b[0][0];
        const bh = b[1][1] - b[0][1];
        const centroid = gen.centroid(f);
        const toneKey = f.properties.group || f.properties.id;
        return {
          key: `${f.properties.id}-${idx}`,
          d,
          props: f.properties,
          tone: tones.get(toneKey) ?? idx % 6,
          bw: Number.isFinite(bw) ? bw : 0,
          bh: Number.isFinite(bh) ? bh : 0,
          cx: Number.isFinite(centroid[0]) ? centroid[0] : (b[0][0] + b[1][0]) / 2,
          cy: Number.isFinite(centroid[1]) ? centroid[1] : (b[0][1] + b[1][1]) / 2,
          bounds: b,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      pathGenerator: gen,
      renderedRegions: items,
      groupToneMap: tones,
    };
  }, [country.cca3, country.latlng, features, fitCollection, size.width, size.height]);

  void pathGenerator;
  void groupToneMap;

  // Initialize D3 zoom behavior
  useEffect(() => {
    const svgEl = svgRef.current;
    const layerEl = zoomLayerRef.current;
    if (!svgEl || !layerEl) return;

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 18])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        const { x, y, k } = event.transform;
        currentTransformRef.current = event.transform;
        layerEl.setAttribute('transform', `translate(${x},${y}) scale(${k})`);
        setZoomScale(k);
      });

    zoomBehaviorRef.current = zoom;
    const selection = d3.select(svgEl);
    selection.call(zoom);
    selection.call(zoom.transform, d3.zoomIdentity);
    selection.on('dblclick.zoom', null);

    return () => {
      selection.on('.zoom', null);
    };
  }, [country.cca3, size.width, size.height]);

  // Smoothly frame selected region if it's small or outside the current viewport
  useEffect(() => {
    if (!selectedRegion) return;
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    const match = renderedRegions.find((r) => r.props.id === selectedRegion.id);
    if (!match) return;

    const [[x0, y0], [x1, y1]] = match.bounds;
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || dx <= 0 || dy <= 0) return;

    const isDesktop = size.width >= 920;
    const openWidth = isDesktop ? size.width - 420 : size.width;
    const targetCenterX = isDesktop ? openWidth / 2 : size.width / 2;
    const targetCenterY = isDesktop ? size.height / 2 : size.height * 0.34;

    const cur = currentTransformRef.current;
    const screenX = match.cx * cur.k + cur.x;
    const screenY = match.cy * cur.k + cur.y;
    const isOffscreen =
      screenX < 40 ||
      screenX > openWidth - 40 ||
      screenY < 60 ||
      screenY > (isDesktop ? size.height - 40 : size.height * 0.52);

    const screenWidth = dx * cur.k;
    const screenHeight = dy * cur.k;
    const isTiny = screenWidth < 36 && screenHeight < 36;

    if (isOffscreen || isTiny || focusRequest > 0) {
      const idealScale = Math.max(
        1.1,
        Math.min(8, 0.38 / Math.max(dx / openWidth, dy / size.height))
      );
      const nextScale = isTiny ? Math.max(cur.k, idealScale) : Math.min(cur.k > 1.2 ? cur.k : idealScale, 5.5);
      const tx = targetCenterX - nextScale * match.cx;
      const ty = targetCenterY - nextScale * match.cy;

      d3.select(svgEl)
        .transition()
        .duration(560)
        .ease(d3.easeCubicOut)
        .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(nextScale));
    }
  }, [selectedRegion, focusRequest, renderedRegions, size.width, size.height]);

  // Reset country view
  useEffect(() => {
    if (resetRequest === 0) return;
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom) return;

    d3.select(svgEl)
      .transition()
      .duration(480)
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

  const orderedRegions = useMemo(() => {
    if (!selectedRegion) return renderedRegions;
    return [
      ...renderedRegions.filter((r) => r.props.id !== selectedRegion.id),
      ...renderedRegions.filter((r) => r.props.id === selectedRegion.id),
    ];
  }, [renderedRegions, selectedRegion]);

  return (
    <div
      ref={containerRef}
      className="map-stage is-detail-mode"
      style={{ '--zoom-scale': String(zoomScale) } as React.CSSProperties}
    >
      <svg
        ref={svgRef}
        className="world-svg"
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={`Detailed regional map of ${country.name}`}
        onMouseDown={(e) => {
          if (e.detail > 1) e.preventDefault();
        }}
      >
        <defs>
          <filter id="region-glow" x="-25%" y="-25%" width="150%" height="150%">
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
          <g className="regions-layer">
            {orderedRegions.map((item) => {
              const isSelected = selectedRegion?.id === item.props.id;
              const isHovered = !isSelected && hoveredId === item.props.id;

              const classes = [
                'region-path',
                `tone-${item.tone}`,
                isSelected ? 'is-selected' : '',
                isHovered ? 'is-hovered' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <path
                  key={item.key}
                  d={item.d}
                  className={classes}
                  filter={isSelected ? 'url(#region-glow)' : undefined}
                  onMouseEnter={(e) => {
                    setHoveredId(item.props.id);
                    setTooltip({ region: item.props, x: e.clientX, y: e.clientY });
                  }}
                  onMouseMove={(e) => {
                    setTooltip({ region: item.props, x: e.clientX, y: e.clientY });
                  }}
                  onMouseLeave={() => {
                    setHoveredId(null);
                    setTooltip(null);
                  }}
                  onClick={() => onSelectRegion(item.props)}
                />
              );
            })}
          </g>

          <g className="region-labels-layer" pointerEvents="none">
            {orderedRegions.map((item) => {
              const isSelected = selectedRegion?.id === item.props.id;
              const screenW = item.bw * zoomScale;
              const screenH = item.bh * zoomScale;
              const fitsCleanly = screenW >= 52 && screenH >= 20;
              if (!isSelected && !fitsCleanly) return null;
              if (isSelected && screenW < 18 && screenH < 14) return null;
              return (
                <text
                  key={`lbl-${item.key}`}
                  x={item.cx}
                  y={item.cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={`region-label ${isSelected ? 'is-selected' : ''}`}
                  style={{
                    fontSize: `${11.5 / zoomScale}px`,
                  }}
                >
                  {item.props.name}
                </text>
              );
            })}
          </g>
        </g>
      </svg>

      {tooltip && (
        <div
          className="map-tooltip"
          style={{
            left: `${Math.min(size.width - 240, tooltip.x + 14)}px`,
            top: `${Math.max(12, tooltip.y - 44)}px`,
          }}
        >
          <div className="tooltip-text">
            <span className="tooltip-name">{tooltip.region.name}</span>
            <span className="tooltip-sub">
              {[tooltip.region.type, tooltip.region.group].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
