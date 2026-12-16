import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Mail,
} from 'lucide-react';
import { AUTHOR_PROFILE } from '../data/authorProfile';
import { TerraLogo } from './TerraLogo';

export const AboutPanel: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(AUTHOR_PROFILE.email).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <aside className="country-panel about-panel" aria-label="About and Contact">
      <div className="about-hero">
        <TerraLogo size={46} />
        <div>
          <div className="panel-region-line">
            <span>About Terra</span>
          </div>
          <h1 className="panel-name">Terra World Atlas</h1>
          <p className="panel-subtitle">
            Clean interactive cartography, regional maps, and geography challenges.
          </p>
        </div>
      </div>

      <div className="about-card">
        <div className="about-creator-head">
          <div className="creator-avatar" aria-hidden="true">
            {AUTHOR_PROFILE.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h2 className="creator-name">{AUTHOR_PROFILE.name}</h2>
            <span className="creator-handle">
              @{AUTHOR_PROFILE.handle} · {AUTHOR_PROFILE.role}
            </span>
          </div>
        </div>

        <p className="about-bio">{AUTHOR_PROFILE.bio}</p>

        <div className="contact-actions">
          <div className="contact-row">
            <a
              href={`mailto:${AUTHOR_PROFILE.email}`}
              className="contact-link-btn"
            >
              <Mail size={15} />
              <span>{AUTHOR_PROFILE.email}</span>
            </a>
            <button
              type="button"
              className="panel-icon-btn"
              title="Copy email address"
              aria-label="Copy email address"
              onClick={handleCopyEmail}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>

          <a
            href={AUTHOR_PROFILE.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="contact-link-btn is-full"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0.5C5.37 0.5 0 5.87 0 12.5C0 17.81 3.44 22.3 8.21 23.89C8.81 24 9.03 23.63 9.03 23.31C9.03 23.02 9.02 22.27 9.02 21.27C5.67 22 4.97 19.66 4.97 19.66C4.42 18.27 3.63 17.9 3.63 17.9C2.54 17.16 3.71 17.17 3.71 17.17C4.92 17.26 5.55 18.41 5.55 18.41C6.62 20.25 8.37 19.72 9.06 19.41C9.17 18.63 9.48 18.1 9.83 17.8C7.16 17.5 4.35 16.47 4.35 11.87C4.35 10.56 4.82 9.49 5.58 8.65C5.46 8.35 5.05 7.13 5.7 5.49C5.7 5.49 6.71 5.17 9 6.72C9.96 6.45 10.98 6.32 12 6.31C13.02 6.32 14.04 6.45 15 6.72C17.29 5.17 18.3 5.49 18.3 5.49C18.95 7.13 18.54 8.35 18.42 8.65C19.19 9.49 19.65 10.56 19.65 11.87C19.65 16.48 16.84 17.5 14.16 17.79C14.59 18.16 14.98 18.89 14.98 20.01C14.98 21.62 14.97 22.91 14.97 23.31C14.97 23.63 15.18 24.01 15.79 23.89C20.56 22.3 24 17.8 24 12.5C24 5.87 18.63 0.5 12 0.5Z" />
            </svg>
            <span>GitHub · @{AUTHOR_PROFILE.handle}</span>
            <ExternalLink size={13} className="link-ext" />
          </a>

          <div
            className="portfolio-placeholder"
            aria-disabled="true"
            title="Portfolio website coming soon"
          >
            <div className="portfolio-left">
              <Briefcase size={15} />
              <span>Personal Portfolio</span>
            </div>
            <span className="coming-soon-badge">Coming Soon</span>
          </div>
        </div>
      </div>

      <div className="about-tech-card">
        <div className="section-label">
          <Code2 size={13} />
          <span>Built With & Data Sources</span>
        </div>
        <p className="about-tech-text">
          Powered by React, TypeScript, D3-Geo, and TopoJSON. Borders and
          regional maps use Natural Earth Admin-0 & Admin-1 data, enriched with
          World Bank population snapshots, SVG flags via flag-icons, and live
          Wikidata / Wikipedia regional insights.
        </p>
        <a
          href={AUTHOR_PROFILE.repoUrl}
          target="_blank"
          rel="noreferrer"
          className="wiki-link"
        >
          <span>View source repository on GitHub</span>
          <ExternalLink size={12} />
        </a>
      </div>
    </aside>
  );
};
