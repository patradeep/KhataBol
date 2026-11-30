import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  IndianRupee,
  Languages,
  MessageCircle,
  Mic,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';

const FAQS = [
  {
    q: 'Who is KhataBol built for?',
    a: 'Small Indian retail shopkeepers (kirana stores, hardware shops, and local wholesalers) who run their entire shop from a single smartphone at busy counters and prefer speaking over typing.',
  },
  {
    q: 'How does it handle Bengali, Hindi, Banglish, and noisy counters?',
    a: 'KhataBol converts browser audio to 16kHz mono WAV and sends it to Wispr Flow with a live dictionary_context of your shop products, Bengali/Hindi aliases (চাল, সরষের তেল, chawal), and customer names, plus Indic numeral normalization.',
  },
  {
    q: 'What happens if the voice model mishears a name or quantity?',
    a: 'Nothing touches MongoDB until the shopkeeper verifies it. A mandatory Verify Before Saving sheet lets you edit the transcribed text, switch or type a customer name manually, re-parse, or cancel before saving.',
  },
  {
    q: 'Can the shopkeeper change daily prices or give a discount?',
    a: 'Yes. You can update default product rates anytime in the Stock tab, and also adjust each item’s rate per unit and enter a custom Shop Discount (₹) right before generating the final invoice.',
  },
  {
    q: 'How do buyer statements, due dates, and WhatsApp sharing work?',
    a: 'Tap any customer in the Customers tab to view their complete transaction history with due dates, print a full Khata statement, save a PDF, or send it on WhatsApp—shown strictly only when the customer has a saved phone number.',
  },
];

export function LandingPage({ onGetStarted }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#18181B]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#18181B]/15 bg-[#FAF8F2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#18181B] bg-[#FFE8CC] text-[#18181B] shadow-[2px_2px_0px_#18181B]">
              <Mic className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight text-[#18181B]">
                KhataBol
              </span>
              <span className="hidden rounded-full border border-[#18181B]/25 bg-[#FFFDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A8A] sm:inline-block">
                INDIA RUNS ON VOICE
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-zinc-700 md:flex">
            <a href="#how-it-works" className="hover:text-[#0F766E]">
              Voice Flow
            </a>
            <a href="#features" className="hover:text-[#0F766E]">
              Features
            </a>
            <a href="#faq" className="hover:text-[#0F766E]">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={onGetStarted}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#18181B] bg-[#0F766E] px-4 py-2 text-sm font-bold text-white shadow-[2px_2px_0px_#18181B] transition hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>Get Started</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-[#18181B]/15 bg-[#FAF8F2]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 md:grid-cols-12 md:py-16">
          <div className="md:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#18181B] bg-[#FFFDF8] px-3 py-1 text-xs font-bold text-[#18181B] shadow-[2px_2px_0px_#18181B]">
              <span className="rounded-full bg-[#FFE8CC] px-2 py-0.5 text-[10px] font-extrabold text-[#1E3A8A]">
                04
              </span>
              <span>Small Business • Powered by Wispr Flow</span>
            </div>

            <h1 className="mt-5 text-4xl font-black tracking-tight text-[#18181B] sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
              Voice Bookkeeping for India&apos;s{' '}
              <span className="inline-block rounded-xl bg-[#FFE8CC] px-2.5 py-0.5 text-[#0F766E] ring-1 ring-[#18181B]/20">
                Kirana Stores
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-700 sm:text-lg">
              No typing or complex English forms at busy counters. Tap the mic,
              speak orders or <em>udhaar</em> in{' '}
              <strong className="text-[#18181B]">
                English, বাংলা, हिन्दी, Banglish, or Hinglish
              </strong>
              , verify prices &amp; discounts, and print or WhatsApp bills in
              seconds.
            </p>

            {/* Language Pills */}
            <div className="mt-5 flex flex-wrap gap-2">
              {['Auto Detect', 'বাংলা (Bengali)', 'हिन्दी (Hindi)', 'Indian English'].map(
                (lang) => (
                  <span
                    key={lang}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#18181B]/30 bg-[#FFFDF8] px-3 py-1 text-xs font-bold text-zinc-800"
                  >
                    <Languages className="h-3.5 w-3.5 text-[#0F766E]" />
                    {lang}
                  </span>
                )
              )}
            </div>

            {/* CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#18181B] bg-[#0F766E] px-6 py-3.5 text-base font-extrabold text-white shadow-[4px_4px_0px_#18181B] transition hover:-translate-y-0.5 hover:bg-[#0d655e] active:translate-y-0"
              >
                <span>Get Started</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#18181B] bg-[#FFFDF8] px-5 py-3.5 text-sm font-bold text-[#18181B] shadow-[3px_3px_0px_#18181B] transition hover:bg-[#FFE8CC]"
              >
                <span>See Voice Flow</span>
              </a>
            </div>

            {/* Highlight Callout Box matching the UNLOCKS card artwork */}
            <div className="mt-7 max-w-lg rounded-2xl border border-[#18181B] bg-[#FFFDF8] p-3.5 shadow-[3px_3px_0px_#18181B]">
              <div className="rounded-xl bg-[#FFE8CC] px-3.5 py-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                  Unlocks
                </div>
                <p className="mt-0.5 text-xs font-semibold text-[#18181B] sm:text-sm">
                  Wispr Flow voice ledger + live MongoDB stock &amp; buyer udhaar
                  statements with due dates
                </p>
              </div>
            </div>
          </div>

          {/* Right: Exact Uploaded Artwork Card */}
          <div className="md:col-span-5">
            <div className="rounded-3xl border-2 border-[#18181B] bg-[#FFFDF8] p-2.5 shadow-[6px_6px_0px_#18181B]">
              <div className="overflow-hidden rounded-2xl border border-[#18181B]/20">
                <img
                  src="/kirana-hero.jpg"
                  alt="Indian kirana shopkeeper speaking into smartphone at his shop counter"
                  className="w-full object-cover"
                />
              </div>

              <div className="mt-2.5 rounded-2xl border border-[#18181B]/20 bg-[#FFE8CC]/70 p-3">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#0F766E]" />
                    Live Voice Command
                  </span>
                  <span>Verify → Save</span>
                </div>
                <p className="mt-1 text-xs font-bold text-[#18181B]">
                  &ldquo;রাম শর্মা ২ কেজি বাসমতী চাল বাকি নিয়েছে&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Voice Flow */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <span className="inline-block rounded-full border border-[#18181B]/30 bg-[#FFE8CC] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
            Voice Flow Step by Step
          </span>
          <h2 className="mt-3 text-2xl font-black text-[#18181B] sm:text-3xl">
            From Spoken Words to Verified Bill in 3 Steps
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: Mic,
              tag: 'Speak',
              title: 'Tap & Speak Naturally',
              desc: 'Tap the 72px thumb mic, choose Auto / বাংলা / हिन्दी / English, and speak multi-item sales, udhaar with due dates, or stock queries.',
            },
            {
              step: '02',
              icon: ShieldCheck,
              tag: 'Verify',
              title: 'Verify, Rate & Discount',
              desc: 'Review Wispr Flow’s transcript before touching MongoDB. Edit misheard text, change customer name, adjust daily rates, or give a discount.',
            },
            {
              step: '03',
              icon: Printer,
              tag: 'Share',
              title: 'Save, Print PDF & WhatsApp',
              desc: 'Updates MongoDB atomically, speaks confirmation aloud, prints buyer statements with due dates, and shares on WhatsApp.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-[#18181B] bg-[#FFFDF8] p-6 shadow-[4px_4px_0px_#18181B]"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#18181B] bg-[#FFE8CC] text-xs font-black text-[#18181B]">
                  {item.step}
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#18181B]/20 bg-[#FAF8F2] text-[#0F766E]">
                  <item.icon className="h-5 w-5" />
                </div>
              </div>
              <h3 className="mt-4 text-lg font-black text-[#18181B]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {item.desc}
              </p>
              <div className="mt-4 rounded-xl bg-[#FFE8CC]/75 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                Step {item.step} • {item.tag}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-y border-[#18181B]/15 bg-[#FFFDF8] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center">
            <span className="inline-block rounded-full border border-[#18181B]/30 bg-[#FFE8CC] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
              Built for Indian Counters
            </span>
            <h2 className="mt-3 text-2xl font-black text-[#18181B] sm:text-3xl">
              Everything a Shopkeeper Needs
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: 'Wispr Flow + Shop Dictionary',
                desc: 'Feeds live MongoDB product aliases and customer names into Wispr Flow context for accurate Indian accent recognition.',
              },
              {
                icon: Store,
                title: 'Variable Daily Rates',
                desc: 'Update product prices anytime in Stock or override per-item rates right inside the bill review sheet.',
              },
              {
                icon: IndianRupee,
                title: 'Smart Udhaar & Advance',
                desc: 'Automatically deducts positive advance balances first before adding unpaid amounts to udhaar.',
              },
              {
                icon: FileText,
                title: 'Buyer Statements & Due Dates',
                desc: 'Tap any customer card to view every transaction with due dates, print statements, or save PDFs.',
              },
              {
                icon: MessageCircle,
                title: 'Conditional WhatsApp',
                desc: 'WhatsApp share buttons appear only when a customer has a saved mobile number—never broken links.',
              },
              {
                icon: RotateCcw,
                title: 'One-Tap Undo Last',
                desc: 'Reverses the latest transaction cleanly, restoring product stock and customer balances.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#18181B]/80 bg-[#FAF8F2] p-5 shadow-[3px_3px_0px_#18181B]"
              >
                <div className="inline-flex rounded-xl border border-[#18181B]/20 bg-[#FFE8CC] p-2 text-[#0F766E]">
                  <feat.icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-base font-black text-[#18181B]">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hackathon FAQ Accordion */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="text-center">
          <span className="inline-block rounded-full border border-[#18181B]/30 bg-[#FFE8CC] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
            FAQ
          </span>
          <h2 className="mt-3 text-2xl font-black text-[#18181B] sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-7 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-[#18181B] bg-[#FFFDF8] shadow-[3px_3px_0px_#18181B]"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-extrabold text-[#18181B] hover:bg-[#FFE8CC]/40"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-600 transition-transform ${
                      isOpen ? 'rotate-180 text-[#0F766E]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#18181B]/15 bg-[#FAF8F2] px-5 py-3.5 text-sm leading-relaxed text-zinc-700">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <footer className="border-t border-[#18181B] bg-[#0F766E] px-4 py-12 text-center text-white">
        <div className="mx-auto max-w-xl">
          <span className="inline-block rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FFE8CC]">
            India Runs on Voice
          </span>
          <h2 className="mt-3 text-2xl font-black sm:text-3xl">
            Ready to run your Khata by voice?
          </h2>
          <p className="mt-2 text-sm text-teal-100">
            Open the live KhataBol workspace powered by Wispr Flow and MongoDB.
          </p>
          <button
            type="button"
            onClick={onGetStarted}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-[#18181B] bg-[#FFE8CC] px-6 py-3.5 text-sm font-black text-[#18181B] shadow-[4px_4px_0px_#18181B] transition hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>Get Started</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
