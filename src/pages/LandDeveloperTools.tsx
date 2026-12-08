import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Building2,
  Check,
  Clock3,
  CreditCard,
  FileCheck2,
  FileText,
  Globe2,
  Headphones,
  LayoutDashboard,
  Mail,
  Map,
  Menu,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

import estateLakeHero from "@/assets/land-developer-tools/estate-lake-hero.webp";
import liveInventory from "@/assets/land-developer-tools/stand-sales-live-inventory.png";
import digitalOffer from "@/assets/land-developer-tools/stand-sales-digital-offer.png";
import cardPayment from "@/assets/land-developer-tools/stand-sales-card-payment.png";
import portalLogin from "@/assets/land-developer-tools/customer-portal-login.png";
import portalDashboard from "@/assets/land-developer-tools/customer-portal-dashboard.png";
import monthlyStatements from "@/assets/land-developer-tools/customer-monthly-statements.png";
import collectionSchedule from "@/assets/land-developer-tools/finance-collection-schedule.png";
import reportingDashboard from "@/assets/land-developer-tools/finance-reporting-dashboard.png";

const DEMO_MESSAGE = "Hi, I want StandLedger Land Developer Tools for my estate.";
const WHATSAPP_URL = `https://wa.me/263783002138?text=${encodeURIComponent(DEMO_MESSAGE)}`;
const LIVE_EXAMPLE = "Live example from a StandLedger estate deployment (LakeCity)";

const navigation = [
  { label: "The shift", id: "shift" },
  { label: "Why engagement", id: "engagement" },
  { label: "The tools", id: "tools" },
  { label: "Collections", id: "collections" },
];

type ProductImage = {
  src: string;
  alt: string;
  label: string;
};

type Product = {
  id: string;
  number: string;
  eyebrow: string;
  name: string;
  promise: string;
  bullets: string[];
  icon: LucideIcon;
  images: ProductImage[];
};

const products: Product[] = [
  {
    id: "estate-website",
    number: "01",
    eyebrow: "Digital shopfront",
    name: "Estate Marketing Website",
    promise: "Your estate story, built for overseas buyers who decide on their phone.",
    icon: Globe2,
    bullets: [
      "A branded, multi-page estate website that feels credible from the first tap.",
      "Mobile-first pages for buyers browsing from the UK, South Africa, the US, Canada and beyond.",
      "Clear enquiry paths that turn interest into a structured sales conversation.",
      "Search-engine foundations and share-ready pages for social and WhatsApp distribution.",
    ],
    images: [
      {
        src: estateLakeHero,
        alt: "LakeCity estate roads, residential stands and lakeside homes at sunrise",
        label: "LakeCity estate presented through the StandLedger ecosystem",
      },
    ],
  },
  {
    id: "sales-wizard",
    number: "02",
    eyebrow: "From discovery to signed offer",
    name: "Stand Sales Wizard & Live Inventory",
    promise: "Let diaspora buyers choose a stand, see live availability, and start an offer without flying home.",
    icon: Map,
    bullets: [
      "Interactive inventory in a map or grid, designed for confident remote selection.",
      "Live sheet sync moves sold and reserved stands out of availability in near real time.",
      "Clear stand tiers with VAT shown upfront, so buyers understand the offer before committing.",
      "A guided journey from stand to offer, payment, welcome and portal access.",
      "Digital KYC and offer intake replace scattered documents and incomplete WhatsApp threads.",
    ],
    images: [
      {
        src: liveInventory,
        alt: "LakeCity live stand inventory with availability and stand selection controls",
        label: LIVE_EXAMPLE,
      },
      {
        src: digitalOffer,
        alt: "LakeCity digital offer form with purchaser identity and acceptance fields",
        label: LIVE_EXAMPLE,
      },
    ],
  },
  {
    id: "customer-portal",
    number: "03",
    eyebrow: "A permanent buyer relationship",
    name: "Customer Portal",
    promise: "Every buyer gets a transparent account — balances, schedules, statements and agreements — from anywhere in the world.",
    icon: LayoutDashboard,
    bullets: [
      "Secure sign-in with two-factor verification protects buyer accounts.",
      "A clear home dashboard keeps progress, balances and next actions visible.",
      "Monthly statements and payment history give buyers a record they can trust.",
      "Agreement documents stay available without another request to your office.",
      "Fewer ‘what do I owe?’ calls, with account updates in the buyer’s hands.",
    ],
    images: [
      {
        src: portalLogin,
        alt: "LakeCity customer portal sign-in with stand number and password fields",
        label: LIVE_EXAMPLE,
      },
      {
        src: portalDashboard,
        alt: "LakeCity customer dashboard showing payment progress and account documents",
        label: LIVE_EXAMPLE,
      },
      {
        src: monthlyStatements,
        alt: "LakeCity monthly statements area explaining automated financial reporting",
        label: LIVE_EXAMPLE,
      },
    ],
  },
  {
    id: "payment-gateway",
    number: "04",
    eyebrow: "Payment rails that close the loop",
    name: "Payment Gateway Implementation",
    promise: "Accept diaspora payments with clear instructions and automatic sold-stand and receipt write-back.",
    icon: CreditCard,
    bullets: [
      "Card and local payment rails, including iVeri and Paynow-class implementation patterns.",
      "Bank and bill-pay paths, with Zikimall-style instructions when a buyer needs them.",
      "Server-side confirmation protects the integrity of each completed payment.",
      "Purpose-built return and payment-status screens keep buyers informed after checkout.",
      "Reconciliation hooks write the outcome back into your sales ledger and inventory.",
    ],
    images: [
      {
        src: cardPayment,
        alt: "LakeCity card payment step with secure checkout and payment-status controls",
        label: LIVE_EXAMPLE,
      },
    ],
  },
  {
    id: "accounting-bridge",
    number: "05",
    eyebrow: "One financial truth",
    name: "Accounting & ERP Bridge",
    promise: "Collections and customer truth that match your books.",
    icon: RefreshCw,
    bullets: [
      "Connect collections to Odoo and similar ERP or accounting environments.",
      "Posted payments become the financial source of truth across the customer journey.",
      "Collection schedules keep instalment expectations visible to your team.",
      "Finance and management dashboards turn activity into operational reporting.",
      "Customer-facing balances and internal records follow the same reconciled numbers.",
    ],
    images: [
      {
        src: reportingDashboard,
        alt: "StandLedger estate reporting dashboard with collection and payment visualisations",
        label: LIVE_EXAMPLE,
      },
      {
        src: collectionSchedule,
        alt: "StandLedger collection schedule with instalment status and payment tracking columns",
        label: LIVE_EXAMPLE,
      },
    ],
  },
  {
    id: "ai-collections",
    number: "06",
    eyebrow: "Respectful follow-up at scale",
    name: "AI Collections Suite",
    promise: "When buyers slip, StandLedger follows up on the right channel — without burning out your team.",
    icon: Bot,
    bullets: [
      "Voice agents call customers in arrears, verify identity, quote stand obligations and leave voicemail when needed.",
      "Automated email sequences give buyers a clear statement and practical payment options.",
      "WhatsApp bots and approved templates support compliant, automated conversations.",
      "Business-hours and timezone-aware contact respects buyers living across diaspora time zones.",
      "A collections command centre helps your team prioritise, supervise and intervene.",
    ],
    images: [
      {
        src: collectionSchedule,
        alt: "StandLedger collection schedule supporting organised instalment follow-up",
        label: LIVE_EXAMPLE,
      },
    ],
  },
];

function setMeta(selector: string, attribute: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value);
}

function useLandDeveloperToolsSeo() {
  useEffect(() => {
    const title = "StandLedger Land Developer Tools | Zimbabwe stand sales for diaspora buyers";
    const description = "Estate websites, live stand sales, customer portals, payment rails, accounting integration and AI collections for Zimbabwe land developers selling to diaspora buyers.";
    const url = "https://lakecity.standledger.io/landdevelopertools";

    document.title = title;
    setMeta('meta[name="title"]', "content", title);
    setMeta('meta[name="description"]', "content", description);
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:url"]', "content", url);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:site_name"]', "content", "StandLedger");
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", description);
    setMeta('meta[name="twitter:url"]', "content", url);

    return () => {
      const portalTitle = "LakeCity Portal – Manage Your Stand & Payments";
      const portalDescription = "Access your LakeCity account to view stand information, payment schedules, and documents. Trusted by property owners.";
      document.title = portalTitle;
      setMeta('meta[name="title"]', "content", portalTitle);
      setMeta('meta[name="description"]', "content", "Sign in to your LakeCity account to view stand details, track payments, and access important documents. Secure, mobile-friendly customer portal.");
      setMeta('link[rel="canonical"]', "href", "https://lakecity.standledger.io");
      setMeta('meta[property="og:url"]', "content", "https://lakecity.standledger.io");
      setMeta('meta[property="og:title"]', "content", portalTitle);
      setMeta('meta[property="og:description"]', "content", portalDescription);
      setMeta('meta[property="og:site_name"]', "content", "LakeCity Portal");
      setMeta('meta[name="twitter:title"]', "content", portalTitle);
      setMeta('meta[name="twitter:description"]', "content", portalDescription);
      setMeta('meta[name="twitter:url"]', "content", "https://lakecity.standledger.io");
    };
  }, []);
}

function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`ldt-reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function DemoLink({ className = "", children = "Request a demo" }: { className?: string; children?: ReactNode }) {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noreferrer"
      className={`group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-sl-gold px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-sl-gold/20 transition duration-300 hover:-translate-y-0.5 hover:bg-sl-gold-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sl-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background ${className}`}
    >
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      {children}
      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
    </a>
  );
}

function SectionHeading({ eyebrow, title, copy }: { eyebrow: string; title: ReactNode; copy?: string }) {
  return (
    <div className="max-w-3xl">
      <p className="mb-5 text-xs font-bold uppercase tracking-[0.24em] text-sl-gold">{eyebrow}</p>
      <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">{title}</h2>
      {copy ? <p className="mt-6 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">{copy}</p> : null}
    </div>
  );
}

function ScreenshotGallery({ images }: { images: ProductImage[] }) {
  return (
    <div className={`grid gap-4 ${images.length > 1 ? "sm:grid-cols-2" : ""}`}>
      {images.map((image, index) => (
        <figure
          key={`${image.src}-${image.label}`}
          className={`ldt-screenshot overflow-hidden rounded-2xl border border-border/15 bg-background/70 ${images.length === 3 && index === 0 ? "sm:col-span-2" : ""}`}
        >
          <div className="aspect-[16/10] overflow-hidden border-b border-border/10 bg-muted/30">
            <img
              src={image.src}
              alt={image.alt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top transition duration-700 hover:scale-[1.015]"
            />
          </div>
          <figcaption className="px-4 py-3 text-xs leading-5 text-muted-foreground">
            <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-sl-gold align-middle" aria-hidden="true" />
            {image.label}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function ProductSection({ product, index }: { product: Product; index: number }) {
  const Icon = product.icon;
  const reversed = index % 2 === 1;

  return (
    <section id={product.id} aria-labelledby={`${product.id}-title`} className="scroll-mt-24 border-t border-border/10 py-20 sm:py-28 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className={`grid items-center gap-12 lg:grid-cols-12 lg:gap-16 ${reversed ? "lg:[&>*:first-child]:order-2" : ""}`}>
          <Reveal className="lg:col-span-5">
            <div className="mb-8 flex items-center gap-4">
              <span className="font-display text-5xl font-semibold text-sl-gold/35">{product.number}</span>
              <span className="h-px w-10 bg-sl-gold/40" aria-hidden="true" />
              <Icon className="h-6 w-6 text-sl-gold" aria-hidden="true" />
            </div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.22em] text-sl-gold">{product.eyebrow}</p>
            <h3 id={`${product.id}-title`} className="font-display text-4xl font-semibold leading-tight text-foreground sm:text-5xl">{product.name}</h3>
            <p className="mt-6 text-xl leading-8 text-foreground/85">{product.promise}</p>
            <ul className="mt-8 space-y-4">
              {product.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-3 text-sm leading-7 text-muted-foreground sm:text-base">
                  <span className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-sl-gold/30 bg-sl-gold/10">
                    <Check className="h-3 w-3 text-sl-gold" aria-hidden="true" />
                  </span>
                  {bullet}
                </li>
              ))}
            </ul>
            {product.id === "ai-collections" ? (
              <div className="mt-8 flex flex-wrap gap-2" aria-label="AI collections channels">
                {[
                  { label: "Voice", icon: Phone },
                  { label: "Email", icon: Mail },
                  { label: "WhatsApp", icon: MessageCircle },
                  { label: "Timezone aware", icon: Clock3 },
                ].map(({ label, icon: ChannelIcon }) => (
                  <span key={label} className="inline-flex items-center gap-2 rounded-full border border-border/15 bg-card px-3 py-2 text-xs font-semibold text-foreground/80">
                    <ChannelIcon className="h-3.5 w-3.5 text-sl-gold" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </div>
            ) : null}
          </Reveal>
          <Reveal className="lg:col-span-7" delay={100}>
            <ScreenshotGallery images={product.images} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default function LandDeveloperTools() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useLandDeveloperToolsSeo();

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileMenuOpen(false);
  };

  return (
    <div className="ldt-page min-h-screen overflow-clip bg-background font-body text-foreground">
      <a href="#main-content" className="fixed left-4 top-3 z-[70] -translate-y-20 rounded-full bg-sl-gold px-4 py-2 text-sm font-bold text-primary-foreground transition focus:translate-y-0">
        Skip to content
      </a>

      <header className="ldt-nav fixed inset-x-0 top-0 z-50 border-b border-border/10">
        <nav className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10" aria-label="Land Developer Tools navigation">
          <a href="#top" className="flex items-center gap-3" aria-label="StandLedger Land Developer Tools home">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sl-gold font-display text-xl font-bold text-primary-foreground shadow-lg shadow-sl-gold/20">S</span>
            <span className="leading-none">
              <span className="block font-display text-xl font-semibold tracking-tight text-foreground">StandLedger</span>
              <span className="mt-1 hidden text-[0.6rem] font-bold uppercase tracking-[0.2em] text-sl-gold sm:block">Land Developer Tools</span>
            </span>
          </a>

          <div className="hidden items-center gap-7 lg:flex">
            {navigation.map((item) => (
              <button key={item.id} type="button" onClick={() => jumpTo(item.id)} className="text-sm font-medium text-muted-foreground transition hover:text-sl-gold focus-visible:outline-none focus-visible:text-sl-gold">
                {item.label}
              </button>
            ))}
            <DemoLink className="min-h-10 px-5 py-2" />
          </div>

          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border/15 text-foreground lg:hidden"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="land-tools-mobile-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {mobileMenuOpen ? (
          <div id="land-tools-mobile-navigation" className="border-t border-border/10 bg-background px-5 py-5 lg:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-1">
              {navigation.map((item) => (
                <button key={item.id} type="button" onClick={() => jumpTo(item.id)} className="min-h-12 rounded-lg px-3 text-left font-medium text-foreground/80 hover:bg-card hover:text-sl-gold">
                  {item.label}
                </button>
              ))}
              <DemoLink className="mt-3 w-full" />
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content">
        <section id="top" className="relative flex min-h-[100svh] items-end overflow-hidden pb-12 pt-32 sm:pb-16 lg:items-center lg:pb-20 lg:pt-28">
          <img src={estateLakeHero} alt="LakeCity residential estate beside a lake at sunrise" className="absolute inset-0 h-full w-full object-cover object-center" />
          <div className="ldt-hero-shade absolute inset-0" aria-hidden="true" />
          <div className="ldt-gold-glow absolute -right-40 top-0 h-[36rem] w-[36rem]" aria-hidden="true" />

          <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <div className="max-w-4xl">
              <p className="ldt-hero-enter mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-sl-gold">
                <span className="h-px w-9 bg-sl-gold" aria-hidden="true" />
                Land Developer Tools · Zimbabwe
              </p>
              <p className="ldt-hero-enter ldt-delay-1 font-display text-5xl font-semibold tracking-[-0.035em] text-foreground sm:text-7xl lg:text-8xl">StandLedger</p>
              <h1 className="ldt-hero-enter ldt-delay-2 mt-5 max-w-4xl font-display text-4xl font-semibold leading-[1.04] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
                Sell stands to the diaspora. <span className="text-sl-gold">Collect like a bank.</span>
              </h1>
              <p className="ldt-hero-enter ldt-delay-3 mt-6 max-w-3xl text-base leading-7 text-foreground/75 sm:text-xl sm:leading-8">
                StandLedger gives Zimbabwe land developers the estate website, buyer wizard, customer portal, payment rails, and AI collections stack that keep overseas buyers engaged from day one — and paying on time.
              </p>
              <div className="ldt-hero-enter ldt-delay-4 mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <DemoLink className="w-full px-7 py-4 text-base sm:w-auto" />
                <a href="#tools" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-foreground/25 bg-background/20 px-7 py-3 text-sm font-bold text-foreground backdrop-blur-md transition hover:border-sl-gold/60 hover:bg-background/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sl-gold sm:w-auto">
                  See the tools
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
              <p className="ldt-hero-enter ldt-delay-4 mt-7 flex items-center gap-2 text-xs font-medium tracking-wide text-foreground/60 sm:text-sm">
                <ShieldCheck className="h-4 w-4 text-sl-gold" aria-hidden="true" />
                Built for installment stand sales · Live with LakeCity
              </p>
            </div>
          </div>
        </section>

        <section id="shift" aria-labelledby="shift-title" className="relative scroll-mt-20 py-24 sm:py-32">
          <div className="ldt-green-glow absolute -left-56 top-20 h-[32rem] w-[32rem]" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <Reveal>
              <SectionHeading
                eyebrow="The shift"
                title={<span id="shift-title">From WhatsApp chaos to a <span className="text-sl-gold">connected buyer journey.</span></span>}
                copy="Your buyer may never visit the site office. StandLedger makes the distance irrelevant — for the customer, your sales team and your books."
              />
            </Reveal>

            <div className="mt-14 grid gap-5 lg:grid-cols-2 lg:gap-8">
              <Reveal className="rounded-3xl border border-border/10 bg-card/45 p-7 sm:p-10">
                <div className="mb-7 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"><X className="h-5 w-5" aria-hidden="true" /></span>
                  <h3 className="font-display text-3xl text-foreground/60">Without StandLedger</h3>
                </div>
                <ul className="space-y-5 text-base leading-7 text-muted-foreground">
                  <li>Buyers chase balances and documents through disconnected WhatsApp threads.</li>
                  <li>Overseas customers cannot visit the office, so uncertainty delays each decision.</li>
                  <li>Instalments arrive late while your team manually pieces together the account.</li>
                  <li>Accounting sits apart from the customer experience, creating avoidable disputes.</li>
                </ul>
              </Reveal>

              <Reveal delay={100} className="ldt-after-card rounded-3xl border border-sl-gold/25 bg-card p-7 sm:p-10">
                <div className="mb-7 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sl-gold/15 text-sl-gold"><Sparkles className="h-5 w-5" aria-hidden="true" /></span>
                  <h3 className="font-display text-3xl text-foreground">With StandLedger</h3>
                </div>
                <ul className="space-y-4 text-base leading-7 text-foreground/80">
                  {[
                    "Buyers see live inventory and sign a digital offer from abroad.",
                    "They pay through guided payment paths and receive a clear confirmation.",
                    "A secure portal keeps statements, agreements and balances available.",
                    "Gentle AI follow-up starts when a customer slips.",
                    "Your books stay reconciled with the experience the buyer sees.",
                  ].map((item) => (
                    <li key={item} className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-sl-gold" aria-hidden="true" />{item}</li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </section>

        <section id="engagement" aria-labelledby="engagement-title" className="scroll-mt-20 border-y border-border/10 bg-card/35 py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <Reveal>
              <SectionHeading
                eyebrow="Why early engagement pays"
                title={<span id="engagement-title">The first months shape the <span className="text-sl-gold">whole payment journey.</span></span>}
                copy="Buyers who engage in the first months pay more — and stay current. StandLedger is designed to drive that engagement from the first tap."
              />
            </Reveal>

            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {[
                {
                  value: "6.75%",
                  title: "Stronger early repayment",
                  copy: "Across PAYGo instalment programmes, better onboarding lifted 90-day repayment by about 6.75% on average, with 10 of 12 operators improving.",
                },
                {
                  value: "~12%",
                  title: "The value of early outreach",
                  copy: "Digital collections research shows targeted early outreach can lift repayment by roughly 12% in the first 60 days.",
                },
                {
                  value: "90 days",
                  title: "A signal for the long term",
                  copy: "Repayment in the first 90 days is a strong predictor of long-term repayment. Higher engagement correlates with buyers who pay more and cure faster.",
                },
              ].map((stat, index) => (
                <Reveal key={stat.title} delay={index * 90} className="h-full">
                  <article className="h-full rounded-3xl border border-border/15 bg-background/55 p-7 sm:p-8">
                    <p className="font-display text-5xl font-semibold text-sl-gold sm:text-6xl">{stat.value}</p>
                    <h3 className="mt-6 text-lg font-bold text-foreground">{stat.title}</h3>
                    <p className="mt-4 text-sm leading-7 text-muted-foreground">{stat.copy}</p>
                  </article>
                </Reveal>
              ))}
            </div>

            <Reveal className="mt-8 rounded-2xl border border-sl-gold/20 bg-sl-gold/[0.06] p-6 sm:p-8">
              <p className="text-base leading-8 text-foreground/85">
                In Sub-Saharan digital credit trials, simple reminders and clear payment plans sharply raise the chance a borrower starts paying again. StandLedger turns that lesson into a structured journey: clear onboarding, visible obligations, easy payment routes and timely follow-up.
              </p>
              <p className="mt-4 text-xs leading-6 text-muted-foreground">
                Industry research informing StandLedger’s approach. These are sector findings, not LakeCity confidential statistics or guaranteed results.
              </p>
            </Reveal>
          </div>
        </section>

        <div id="tools" className="scroll-mt-20 pt-24 sm:pt-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <Reveal>
              <SectionHeading
                eyebrow="The Land Developer Tools stack"
                title={<>Six tools. One continuous <span className="text-sl-gold">buyer relationship.</span></>}
                copy="Each tool solves a distinct part of the sale. Together, they connect your estate marketing, buyer experience, collections operation and financial records."
              />
            </Reveal>
          </div>
        </div>

        <div>
          {products.map((product, index) => <ProductSection key={product.id} product={product} index={index} />)}
        </div>

        <section id="collections" aria-labelledby="collections-title" className="relative scroll-mt-20 overflow-hidden border-y border-border/10 bg-card/35 py-24 sm:py-32">
          <div className="ldt-gold-glow absolute -right-64 top-0 h-[38rem] w-[38rem]" aria-hidden="true" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <Reveal>
              <SectionHeading
                eyebrow="Transparency + collections"
                title={<span id="collections-title">Make every collections conversation <span className="text-sl-gold">factual, not argumentative.</span></span>}
                copy="Transparent buyer experiences build trust. Trust drives engagement. Engagement in the opening months drives payment."
              />
            </Reveal>

            <div className="mt-14 grid gap-4 md:grid-cols-4">
              {[
                { icon: FileText, title: "Transparency", copy: "The buyer can see the same balance, schedule and statement your team uses." },
                { icon: ShieldCheck, title: "Trust", copy: "Clear records replace suspicion with a shared understanding of the account." },
                { icon: MessageCircle, title: "Engagement", copy: "Buyers stay connected to the journey instead of disappearing after the sale." },
                { icon: Headphones, title: "Better collections", copy: "Your team starts with facts and spends its energy helping the buyer move forward." },
              ].map((item, index) => (
                <Reveal key={item.title} delay={index * 80} className="h-full">
                  <article className="relative h-full rounded-2xl border border-border/15 bg-background/60 p-6">
                    <item.icon className="h-6 w-6 text-sl-gold" aria-hidden="true" />
                    <h3 className="mt-5 font-display text-2xl text-foreground">{item.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.copy}</p>
                  </article>
                </Reveal>
              ))}
            </div>

            <Reveal className="mt-10 flex items-start gap-4 rounded-2xl border border-sl-gold/20 bg-sl-gold/[0.06] p-6 sm:items-center sm:p-8">
              <FileCheck2 className="mt-1 h-7 w-7 shrink-0 text-sl-gold sm:mt-0" aria-hidden="true" />
              <p className="text-base leading-8 text-foreground/85">Your accounting team sees the same numbers the customer sees — so a collections call becomes a practical next step, not a debate over whose spreadsheet is right.</p>
            </Reveal>
          </div>
        </section>

        <section aria-labelledby="final-cta-title" className="relative overflow-hidden py-24 sm:py-32 lg:py-40">
          <div className="ldt-green-glow absolute left-1/2 top-1/2 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2" aria-hidden="true" />
          <Reveal className="relative mx-auto max-w-5xl px-5 text-center sm:px-8">
            <Building2 className="mx-auto h-9 w-9 text-sl-gold" aria-hidden="true" />
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.24em] text-sl-gold">Your next estate, connected from day one</p>
            <h2 id="final-cta-title" className="mt-6 font-display text-5xl font-semibold leading-[1.06] tracking-tight text-foreground sm:text-6xl lg:text-7xl">Ready to equip your <span className="text-sl-gold">next estate?</span></h2>
            <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">See how StandLedger can carry your buyers from first enquiry to final instalment — with one transparent experience for them and one reconciled view for you.</p>
            <div className="mt-9 flex justify-center">
              <DemoLink className="w-full px-8 py-4 text-base sm:w-auto">Request a demo on WhatsApp</DemoLink>
            </div>
            <Link to="/landing" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground underline decoration-border/40 underline-offset-4 transition hover:text-sl-gold">
              Explore the StandLedger overview <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-border/10 py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p><span className="font-display text-lg text-foreground">StandLedger</span> · Land Developer Tools</p>
          <p>Built for Zimbabwe’s diaspora-facing land developers and construction companies.</p>
        </div>
      </footer>
    </div>
  );
}
