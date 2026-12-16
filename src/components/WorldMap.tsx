import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-50m.json';
import type { CountryData } from '../types/country';
import { resolveFeatureCountry } from '../utils/countryUtils';

interface WorldMapProps {
  selectedCountry: CountryData | null;
  advancedMode: boolean;
  onSelectCountry: (country: CountryData) => void;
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
  selectedCountry,
  advancedMode,
  onSelectCountry,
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

  // Track viewport container dimensions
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

  // Natural Earth projection fitted to viewport
  const { projection, pathGenerator, spherePath, graticulePath } = useMemo(() => {
    const padX = Math.max(24, size.width * 0.025);
    const padY = Math.max(24, size.height * 0.04);
    const proj = d3.geoNaturalEarth1().fitExtent(
      [
        [padX, padY],
        [size.width - padX, size.height - padY],
      ],
      { type: 'Sphere' }
    );
    const gen = d3.geoPath(proj);
    const sphere = gen({ type: 'Sphere' }) ?? '';
    const grat = gen(d3.geoGraticule10()) ?? '';
    return {
      projection: proj,
      pathGenerator: gen,
      spherePath: sphere,
      graticulePath: grat,
    };
  }, [size.width, size.height]);

  // Precompute SVG paths for the current viewport size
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

  // Initialize D3 zoom behavior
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
    // Disable double-click zoom jump so clicking remains snappy
    selection.on('dblclick.zoom', null);

    return () => {
      selection.on('.zoom', null);
    };
  }, [size.width, size.height]);

  // Smooth fly-to selected country
  useEffect(() => {
    const svgEl = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svgEl || !zoom || !selectedCountry) return;

    const selection = d3.select(svgEl);
    const drawerOffset = size.width >= 920 ? -195 : 0;
    const availableWidth = size.width >= 920 ? size.width - 420 : size.width;
    const targetCenterX = size.width / 2 + drawerOffset;
    const targetCenterY = size.width >= 920 ? size.height / 2 : size.height * 0.38;

    const feat = featureByCca3.get(selectedCountry.cca3);
    let cx: number | null = null;
    let cy: number | null = null;
    let scale = 3.5;

    if (feat) {
      const [[x0, y0], [x1, y1]] = pathGenerator.bounds(feat);
      const dx = x1 - x0;
      const dy = y1 - y0;

      // Antimeridian-crossing or multi-hemisphere territories span very wide bounds
      if (dx > size.width * 0.55 && selectedCountry.latlng) {
        const pt = projection([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
        if (pt) {
          cx = pt[0];
          cy = pt[1];
          scale = ANT_MERIDIAN_ZOOM_OVERRIDES[selectedCountry.cca3] ?? 2.8;
        }
      } else if (Number.isFinite(dx) && Number.isFinite(dy) && dx > 0 && dy > 0) {
        cx = (x0 + x1) / 2;
        cy = (y0 + y1) / 2;
        const maxScale = selectedCountry.area < 5000 ? 11 : 8;
        scale = Math.max(
          1.8,
          Math.min(maxScale, 0.55 / Math.max(dx / availableWidth, dy / size.height))
        );
      }
    }

    if (cx === null || cy === null) {
      const pt = projection([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
      if (!pt) return;
      cx = pt[0];
      cy = pt[1];
      scale = selectedCountry.area < 5000 ? 9 : 4.2;
    }

    const tx = targetCenterX - scale * cx;
    const ty = targetCenterY - scale * cy;

    selection
      .transition()
      .duration(720)
      .ease(d3.easeCubicOut)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
  }, [selectedCountry, focusRequest, featureByCca3, pathGenerator, projection, size.width, size.height]);

  // Reset world view when requested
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

  // Zoom +/- button controls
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
    return new Set(selectedCountry?.borders ?? []);
  }, [selectedCountry]);

  const markerPos = useMemo(() => {
    if (!selectedCountry) return null;
    const pt = projection([selectedCountry.latlng[1], selectedCountry.latlng[0]]);
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
    return { x: pt[0], y: pt[1] };
  }, [selectedCountry, projection]);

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
              const isSelected = Boolean(cca3 && selectedCountry?.cca3 === cca3);
              const isNeighbor = Boolean(cca3 && !isSelected && neighborSet.has(cca3));
              const isHovered = Boolean(cca3 && !isSelected && hoveredCca3 === cca3);

              const classes = [
                'country-path',
                item.country ? 'is-interactive' : 'is-unmapped',
                isSelected ? 'is-selected' : '',
                isNeighbor ? 'is-neighbor' : '',
                isHovered ? 'is-hovered' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <path
                  key={item.key}
                  d={item.d}
                  className={classes}
                  filter={isSelected ? 'url(#selected-glow)' : undefined}
                  onMouseEnter={(e) => {
                    if (!item.country) return;
                    setHoveredCca3(item.country.cca3);
                    setTooltip({
                      country: item.country,
                      x: e.clientX,
                      y: e.clientY,
                    });
                  }}
                  onMouseMove={(e) => {
                    if (!item.country) return;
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

                    const now = performance.now();
                    const prev = lastTapRef.current;
                    const isAlreadyFocused = selectedCountry?.cca3 === clicked.cca3;
                    const isDoubleTapOnFocused =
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

                    // Ignore second click of a rapid double-click started on an unfocused country
                    // so the mid-flight zoom animation never shifts selection onto a neighbor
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

      {tooltip && (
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
