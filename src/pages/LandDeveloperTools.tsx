import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe2,
  Headphones,
  Landmark,
  Map,
  Menu,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import heroEstate from "@/assets/land-developer-tools/hero-estate.jpg";
import standsWizard from "@/assets/land-developer-tools/stands-wizard.png";
import offerWizard from "@/assets/land-developer-tools/offer-wizard.png";
import payWizard from "@/assets/land-developer-tools/pay-wizard.png";
import portalLogin from "@/assets/land-developer-tools/portal-login.png";
import portalHome from "@/assets/land-developer-tools/portal-home.png";
import statements from "@/assets/land-developer-tools/statements.png";
import collections from "@/assets/land-developer-tools/collections.png";
import reporting from "@/assets/land-developer-tools/reporting.png";

const whatsappLink = `https://wa.me/263783002138?text=${encodeURIComponent(
  "Hi, I want StandLedger Land Developer Tools for my estate.",
)}`;

const products = [
  {
    id: "website",
    eyebrow: "Product 01",
    name: "Estate Marketing Website",
    promise: "Your estate story, built for overseas buyers who decide on their phone.",
    bullets: [
      "Brand-led multi-page site that feels like your development, not a template shop.",
      "Mobile-first layout for diaspora buyers browsing from London, Joburg, or Toronto.",
      "Enquiry paths and share-ready pages so brokers and family members can forward the right link.",
      "SEO foundations so your estate is findable when buyers search from abroad.",
    ],
    image: heroEstate,
    alt: "Lake-side residential estate at golden hour — marketing hero for stand sales",
  },
  {
    id: "wizard",
    eyebrow: "Product 02",
    name: "Stand Sales Wizard & Live Inventory",
    promise: "Let diaspora buyers choose a stand, see live availability, and start an offer without flying home.",
    bullets: [
      "Interactive inventory — map or card grid — with available, reserved, and sold states.",
      "Live sheet sync so sold stands update in near real time for every shopper.",
      "Tiered pricing with VAT clarity before they commit.",
      "Multi-step wizard: stand → digital offer → pay → welcome → portal, with KYC/offer intake.",
    ],
    image: standsWizard,
    alt: "LakeCity stand sales wizard showing live inventory and select-stand cards",
    secondaryImage: offerWizard,
    secondaryAlt: "Digital offer step in the LakeCity stand purchase wizard",
  },
  {
    id: "portal",
    eyebrow: "Product 03",
    name: "Customer Portal",
    promise: "Every buyer gets a transparent account — balances, schedules, statements, agreements — from anywhere in the world.",
    bullets: [
      "Secure login with WhatsApp/SMS 2FA so diaspora accounts stay protected.",
      "Home dashboard with progress, instalment due, and stand details in one glance.",
      "Monthly statements, agreement documents, payment history, and estate updates.",
      "Fewer “what do I owe?” calls — customers see the same numbers your office does.",
    ],
    image: portalHome,
    alt: "Customer portal home dashboard with balance and instalment summary",
    secondaryImage: portalLogin,
    secondaryAlt: "StandLedger portal login screen",
    tertiaryImage: statements,
    tertiaryAlt: "Monthly statements list in the customer portal",
  },
  {
    id: "payments",
    eyebrow: "Product 04",
    name: "Payment Gateway Implementation",
    promise: "Accept diaspora payments with clear instructions and automatic sold-stand write-back.",
    bullets: [
      "Card and local rails wired for stand deposits and instalments.",
      "Bank transfer and bill-pay paths — including Zikimall-style instructions when buyers prefer them.",
      "Server-side confirmation, return screens, and failed/pending handling.",
      "Receipt and sold-stand write-back so inventory and collections stay honest.",
    ],
    image: payWizard,
    alt: "Payment step with card and alternate bill-pay instructions",
  },
  {
    id: "accounting",
    eyebrow: "Product 05",
    name: "Accounting & ERP Bridge",
    promise: "Collections and customer truth that match your books.",
    bullets: [
      "Integrate with the developer’s accounting systems — Odoo and similar ERP ledgers.",
      "Posted payments as the source of truth for portal balances and statements.",
      "Collection schedules and ageing that finance teams can trust.",
      "Management reporting for directors who need cash-flow visibility, not WhatsApp screenshots.",
    ],
    image: reporting,
    alt: "Internal reporting dashboard for stand sales collections",
    secondaryImage: collections,
    secondaryAlt: "Collection schedule view used by finance and collections",
  },
  {
    id: "collections-ai",
    eyebrow: "Product 06",
    name: "AI Collections Suite",
    promise: "When buyers slip, StandLedger follows up with the right channel — without burning your team.",
    bullets: [
      "Voice agents that call customers in arrears, verify identity, quote stand amounts, and leave voicemail when needed.",
      "Automated email sequences with payment options and clear next steps.",
      "WhatsApp bots and approved templates on automated AI apps — respectful, timezone-aware.",
      "Collections command centre so your team sees who was contacted, what was said, and what cured.",
    ],
    image: collections,
    alt: "Collections tooling used for arrears outreach and schedules",
  },
] as const;

const LandDeveloperTools = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    document.title = "StandLedger Land Developer Tools | Zimbabwe stand sales for diaspora buyers";
    const meta = document.querySelector('meta[name="description"]');
    const content =
      "StandLedger tools for Zimbabwe land developers selling stands to diaspora buyers: estate websites, stand sales wizards, customer portals, payment gateways, accounting bridges, and AI collections.";
    if (meta) meta.setAttribute("content", content);
    else {
      const tag = document.createElement("meta");
      tag.name = "description";
      tag.content = content;
      document.head.appendChild(tag);
    }
    requestAnimationFrame(() => setVisible(true));
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMobileMenuOpen(false);
  };

  return (
    <div className={`min-h-screen bg-[#0a0f0d] text-white transition-opacity duration-700 ${visible ? "opacity-100" : "opacity-0"}`}>
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#0a0f0d]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button onClick={() => scrollToSection("hero")} className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-sl-gold to-sl-gold-dark shadow-lg shadow-sl-gold/20">
              <span className="text-xl font-bold text-[#0a0f0d]">S</span>
            </div>
            <span className="text-xl font-bold tracking-tight">StandLedger</span>
          </button>
          <div className="hidden items-center gap-7 md:flex">
            <button onClick={() => scrollToSection("shift")} className="text-sm font-medium text-white/60 hover:text-sl-gold">The shift</button>
            <button onClick={() => scrollToSection("engagement")} className="text-sm font-medium text-white/60 hover:text-sl-gold">Engagement</button>
            <button onClick={() => scrollToSection("tools")} className="text-sm font-medium text-white/60 hover:text-sl-gold">Tools</button>
            <button onClick={() => scrollToSection("transparency")} className="text-sm font-medium text-white/60 hover:text-sl-gold">Trust</button>
            <Button className="bg-sl-gold px-5 font-bold text-[#0a0f0d] hover:bg-sl-gold-dark" onClick={() => window.open(whatsappLink, "_blank")}>
              Request a demo
            </Button>
          </div>
          <button className="p-2 md:hidden" onClick={() => setMobileMenuOpen((v) => !v)} aria-label="Menu">
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {mobileMenuOpen && (
          <div className="space-y-2 border-t border-white/5 px-4 py-4 md:hidden">
            {["shift", "engagement", "tools", "transparency"].map((id) => (
              <button key={id} onClick={() => scrollToSection(id)} className="block w-full py-2 text-left text-white/70 capitalize">
                {id}
              </button>
            ))}
            <Button className="mt-2 w-full bg-sl-gold font-bold text-[#0a0f0d]" onClick={() => window.open(whatsappLink, "_blank")}>
              Request a demo
            </Button>
          </div>
        )}
      </nav>

      {/* Hero — one composition */}
      <section id="hero" className="relative flex min-h-[100svh] items-end overflow-hidden pt-16">
        <img src={heroEstate} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f0d] via-[#0a0f0d]/75 to-[#0a0f0d]/35" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(38_70%_55%_/_0.18),transparent_50%)]" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-24 sm:px-6 lg:px-8 lg:pb-24">
          <p className="mb-5 font-serif text-4xl font-bold tracking-tight text-sl-gold sm:text-5xl md:text-6xl">
            StandLedger
          </p>
          <h1 className="max-w-4xl font-serif text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Sell stands to the diaspora.{" "}
            <span className="bg-gradient-to-r from-sl-gold to-sl-gold-dark bg-clip-text text-transparent">
              Collect like a bank.
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 sm:text-xl">
            StandLedger gives Zimbabwe land developers the estate website, buyer wizard, customer portal,
            payment rails, and AI collections stack that keep overseas buyers engaged from day one — and paying on time.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Button
              size="lg"
              className="h-14 rounded-xl bg-gradient-to-r from-sl-gold to-sl-gold-dark px-8 text-lg font-bold text-[#0a0f0d] shadow-2xl shadow-sl-gold/30"
              onClick={() => window.open(whatsappLink, "_blank")}
            >
              Request a demo
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-14 rounded-xl border-white/20 bg-white/5 px-8 text-lg font-semibold text-white hover:bg-white/10"
              onClick={() => scrollToSection("tools")}
            >
              See the tools
            </Button>
          </div>
          <p className="mt-8 text-sm tracking-wide text-white/40">
            Built for installment stand sales · Live with LakeCity
          </p>
        </div>
      </section>

      {/* The shift */}
      <section id="shift" className="border-t border-white/5 bg-[#080c0a] px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <span className="text-sm font-bold uppercase tracking-[0.2em] text-sl-gold">The shift</span>
            <h2 className="mt-4 font-serif text-3xl font-bold leading-tight sm:text-4xl">
              From WhatsApp chaos to a buyer journey your diaspora trusts.
            </h2>
          </div>
          <div className="space-y-6 text-lg leading-relaxed text-white/55">
            <p>
              Without StandLedger, overseas buyers chase balances on WhatsApp, screenshots replace statements,
              and late instalments surface only when cash is already tight.
            </p>
            <p>
              With StandLedger, they see live inventory, sign a digital offer, pay from abroad, open a portal for
              statements, and get gentle AI follow-up when they slip — while your books stay reconciled.
            </p>
          </div>
        </div>
        <div className="mx-auto mt-16 grid max-w-6xl gap-4 sm:grid-cols-3">
          {[
            { icon: Globe2, title: "Diaspora-ready", desc: "Buyers abroad get the same clarity as someone walking into your site office." },
            { icon: ShieldCheck, title: "Transparent accounts", desc: "Balances, schedules, and documents — shared truth for customer and finance." },
            { icon: Headphones, title: "Always-on collections", desc: "Voice, WhatsApp, and email that work across time zones without burning staff." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6">
              <item.icon className="mb-4 h-7 w-7 text-sl-gold" />
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/45">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Engagement research */}
      <section id="engagement" className="relative overflow-hidden px-4 py-24 sm:px-6 lg:px-8">
        <div className="absolute right-0 top-0 h-[420px] w-[420px] rounded-full bg-sl-gold/5 blur-[120px]" />
        <div className="relative mx-auto max-w-6xl">
          <span className="text-sm font-bold uppercase tracking-[0.2em] text-sl-gold">Why early engagement pays</span>
          <h2 className="mt-4 max-w-3xl font-serif text-3xl font-bold leading-tight sm:text-5xl">
            Buyers who engage in the first months pay more — and stay current.
          </h2>
          <p className="mt-6 max-w-3xl text-lg text-white/55">
            StandLedger is designed to drive that engagement from the first tap. Industry research on instalment
            programmes consistently shows the same pattern: strong onboarding and early contact shape long-term repayment.
          </p>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              {
                stat: "90-day signal",
                body: "Across PAYGo instalment programmes, repayment in the first 90 days is a strong predictor of long-term repayment. Better onboarding lifted 90-day repayment by about 6.75% on average — with 10 of 12 operators improving.",
              },
              {
                stat: "+12% early cure",
                body: "Digital collections research shows targeted early outreach can lift repayment around 12% in the first 60 days. Higher engagement correlates with buyers who pay more and cure faster.",
              },
              {
                stat: "Reminders work",
                body: "In Sub-Saharan digital credit trials, simple reminders and clear payment plans sharply raise the chance a borrower starts paying again — without needing a heavy collections fight.",
              },
            ].map((card) => (
              <div key={card.stat} className="rounded-2xl border border-sl-gold/20 bg-gradient-to-b from-sl-gold/10 to-transparent p-7">
                <p className="font-serif text-2xl font-bold text-sl-gold">{card.stat}</p>
                <p className="mt-4 text-sm leading-relaxed text-white/60">{card.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-xs text-white/30">
            Figures drawn from published PAYGo operator studies, digital collections industry research, and Sub-Saharan
            digital credit trials — used to shape StandLedger’s engagement-first design.
          </p>
        </div>
      </section>

      {/* Products */}
      <section id="tools" className="border-t border-white/5 bg-[#080c0a] px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto mb-16 max-w-6xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.2em] text-sl-gold">Land developer tools</span>
          <h2 className="mt-4 font-serif text-3xl font-bold sm:text-5xl">Each capability is its own product.</h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/45">
            Assemble the stack your estate needs. Screenshots below are live examples from a StandLedger estate deployment (LakeCity).
          </p>
        </div>

        <div className="mx-auto flex max-w-6xl flex-col gap-24">
          {products.map((product, index) => {
            const reverse = index % 2 === 1;
            return (
              <article
                key={product.id}
                id={product.id}
                className={`grid items-center gap-10 lg:grid-cols-2 lg:gap-14 ${reverse ? "" : ""}`}
              >
                <div className={reverse ? "lg:order-2" : ""}>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-sl-gold">{product.eyebrow}</p>
                  <h3 className="mt-3 font-serif text-3xl font-bold sm:text-4xl">{product.name}</h3>
                  <p className="mt-4 text-lg text-white/60">{product.promise}</p>
                  <ul className="mt-8 space-y-3">
                    {product.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-3 text-sm leading-relaxed text-white/70">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sl-gold" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={`space-y-4 ${reverse ? "lg:order-1" : ""}`}>
                  <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-2xl shadow-black/40">
                    <img src={product.image} alt={product.alt} className="h-auto w-full object-cover" loading="lazy" />
                    <figcaption className="border-t border-white/5 px-4 py-2 text-xs text-white/35">
                      Live example from a StandLedger estate deployment (LakeCity)
                    </figcaption>
                  </figure>
                  {"secondaryImage" in product && product.secondaryImage && (
                    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                      <img src={product.secondaryImage} alt={product.secondaryAlt} className="h-auto w-full object-cover" loading="lazy" />
                    </figure>
                  )}
                  {"tertiaryImage" in product && product.tertiaryImage && (
                    <figure className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                      <img src={product.tertiaryImage} alt={product.tertiaryAlt} className="h-auto w-full object-cover" loading="lazy" />
                    </figure>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Transparency */}
      <section id="transparency" className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl text-center">
          <span className="text-sm font-bold uppercase tracking-[0.2em] text-sl-gold">Transparency that collects</span>
          <h2 className="mt-4 font-serif text-3xl font-bold sm:text-5xl">
            Trust → engagement → payment.
          </h2>
          <p className="mx-auto mt-6 max-w-3xl text-lg leading-relaxed text-white/55">
            A transparent buyer experience builds trust. Trust drives engagement in the opening months.
            Engagement drives payment. Your accounting team sees the same numbers the customer sees —
            so collections conversations are factual, not argumentative. StandLedger bridges the portal
            to your ERP so finance, collections, and the diaspora buyer stay aligned.
          </p>
          <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-4">
            {[
              { icon: Map, label: "Live inventory" },
              { icon: Building2, label: "Buyer portal" },
              { icon: Wallet, label: "Payment rails" },
              { icon: Landmark, label: "ERP sync" },
              { icon: PhoneCall, label: "Voice agents" },
              { icon: MessageSquare, label: "WhatsApp bots" },
              { icon: Headphones, label: "Email sequences" },
              { icon: ShieldCheck, label: "Shared truth" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <item.icon className="h-5 w-5 text-sl-gold" />
                <span className="text-sm font-medium text-white/70">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-white/5 bg-[#080c0a] px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-serif text-3xl font-bold sm:text-5xl">Ready to equip your next estate?</h2>
          <p className="mt-5 text-lg text-white/50">
            Talk to us about StandLedger Land Developer Tools for your Zimbabwe stand sales pipeline.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button
              size="lg"
              className="h-14 rounded-xl bg-gradient-to-r from-sl-gold to-sl-gold-dark px-10 text-lg font-bold text-[#0a0f0d]"
              onClick={() => window.open(whatsappLink, "_blank")}
            >
              Request a demo
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button asChild size="lg" variant="outline" className="h-14 rounded-xl border-white/20 bg-transparent px-8 text-white hover:bg-white/5">
              <Link to="/landing">StandLedger overview</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 px-4 py-8 text-center text-sm text-white/30">
        StandLedger · Land Developer Tools ·{" "}
        <Link to="/privacy" className="hover:text-white/50">Privacy</Link>
        {" · "}
        <Link to="/terms" className="hover:text-white/50">Terms</Link>
      </footer>
    </div>
  );
};

export default LandDeveloperTools;
