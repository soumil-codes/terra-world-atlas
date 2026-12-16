import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  GitCompareArrows,
  Globe2,
  Moon,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import { useAtlas } from '../context/AtlasContext';
import { TerraLogo } from './TerraLogo';

const NAV_ITEMS = [
  {
    to: '/',
    label: 'Atlas',
    icon: Globe2,
    end: true,
  },
  {
    to: '/compare',
    label: 'Compare',
    icon: GitCompareArrows,
    end: false,
  },
  {
    to: '/challenges',
    label: 'Challenges',
    icon: Trophy,
    end: false,
  },
  {
    to: '/insights',
    label: 'Insights',
    icon: BarChart3,
    end: false,
  },
  {
    to: '/about',
    label: 'About',
    icon: User,
    end: false,
  },
];

export const TopNav: React.FC = () => {
  const { comparedCountries, theme, toggleTheme } = useAtlas();

  return (
    <header className="top-nav" role="banner">
      <NavLink
        to="/"
        end
        className="top-nav-brand"
        title="Terra — Interactive World Atlas"
      >
        <TerraLogo size={28} />
        <span className="top-nav-brand-name">Terra</span>
      </NavLink>

      <nav className="top-nav-links" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `top-nav-link ${isActive ? 'is-active' : ''}`
              }
            >
              <Icon size={15} strokeWidth={2} />
              <span>{item.label}</span>
              {item.to === '/compare' && comparedCountries.length > 0 && (
                <span className="top-nav-badge">{comparedCountries.length}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="top-nav-actions">
        <button
          type="button"
          className="top-nav-theme-btn"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </div>
    </header>
  );
};
