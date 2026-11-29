'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { REGION_CONFIG } from '@/lib/region';

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#flood-safety', label: 'Flood Safety' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#about', label: 'About' },
];

type LandingIconName =
  | 'menu'
  | 'close'
  | 'emergency'
  | 'shield'
  | 'hazard'
  | 'clipboard'
  | 'verified'
  | 'checkbox'
  | 'phone';

const ICON_PATHS: Record<LandingIconName, string> = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6l-12 12',
  emergency: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9',
  shield: 'M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z',
  hazard: 'M12 4L3 20h18L12 4zm0 6v4m0 3.5h.01',
  clipboard:
    'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 12h6M9 16h4',
  verified: 'M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3zm-2.5 9.2l1.8 1.8 3.7-3.8',
  checkbox:
    'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm3.5 9l2.5 2.5L15.5 9.5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
};

function LandingIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: LandingIconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'emergency' ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export default function CitizenHomePage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstDrawerLinkRef = useRef<HTMLAnchorElement>(null);
  const wasOpenRef = useRef(false);
  const restoreFocusOnCloseRef = useRef(false);

  const closeMobileMenu = useCallback((restoreFocus: boolean) => {
    restoreFocusOnCloseRef.current = restoreFocus;
    setIsMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      wasOpenRef.current = true;
      firstDrawerLinkRef.current?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          closeMobileMenu(true);
        }
      };

      const handlePointerDown = (event: PointerEvent) => {
        if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
          closeMobileMenu(false);
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      document.addEventListener('pointerdown', handlePointerDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('pointerdown', handlePointerDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (restoreFocusOnCloseRef.current) {
        restoreFocusOnCloseRef.current = false;
        menuButtonRef.current?.focus();
      }
    }
  }, [isMobileMenuOpen, closeMobileMenu]);

  return (
    <div className="bg-hero-navy text-white font-pt-sans antialiased min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:items-center focus:min-h-[44px] focus:px-4 focus:py-2 focus:rounded focus:bg-cta-orange focus:text-on-cta-orange focus:font-pt-sans focus:text-sm focus:font-bold focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Immersive Photographic Hero with Transparent Header */}
      <section
        id="home"
        className="relative min-h-[85svh] md:min-h-[88vh] flex flex-col justify-between overflow-hidden bg-hero-navy"
      >
        {/* Full-bleed Rescue Boat Photograph with responsive object positioning */}
        <Image
          src="/images/hero-rescue-boat.png"
          alt="Rescue personnel in orange life jackets navigating floodwater in a yellow rescue boat"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center md:object-[68%_center] lg:object-[72%_center]"
        />
        {/* Balanced Deep Navy (#061B2A) to Teal (#064B4B) Gradient Overlay */}
        <div
          className="absolute inset-0 bg-gradient-to-b from-hero-navy/85 via-hero-navy/75 to-hero-teal/45 lg:bg-gradient-to-r lg:from-hero-navy/90 lg:via-hero-navy/55 lg:to-hero-teal/25"
          aria-hidden="true"
        />

        {/* Transparent Navigation Overlay */}
        <header ref={headerRef} className="relative z-20 w-full">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 md:h-24 flex items-center justify-between gap-4 md:gap-6">
            <a
              href="#home"
              className="flex items-center gap-2 min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta-orange rounded shrink-0"
            >
              <svg
                className="w-7 h-7 md:w-8 md:h-8 text-white shrink-0"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="2"
                  y="2"
                  width="28"
                  height="28"
                  rx="4"
                  stroke="currentColor"
                  strokeWidth="2.25"
                />
                <path
                  d="M8 12H24M8 17H20M8 22H15"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="square"
                />
              </svg>
              <span className="font-archivo text-base md:text-xl font-semibold text-white leading-none">
                FloodRelay
              </span>
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-6 lg:gap-8"
            >
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="font-pt-sans text-sm font-bold tracking-[0.01em] whitespace-nowrap text-white hover:text-cta-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cta-orange rounded transition-colors duration-100 ease-out"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/citizen/request"
                className="inline-flex items-center justify-center min-h-[44px] bg-cta-orange text-on-cta-orange hover:bg-cta-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white px-3.5 md:px-6 md:py-3 rounded font-pt-sans text-xs md:text-sm font-bold whitespace-nowrap transition-colors duration-100 ease-out"
              >
                Request Rescue
              </Link>

              <button
                ref={menuButtonRef}
                type="button"
                aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                onClick={() => {
                  if (isMobileMenuOpen) {
                    closeMobileMenu(true);
                  } else {
                    setIsMobileMenuOpen(true);
                  }
                }}
                className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-white/40 bg-hero-navy/40 text-white hover:bg-hero-navy/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta-orange transition-colors duration-100 ease-out"
              >
                <LandingIcon name={isMobileMenuOpen ? 'close' : 'menu'} className="w-5 h-5" />
              </button>
            </div>
          </div>

          {isMobileMenuOpen && (
            <nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"
              className="md:hidden border-t border-white/20 bg-hero-navy/95 px-4 py-3 flex flex-col gap-1"
            >
              {NAV_LINKS.map((item, idx) => (
                <a
                  key={item.href}
                  ref={idx === 0 ? firstDrawerLinkRef : undefined}
                  href={item.href}
                  onClick={() => closeMobileMenu(false)}
                  className={`font-pt-sans text-sm font-bold min-h-[44px] flex items-center py-2.5 px-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-cta-orange ${
                    idx === 0
                      ? 'text-white hover:text-cta-orange'
                      : 'text-brand-inverse-on-surface hover:text-cta-orange'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </header>

        {/* Left-Aligned Hero Content */}
        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-10 lg:py-16 flex-1 flex flex-col justify-center">
          <div className="max-w-xl flex flex-col gap-4">
            <p className="font-spline-mono text-sm font-medium text-brand-inverse-primary uppercase tracking-widest">
              DELHI NCR · FLOOD RESPONSE
            </p>
            <p className="font-archivo text-base md:text-xl font-semibold text-brand-inverse-primary">
              One Humanity. One Responsibility. Every Life Matters.
            </p>
            <h1 className="font-archivo text-[32px] leading-[38px] tracking-[-0.25px] lg:text-[56px] lg:leading-[62px] lg:tracking-[-0.75px] font-bold text-white text-balance">
              When Flooding Happens, Every Report Matters.
            </h1>
            <p className="font-pt-sans text-base md:text-lg leading-relaxed text-brand-inverse-on-surface text-pretty">
              We believe humanity is one. Every person deserves dignity, compassion, and help,
              regardless of where they come from. Help response teams understand what is happening
              on the ground by reporting flooding and requesting flood-rescue assistance.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-4 pt-2">
              <Link
                href="/citizen/request"
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center border border-transparent bg-cta-orange text-on-cta-orange hover:bg-cta-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white px-6 py-3 rounded font-pt-sans text-sm font-bold whitespace-nowrap transition-colors duration-100 ease-out"
              >
                Request Rescue
              </Link>

              <a
                href="#how-it-works"
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center border border-white text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white px-6 py-3 rounded font-pt-sans text-sm font-bold whitespace-nowrap transition-colors duration-100 ease-out"
              >
                How It Works
              </a>
            </div>
          </div>
        </div>

        {/* Compact Emergency Notice at Bottom of Hero */}
        <div className="relative z-10 w-full border-t border-white/20 bg-hero-navy/90">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex items-start sm:items-center gap-2.5">
            <LandingIcon
              name="emergency"
              className="w-5 h-5 text-cta-orange shrink-0 mt-0.5 sm:mt-0"
            />
            <p className="font-pt-sans text-sm sm:text-base text-white">
              <strong>
                In immediate danger? Call{' '}
                <a
                  href={`tel:${REGION_CONFIG.emergencyNumber}`}
                  className="font-spline-mono text-cta-orange underline underline-offset-4 hover:text-white transition-colors"
                >
                  {REGION_CONFIG.emergencyNumber}
                </a>
                .
              </strong>{' '}
              <span className="text-brand-inverse-on-surface block sm:inline mt-0.5 sm:mt-0">
                FloodRelay is a demonstration platform and does not replace official emergency
                services.
              </span>
            </p>
          </div>
        </div>
      </section>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Deep Navy Editorial Section: Ground-Level Coordination (#about) */}
        <section
          id="about"
          className="bg-hero-navy text-white py-10 md:py-16 border-t border-white/15"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col gap-2">
              <p className="font-spline-mono text-sm font-medium text-brand-inverse-primary uppercase tracking-wider">
                Ground-Level Coordination
              </p>
              <h2 className="font-archivo text-[26px] leading-[34px] lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.25px] font-bold text-white text-balance">
                Turning local reports into clear operational context.
              </h2>
            </div>
            <div className="lg:col-span-7 flex flex-col gap-4">
              <p className="font-pt-sans text-base md:text-lg leading-relaxed text-brand-inverse-on-surface text-pretty">
                During severe monsoon waterlogging across {REGION_CONFIG.label}, official helplines
                receive high call volumes while conditions shift block by block. FloodRelay provides
                a structured intake channel where residents can document exact street locations,
                water conditions, and people needing assistance.
              </p>
              <p className="font-pt-sans text-sm md:text-base text-brand-muted-text text-pretty">
                Every submitted request is reviewed by human operators who coordinate local support
                teams. Automated intake organizes the details—human judgment guides every response
                decision.
              </p>
            </div>
          </div>
        </section>

        {/* Photographic & Editorial Section: Flood Safety */}
        <section
          id="flood-safety"
          className="bg-off-white text-on-off-white py-10 md:py-16 border-t border-brand-border"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col gap-6 md:gap-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
              <div className="lg:col-span-5 flex flex-col gap-2 md:gap-4">
                <p className="font-spline-mono text-sm font-medium text-hero-teal uppercase tracking-wider">
                  Public Safety Guidance
                </p>
                <h2 className="font-archivo text-[26px] leading-[34px] lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.25px] font-bold text-on-off-white">
                  Flood Safety Information
                </h2>
                <p className="font-pt-sans text-base md:text-lg text-brand-slate-text text-pretty">
                  Practical steps to protect your household and stay clear of urban flood hazards
                  across {REGION_CONFIG.label}.
                </p>
              </div>
              <div className="lg:col-span-7">
                <figure className="border border-brand-border rounded overflow-hidden bg-white">
                  <div className="relative w-full aspect-[16/9]">
                    <Image
                      src="/images/safety-flood-delhi-ncr.jpg"
                      alt="Civil defense personnel and residents placing sandbags along a flooded residential lane in Delhi NCR"
                      fill
                      sizes="(min-width: 1024px) 58vw, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="px-4 py-2 border-t border-brand-border font-pt-sans text-sm text-brand-slate-text">
                    Residents and civil defense volunteers reinforcing a waterlogged residential
                    lane during heavy monsoon rain.
                  </figcaption>
                </figure>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 pt-4 md:pt-6 border-t border-brand-border divide-y md:divide-y-0 divide-brand-border">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <LandingIcon name="shield" className="w-5 h-5 text-hero-teal shrink-0" />
                  <h3 className="font-archivo text-base md:text-xl font-semibold text-on-off-white">
                    What to do during flooding
                  </h3>
                </div>
                <ul className="list-disc pl-5 space-y-2 font-pt-sans text-sm md:text-base text-brand-slate-text marker:text-hero-teal">
                  <li>Move to upper floors or higher ground if water enters ground-level rooms.</li>
                  <li>Switch off main electrical breakers and gas supply if safe to do so.</li>
                  <li>
                    Keep phones charged and store medicines and documents in a waterproof bag.
                  </li>
                </ul>
              </div>

              <div className="pt-4 md:pt-0 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <LandingIcon name="hazard" className="w-5 h-5 text-emergency-orange shrink-0" />
                  <h3 className="font-archivo text-base md:text-xl font-semibold text-on-off-white">
                    Places to avoid
                  </h3>
                </div>
                <ul className="list-disc pl-5 space-y-2 font-pt-sans text-sm md:text-base text-brand-slate-text marker:text-emergency-orange">
                  <li>Do not walk or drive through moving floodwater or submerged underpasses.</li>
                  <li>
                    Stay well clear of fallen power lines, streetlamp poles, and transformers.
                  </li>
                  <li>Avoid Yamuna floodplain embankments, storm drains, and unstable walls.</li>
                </ul>
              </div>

              <div className="pt-4 md:pt-0 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <LandingIcon name="clipboard" className="w-5 h-5 text-hero-teal shrink-0" />
                  <h3 className="font-archivo text-base md:text-xl font-semibold text-on-off-white">
                    Details to share
                  </h3>
                </div>
                <ul className="list-disc pl-5 space-y-2 font-pt-sans text-sm md:text-base text-brand-slate-text marker:text-hero-teal">
                  <li>Exact house or building number, sector or colony, and nearest landmark.</li>
                  <li>Approximate water depth, whether water is rising, and road access status.</li>
                  <li>Number of people affected and any urgent medical or mobility needs.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Teal Section: Three-Step Reporting Workflow */}
        <section id="how-it-works" className="bg-hero-teal text-white py-10 md:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col gap-6 md:gap-8">
            <div className="max-w-2xl flex flex-col gap-2">
              <p className="font-spline-mono text-sm font-medium text-brand-inverse-primary uppercase tracking-wider">
                Three-Step Workflow
              </p>
              <h2 className="font-archivo text-[26px] leading-[34px] lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.25px] font-bold text-white">
                How FloodRelay Works
              </h2>
              <p className="font-pt-sans text-base md:text-lg text-brand-inverse-on-surface text-pretty">
                From citizen submission to human-supervised coordination in three clear steps.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
              <div className="border-t-2 border-brand-inverse-primary/50 pt-4 md:pt-6 flex flex-col gap-2">
                <span className="font-spline-mono text-sm font-medium text-brand-inverse-primary">
                  STEP 1
                </span>
                <h3 className="font-archivo text-xl font-semibold text-white">
                  Submit your situation and location
                </h3>
                <p className="font-pt-sans text-sm md:text-base text-brand-inverse-on-surface">
                  Enter your street address, sector or locality, nearest landmark, and current
                  flooding or safety conditions.
                </p>
              </div>

              <div className="border-t-2 border-brand-inverse-primary/50 pt-4 md:pt-6 flex flex-col gap-2">
                <span className="font-spline-mono text-sm font-medium text-brand-inverse-primary">
                  STEP 2
                </span>
                <h3 className="font-archivo text-xl font-semibold text-white">
                  The request reaches the operator team
                </h3>
                <p className="font-pt-sans text-sm md:text-base text-brand-inverse-on-surface">
                  Your report enters the coordination queue where duty operators verify location and
                  urgency details.
                </p>
              </div>

              <div className="border-t-2 border-brand-inverse-primary/50 pt-4 md:pt-6 flex flex-col gap-2">
                <span className="font-spline-mono text-sm font-medium text-brand-inverse-primary">
                  STEP 3
                </span>
                <h3 className="font-archivo text-xl font-semibold text-white">
                  Operators review and coordinate resources
                </h3>
                <p className="font-pt-sans text-sm md:text-base text-brand-inverse-on-surface">
                  Operators evaluate requests alongside local conditions to plan field support.
                  Submission does not guarantee physical deployment.
                </p>
              </div>
            </div>

            <div className="border-t border-white/20 pt-4 md:pt-6 flex items-start sm:items-center gap-2.5">
              <LandingIcon
                name="verified"
                className="w-5 h-5 text-brand-inverse-primary shrink-0 mt-0.5 sm:mt-0"
              />
              <p className="font-pt-sans text-sm md:text-base text-brand-inverse-on-surface">
                <strong>Human supervision:</strong> All triage, prioritization, and rescue
                decision-making remain under human operator supervision.
              </p>
            </div>
          </div>
        </section>

        {/* Off-White Section: Before You Report */}
        <section className="bg-off-white text-on-off-white py-10 md:py-16 border-b border-brand-border">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col gap-3 md:gap-4">
              <p className="font-spline-mono text-sm font-medium text-hero-teal uppercase tracking-wider">
                Preparation Checklist
              </p>
              <h2 className="font-archivo text-[26px] leading-[34px] lg:text-[36px] lg:leading-[44px] lg:tracking-[-0.25px] font-bold text-on-off-white">
                Before You Report
              </h2>
              <p className="font-pt-sans text-base md:text-lg text-brand-slate-text text-pretty">
                Confirm these three details before opening the emergency request form so operators
                can act without follow-up delays.
              </p>
              <div className="hidden lg:block pt-1">
                <Link
                  href="/citizen/request"
                  className="inline-flex items-center justify-center min-h-[46px] bg-cta-orange text-on-cta-orange hover:bg-cta-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-navy px-6 py-3 rounded font-pt-sans text-sm font-bold whitespace-nowrap transition-colors duration-100 ease-out"
                >
                  Request Rescue
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-brand-border rounded divide-y divide-brand-border">
              <div className="p-4 md:p-6 flex items-start gap-3 md:gap-4">
                <LandingIcon
                  name="checkbox"
                  className="w-[22px] h-[22px] text-hero-teal shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="font-archivo text-base font-semibold text-on-off-white">
                    1. Provide an accurate location
                  </h3>
                  <p className="font-pt-sans text-sm md:text-base text-brand-slate-text">
                    Include your full address, sector or colony, pin code if known, and a clear
                    nearby landmark.
                  </p>
                </div>
              </div>

              <div className="p-4 md:p-6 flex items-start gap-3 md:gap-4">
                <LandingIcon
                  name="checkbox"
                  className="w-[22px] h-[22px] text-hero-teal shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="font-archivo text-base font-semibold text-on-off-white">
                    2. Describe the situation clearly
                  </h3>
                  <p className="font-pt-sans text-sm md:text-base text-brand-slate-text">
                    State whether water is entering the home, if power is out, or if nearby roads
                    are impassable.
                  </p>
                </div>
              </div>

              <div className="p-4 md:p-6 flex items-start gap-3 md:gap-4">
                <LandingIcon
                  name="checkbox"
                  className="w-[22px] h-[22px] text-hero-teal shrink-0 mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="font-archivo text-base font-semibold text-on-off-white">
                    3. Mention people who need assistance
                  </h3>
                  <p className="font-pt-sans text-sm md:text-base text-brand-slate-text">
                    Specify the number of people at the location and note any elderly residents,
                    children, or medical needs.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:hidden">
              <Link
                href="/citizen/request"
                className="w-full min-h-[46px] inline-flex items-center justify-center bg-cta-orange text-on-cta-orange hover:bg-cta-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-navy px-6 py-3 rounded font-pt-sans text-sm font-bold whitespace-nowrap transition-colors duration-100 ease-out"
              >
                Request Rescue
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Deep Navy Footer */}
      <footer className="bg-hero-navy text-white py-10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col gap-6 md:gap-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
            <div className="md:col-span-5 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <svg
                  className="w-6 h-6 md:w-7 md:h-7 text-cta-orange shrink-0"
                  viewBox="0 0 32 32"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="2"
                    y="2"
                    width="28"
                    height="28"
                    rx="4"
                    stroke="currentColor"
                    strokeWidth="2.25"
                  />
                  <path
                    d="M8 12H24M8 17H20M8 22H15"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="square"
                  />
                </svg>
                <span className="font-archivo text-xl font-semibold text-white">FloodRelay</span>
              </div>
              <p className="font-pt-sans text-sm text-brand-inverse-on-surface max-w-sm">
                A citizen-facing flood emergency reporting and response coordination platform for
                the {REGION_CONFIG.label} region.
              </p>
            </div>

            <div className="md:col-span-3 flex flex-col gap-2">
              <h3 className="font-pt-sans text-sm font-bold text-white">Navigation</h3>
              <ul className="flex flex-wrap md:flex-col gap-x-6 gap-y-2 md:gap-1.5 font-pt-sans text-sm text-brand-inverse-on-surface">
                {NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="hover:text-cta-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-cta-orange rounded transition-colors"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                <li>
                  <Link
                    href="/limitations"
                    className="hover:text-cta-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-cta-orange rounded transition-colors"
                  >
                    Operational Limitations
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 flex flex-col gap-2">
              <h3 className="font-pt-sans text-sm font-bold text-white">
                Official Emergency Helpline
              </h3>
              <div className="flex items-center gap-2">
                <LandingIcon name="phone" className="w-5 h-5 text-cta-orange shrink-0" />
                <a
                  href={`tel:${REGION_CONFIG.emergencyNumber}`}
                  className="font-spline-mono text-sm font-medium text-white hover:text-cta-orange underline underline-offset-4 transition-colors"
                >
                  Emergency Number: {REGION_CONFIG.emergencyNumber}
                </a>
              </div>
              <p className="font-pt-sans text-sm text-brand-inverse-on-surface">
                Always dial {REGION_CONFIG.emergencyNumber} for immediate police, fire, or medical
                rescue services.
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="font-pt-sans text-sm text-brand-inverse-on-surface">
              <strong>Disclaimer:</strong> FloodRelay is a demonstration platform and is not an
              official government service. All triage and rescue decisions remain under human
              supervision.
            </p>
            <p className="font-spline-mono text-sm font-medium text-brand-inverse-on-surface shrink-0">
              {REGION_CONFIG.label}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
