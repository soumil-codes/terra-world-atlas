import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  GitCompareArrows,
  Globe2,
  Layers,
  Mail,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { TerraLogo } from '../components/TerraLogo';
import { AUTHOR_PROFILE } from '../data/authorProfile';

const FEATURES = [
  {
    icon: Globe2,
    title: 'Interactive World Atlas',
    text: 'Explore 250 countries and territories with instant search, live local timezones, neighboring country jumps, and light/dark cartography.',
    to: '/',
    cta: 'Open Atlas',
  },
  {
    icon: Layers,
    title: 'Double-Tap Internal Maps',
    text: 'Double-tap any focused country to drill down into 239 Admin-1 subdivision maps with curated facts, capitals, and Wikipedia insights.',
    to: '/',
    cta: 'Try Drill-Down',
  },
  {
    icon: GitCompareArrows,
    title: 'Stretchable Compare Mode',
    text: 'Compare 2 to 5 nations simultaneously on the map with color-coded highlights, geodesic flight arcs, time differences, and scale bars.',
    to: '/compare',
    cta: 'Compare Nations',
  },
  {
    icon: Trophy,
    title: 'Explore Challenges',
    text: 'Test your geography across Map Finder (with compass & distance hints), Flag Sprint, and Capital Match with persistent best streaks.',
    to: '/challenges',
    cta: 'Play Challenges',
  },
];

export const AboutPage: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(AUTHOR_PROFILE.email).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="editorial-page" role="main" aria-label="About and Contact">
      <div className="editorial-container is-about">
        {/* Hero Banner */}
        <section className="about-banner">
          <div className="about-banner-emblem">
            <TerraLogo size={62} />
          </div>
          <div className="about-banner-text">
            <div className="panel-region-line">
              <Sparkles size={12} />
              <span>Interactive Cartography Project</span>
            </div>
            <h1 className="editorial-title">Terra — Interactive World Atlas</h1>
            <p className="editorial-lead">
              Designed to make global geography feel effortless, fast, and uncluttered—from
              macro continent comparisons down to individual states, provinces, and prefectures.
            </p>
            <div className="about-quick-links">
              <Link to="/" className="about-cta-primary">
                <span>Launch Atlas</span>
                <ArrowRight size={14} />
              </Link>
              <Link to="/insights" className="about-cta-secondary">
                <BarChart3 size={14} />
                <span>Browse Global Insights</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Creator & Contact Showcase */}
        <section className="about-two-col">
          <div className="editorial-card creator-showcase">
            <div className="creator-banner-row">
              <div className="creator-monogram" aria-hidden="true">
                SJ
              </div>
              <div>
                <span className="panel-region-line">Creator & Developer</span>
                <h2 className="creator-hero-name">{AUTHOR_PROFILE.name}</h2>
                <span className="creator-handle">@{AUTHOR_PROFILE.handle}</span>
              </div>
            </div>

            <p className="creator-hero-bio">{AUTHOR_PROFILE.bio}</p>

            <div className="creator-highlights">
              <div className="creator-pill">Interactive UI & Data Visualization</div>
              <div className="creator-pill">TypeScript · React · D3</div>
              <div className="creator-pill">Open-Source Web Tools</div>
            </div>
          </div>

          <div className="editorial-card contact-showcase">
            <div>
              <h2 className="card-heading">Get in Touch</h2>
              <p className="card-sub">
                Have feedback, feature ideas, or want to collaborate? Reach out anytime.
              </p>
            </div>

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

              <a
                href={AUTHOR_PROFILE.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="contact-link-btn is-full"
              >
                <Code2 size={15} />
                <span>Terra Source Repository</span>
                <ExternalLink size={13} className="link-ext" />
              </a>

              <div
                className="portfolio-placeholder is-expanded"
                aria-disabled="true"
                title="Personal portfolio website is currently in development"
              >
                <div className="portfolio-left">
                  <Briefcase size={15} />
                  <div>
                    <span className="portfolio-title">Personal Portfolio</span>
                    <span className="portfolio-sub">Projects & case studies launching soon</span>
                  </div>
                </div>
                <span className="coming-soon-badge">Coming Soon</span>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights Grid */}
        <section>
          <h2 className="section-heading">Inside Terra</h2>
          <div className="features-grid">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Link key={feat.title} to={feat.to} className="feature-card">
                  <div className="feature-icon-box">
                    <Icon size={18} />
                  </div>
                  <h3 className="feature-card-title">{feat.title}</h3>
                  <p className="feature-card-text">{feat.text}</p>
                  <span className="feature-card-cta">
                    <span>{feat.cta}</span>
                    <ArrowRight size={13} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Data & Tech Stack Strip */}
        <section className="editorial-card data-credits-card">
          <div className="card-head-row">
            <div>
              <h2 className="card-heading">Architecture & Open Data</h2>
              <p className="card-sub">
                Built cleanly with zero backend servers and static edge delivery
              </p>
            </div>
            <Database size={16} className="card-head-icon" />
          </div>

          <div className="credits-grid">
            <div className="credit-item">
              <span className="credit-name">D3-Geo & TopoJSON</span>
              <span className="credit-desc">Natural Earth, Mercator & Albers USA projections</span>
            </div>
            <div className="credit-item">
              <span className="credit-name">Natural Earth Vector</span>
              <span className="credit-desc">50m world borders + 239 Admin-1 subdivision maps</span>
            </div>
            <div className="credit-item">
              <span className="credit-name">World Bank & Countries</span>
              <span className="credit-desc">2025 population figures, currencies, timezones & ISO codes</span>
            </div>
            <div className="credit-item">
              <span className="credit-name">Wikidata & Wikipedia</span>
              <span className="credit-desc">Live regional summaries, capitals, populations & areas</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
