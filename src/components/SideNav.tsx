import React, { useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Globe2,
  GitCompareArrows,
  Trophy,
  User,
} from 'lucide-react';
import type { AppSection } from '../types/country';
import { TerraLogo } from './TerraLogo';

interface SideNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  compareCount: number;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  description: string;
  icon: React.FC<{ size?: number; strokeWidth?: number }>;
}> = [
  {
    id: 'atlas',
    label: 'Atlas',
    description: 'World map & country explorer',
    icon: Globe2,
  },
  {
    id: 'compare',
    label: 'Compare',
    description: 'Side-by-side country comparison',
    icon: GitCompareArrows,
  },
  {
    id: 'challenges',
    label: 'Challenges',
    description: 'Geography trivia & map games',
    icon: Trophy,
  },
  {
    id: 'insights',
    label: 'Insights',
    description: 'Global rankings & world records',
    icon: BarChart3,
  },
  {
    id: 'about',
    label: 'About',
    description: 'Creator info, email & portfolio',
    icon: User,
  },
];

export const SideNav: React.FC<SideNavProps> = ({
  activeSection,
  onSelectSection,
  compareCount,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <nav
      className={`side-nav ${expanded ? 'is-expanded' : ''}`}
      aria-label="Primary navigation"
    >
      <button
        type="button"
        className="side-nav-brand"
        onClick={() => onSelectSection('atlas')}
        title="Terra — Interactive World Atlas"
      >
        <TerraLogo size={30} className="brand-logo-svg" />
        <div className="side-nav-brand-text">
          <span className="brand-title">Terra</span>
          <span className="brand-tagline">World Atlas</span>
        </div>
      </button>

      <div className="side-nav-items" role="tablist" aria-orientation="vertical">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={
                item.id === 'compare' && compareCount > 0
                  ? `${item.label} (${compareCount})`
                  : item.label
              }
              title={expanded ? item.description : `${item.label} — ${item.description}`}
              className={`side-nav-item ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectSection(item.id)}
            >
              <span className="side-nav-icon-wrap">
                <Icon size={18} strokeWidth={2} />
                {item.id === 'compare' && compareCount > 0 && !expanded && (
                  <span className="nav-mini-badge" aria-hidden="true">
                    {compareCount}
                  </span>
                )}
              </span>
              <span className="side-nav-label">{item.label}</span>
              {item.id === 'compare' && compareCount > 0 && expanded && (
                <span className="nav-pill-count">{compareCount}</span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="side-nav-collapse"
        onClick={() => setExpanded((v) => !v)}
        title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
        aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {expanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        <span className="side-nav-label">Collapse</span>
      </button>
    </nav>
  );
};
