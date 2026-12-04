import {
  ArrowUpRight,
  Megaphone,
  ShoppingBag,
  Store,
  ChevronDown,
} from "lucide-react";

const CONTACTS = {
  email: "kadunaexplorer@gmail.com",
  instagram: "https://www.instagram.com/kadunaexplorer/",
  whatsapp: "https://wa.me/2348134923314",
};

function GmailLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none">
      <path
        d="M3.5 18.5V6.7c0-1.2 1.4-1.9 2.4-1.2L12 10l6.1-4.5c1-.7 2.4 0 2.4 1.2v11.8"
        stroke="#4285F4"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.8 6.1 12 12l8.2-5.9"
        stroke="#EA4335"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 18.5V7"
        stroke="#34A853"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M20.5 18.5V7"
        stroke="#FBBC04"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function InstagramLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <defs>
        <linearGradient
          id="instagram-brand-gradient"
          x1="3"
          y1="21"
          x2="21"
          y2="3"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFB347" />
          <stop offset=".48" stopColor="#F04A6A" />
          <stop offset="1" stopColor="#8A3FFC" />
        </linearGradient>
      </defs>
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        fill="none"
        stroke="url(#instagram-brand-gradient)"
        strokeWidth="2"
      />
      <circle
        cx="12"
        cy="12"
        r="4"
        fill="none"
        stroke="url(#instagram-brand-gradient)"
        strokeWidth="2"
      />
      <circle cx="17.5" cy="6.8" r="1.2" fill="#F04A6A" />
    </svg>
  );
}

function WhatsAppLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none">
      <path
        d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3.5 20l1.2-4.4a8.2 8.2 0 1 1 15.5-3.9Z"
        fill="#25D366"
      />
      <path
        d="M9 7.8c-.3-.7-.6-.7-.9-.7h-.7c-.3 0-.7.1-1 .5-.3.4-1.1 1.1-1.1 2.7s1.1 3.1 1.3 3.3c.2.2 2.1 3.4 5.2 4.6 2.6 1 3.1.8 3.7.7.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.3.2-1.5-.1-.1-.3-.2-.7-.4l-2.1-1c-.3-.1-.5-.1-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.7l.5-.6c.2-.2.3-.4.3-.6.1-.2 0-.4 0-.6Z"
        fill="#fff"
      />
    </svg>
  );
}

function ContactIllustration() {
  return (
    <svg
      viewBox="0 0 240 140"
      role="img"
      aria-label="An envelope representing getting in touch"
      className="mx-auto h-auto w-full max-w-[112px] min-[480px]:max-w-[145px] sm:max-w-[190px] md:max-w-[220px]"
    >
      <path
        d="M12 105c24-20 42-23 63-13 17 8 28 4 40-9 12-14 27-21 44-18 15 2 25 10 39 5"
        fill="none"
        stroke="#6C9B7F"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="4 6"
      />
      <path
        d="m188 65 14 6-9 11"
        fill="none"
        stroke="#C99B36"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="rotate(-5 105 65)">
        <rect
          x="59"
          y="31"
          width="94"
          height="67"
          rx="12"
          fill="#fff"
          stroke="#176B48"
          strokeWidth="2.4"
        />
        <path
          d="m64 39 42 32 42-32"
          fill="none"
          stroke="#176B48"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="m64 89 29-24m50 24-29-24"
          fill="none"
          stroke="#C99B36"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <path
        d="m30 34 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Zm174 74 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z"
        fill="#E7B64D"
      />
      <circle
        cx="211"
        cy="27"
        r="5"
        fill="#EAF1E7"
        stroke="#176B48"
        strokeWidth="1.5"
      />
      <circle
        cx="22"
        cy="78"
        r="4"
        fill="#EAF1E7"
        stroke="#176B48"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function ContactLink({ href, icon: Icon, label, value, external = false }) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className="group flex min-w-0 items-center gap-2 rounded-lg border border-[#E5EBDD] bg-white/95 px-2 py-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D7BD7D] hover:shadow-[0_8px_22px_rgba(24,53,42,.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176B48] min-[480px]:gap-2.5 min-[480px]:px-2.5 sm:gap-3 sm:rounded-xl sm:px-4 sm:py-3.5 lg:gap-4 lg:px-5 lg:py-5"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF3EA] min-[480px]:h-9 min-[480px]:w-9 sm:h-10 sm:w-10 sm:rounded-xl lg:h-12 lg:w-12">
        <Icon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[7px] font-extrabold uppercase leading-tight tracking-[.08em] text-[#899580] min-[480px]:text-[8px] sm:text-[10px] sm:tracking-[.12em]">
          {label}
        </span>
        <span className="mt-0.5 block break-words text-[10px] font-bold leading-tight text-[#20392D] min-[480px]:text-[11px] sm:text-sm lg:text-base">
          {value}
        </span>
      </span>
      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#9AA58F] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:h-4 sm:w-4" />
    </a>
  );
}

function PlacementCard({
  icon: Icon,
  number,
  title,
  description,
  detail,
  expandedText,
}) {
  return (
    <details className="ad-reveal group min-w-0 rounded-xl border border-[#E5EBDD] bg-white/95 shadow-[0_5px_16px_rgba(24,53,42,.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#D7BD7D] hover:shadow-[0_14px_30px_rgba(24,53,42,.10)] open:border-[#D7BD7D] sm:rounded-2xl lg:rounded-2xl">
      <summary className="cursor-pointer list-none p-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#176B48] min-[480px]:p-3.5 sm:p-6 lg:p-6 xl:p-7 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF3EA] text-[#176B48] min-[480px]:h-9 min-[480px]:w-9 sm:h-11 sm:w-11 sm:rounded-xl">
            <Icon size={17} strokeWidth={1.8} />
          </span>
          <span className="text-[8px] font-extrabold tracking-[.12em] text-[#B7C2B0] sm:text-[10px] sm:tracking-[.16em]">
            {number}
          </span>
        </div>
        <h3 className="mt-2.5 text-[12px] font-extrabold leading-tight tracking-tight text-[#20392D] min-[480px]:text-sm sm:mt-4 sm:text-lg lg:text-xl">
          {title}
        </h3>
        <p className="mt-1.5 text-[10px] leading-[1.45] text-[#68756A] min-[480px]:text-[11px] sm:mt-2 sm:max-w-[520px] sm:text-sm sm:leading-6 lg:text-base">
          {description}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-1.5 sm:mt-4 sm:gap-3">
          <span className="flex min-w-0 items-center gap-1 text-[8px] font-bold leading-tight text-[#28704C] min-[480px]:text-[9px] sm:gap-2 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D9A83F]" />
            {detail}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[8px] font-semibold text-[#788575] sm:gap-1 sm:text-xs">
            Explore{" "}
            <ChevronDown
              size={14}
              className="transition-transform group-open:rotate-180"
            />
          </span>
        </div>
      </summary>
      <div className="border-t border-[#E9EDE4] px-3 py-3 text-[10px] leading-5 text-[#68756A] sm:px-6 sm:py-4 sm:text-sm sm:leading-6">
        {expandedText}
        <a
          href="#get-in-touch"
          className="mt-3 inline-flex items-center gap-1.5 font-bold text-[#176B48] hover:text-[#A87920]"
        >
          Enquire about this placement <ArrowUpRight size={14} />
        </a>
      </div>
    </details>
  );
}

export default function AdvertisePage() {
  return (
    <main className="relative isolate flex min-h-[calc(100svh-140px)] w-full items-start justify-center overflow-hidden px-2 py-4 min-[480px]:px-3 min-[480px]:py-5 sm:items-center sm:px-5 sm:py-8 lg:px-8 lg:py-10">
      {/* The same Kaduna-inspired sky, sunset and rolling hills used on Travel Guides. */}
      <div aria-hidden="true" className="absolute inset-0 -z-20">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#C9E1EF_0%,#F9D9B0_43%,#F2B96D_64%,#426B46_65%,#183F2D_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[39%] bg-gradient-to-b from-[#5C804F] to-[#244B35]" />
        <div className="absolute -bottom-12 -left-16 h-44 w-[58%] rounded-[50%] bg-[#315E3D] sm:h-64" />
        <div className="absolute -bottom-16 -right-20 h-48 w-[66%] rounded-[50%] bg-[#244B35] sm:h-72" />
        <div className="absolute bottom-[18%] left-[8%] h-16 w-28 rotate-[-12deg] rounded-[42%] bg-[#8A765B] shadow-[inset_0_-8px_0_#6E614B] sm:h-24 sm:w-40" />
        <div className="absolute bottom-[20%] right-[9%] h-14 w-24 rotate-[9deg] rounded-[45%] bg-[#806E54] shadow-[inset_0_-7px_0_#64583F] sm:h-20 sm:w-36" />
        <div className="absolute right-[12%] top-[13%] h-12 w-12 rounded-full bg-[#FFD77B] opacity-80 blur-[2px] sm:h-20 sm:w-20" />
        <div className="absolute inset-0 bg-[#102D21]/20" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_8%,rgba(9,35,24,0.24)_100%)]"
      />

      <div className="ad-shell w-full max-w-[820px] lg:max-w-[1140px] xl:max-w-[1240px] overflow-hidden rounded-[18px] border border-white/75 bg-[#FFFEFA]/95 text-[#20392D] shadow-[0_12px_38px_rgba(16,60,42,0.18)] backdrop-blur-md transition-shadow duration-500 hover:shadow-[0_18px_48px_rgba(16,60,42,0.22)] sm:rounded-[24px]">
        <header className="relative overflow-hidden bg-[#183F2D] px-3 py-5 text-center text-white min-[480px]:px-5 min-[480px]:py-6 sm:px-10 sm:py-8 lg:px-14 lg:py-10">
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-12 h-32 w-32 rounded-full border border-white/10 sm:h-44 sm:w-44"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-16 -left-10 h-32 w-32 rounded-full border border-white/10 sm:h-44 sm:w-44"
          />
          <div className="ad-reveal relative mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9B64E]/40 bg-white/10 text-[#F4C75B] sm:h-10 sm:w-10 sm:rounded-xl">
            <Megaphone size={20} strokeWidth={1.8} />
          </div>
          <p className="ad-reveal relative mt-2 text-[8px] font-extrabold uppercase tracking-[.16em] text-[#F4C75B] sm:mt-3 sm:text-[10px] sm:tracking-[.2em]">
            Grow with Kaduna Explorer
          </p>
          <h1 className="ad-reveal relative mx-auto mt-1.5 max-w-[620px] text-[21px] font-black leading-[1.08] tracking-[-.035em] text-white min-[480px]:text-[25px] sm:mt-2 sm:text-4xl lg:text-[46px] xl:text-[50px]">
            Give your business the{" "}
            <span className="text-[#FFD16B]">spotlight.</span>
          </h1>
          <p className="ad-reveal relative mx-auto mt-2 max-w-[560px] text-[10px] leading-4 text-white/80 min-[480px]:text-[11px] sm:mt-3 sm:text-sm sm:leading-6 lg:max-w-[700px] lg:text-[15px] lg:leading-6">
            Showcase your products or promote your business to people
            discovering places, services and stores across Kaduna.
          </p>
          <a
            href="#advertising-options"
            className="ad-reveal relative mt-3 inline-flex min-h-8 items-center justify-center gap-1.5 rounded-full bg-[#EBC653] px-4 py-2 text-[10px] font-extrabold text-[#20392D] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#F3D778] sm:mt-5 sm:min-h-10 sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Explore advertising options <ArrowUpRight size={15} />
          </a>
        </header>

        <div className="px-3 py-4 min-[480px]:px-4 min-[480px]:py-5 sm:px-7 sm:py-7 lg:px-9 lg:py-8 xl:px-10">
          <section id="advertising-options" className="scroll-mt-6">
            <div className="ad-reveal mb-3 text-center sm:mb-5 lg:mb-7">
              <span className="inline-flex items-center rounded-full bg-[#EAF1E7] px-3 py-1 text-[9px] font-extrabold uppercase tracking-[.15em] text-[#28704C]">
                Advertising opportunities
              </span>
              <h2 className="mt-1.5 text-base font-extrabold tracking-tight text-[#20392D] min-[480px]:text-lg sm:mt-2 sm:text-2xl lg:text-[26px]">
                Where would you like to be seen?
              </h2>
              <p className="mt-1 text-[10px] leading-4 text-[#758073] sm:mt-1.5 sm:text-sm sm:leading-5">
                Choose the placement that best fits what you want to promote.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[480px]:gap-2.5 sm:gap-4 lg:gap-5">
              <PlacementCard
                number="01"
                icon={ShoppingBag}
                title="Marketplace advertising"
                description="Bring attention to the products you offer and reach people already browsing the Kaduna Explorer Marketplace."
                detail="Promote your products"
                expandedText="A simple way to give selected products more visibility among people exploring the Marketplace. Contact our team to discuss the best way to showcase your products."
              />
              <PlacementCard
                number="02"
                icon={Store}
                title="Store promotion"
                description="Give your business or storefront more visibility and help more people discover what your brand offers."
                detail="Showcase your business"
                expandedText="A placement for businesses that want more people to discover their store and what they offer through Kaduna Explorer. Contact our team to discuss promoting your storefront."
              />
            </div>
          </section>

          <section
            id="get-in-touch"
            className="mt-3 scroll-mt-6 rounded-xl border border-[#E5EBDD] bg-[#F8F8F1]/90 p-2.5 min-[480px]:mt-4 min-[480px]:p-3 sm:mt-6 sm:rounded-2xl sm:p-6 lg:mt-8 lg:p-7 xl:p-8"
          >
            <div className="grid grid-cols-[minmax(0,.72fr)_minmax(0,1.28fr)] items-center gap-2 min-[480px]:gap-3 sm:gap-7 lg:gap-9 xl:gap-10">
              <div className="ad-reveal min-w-0 text-left">
                <ContactIllustration />
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#EAF1E7] px-2 py-1 text-[7px] font-extrabold uppercase tracking-[.08em] text-[#28704C] min-[480px]:text-[8px] sm:gap-2 sm:px-3 sm:text-[9px] sm:tracking-[.15em]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D9A83F]" /> Get
                  in touch
                </p>
                <h2 className="mt-1 text-[13px] font-black leading-tight tracking-tight text-[#20392D] min-[480px]:text-base sm:mt-2 sm:text-2xl lg:text-[26px]">
                  Let’s talk advertising.
                </h2>
                <p className="mt-1 max-w-[310px] text-[9px] leading-[1.45] text-[#68756A] min-[480px]:text-[10px] sm:mt-2 sm:text-sm sm:leading-6 lg:max-w-[360px] lg:text-[15px]">
                  Have a product or store you’d like people to discover? Choose
                  the contact option that works best for you.
                </p>
              </div>
              <div className="grid min-w-0 gap-1.5 min-[480px]:gap-2 sm:gap-2.5 lg:gap-3">
                <ContactLink
                  href={`mailto:${CONTACTS.email}?subject=${encodeURIComponent("Advertising with Kaduna Explorer")}`}
                  icon={GmailLogo}
                  label="Email us"
                  value={CONTACTS.email}
                />
                <ContactLink
                  href={CONTACTS.instagram}
                  icon={InstagramLogo}
                  label="Follow and message us on Instagram"
                  value="@kadunaexplorer"
                  external
                />
                <ContactLink
                  href={CONTACTS.whatsapp}
                  icon={WhatsAppLogo}
                  label="Chat with our team on WhatsApp"
                  value="+234 813 492 3314"
                  external
                />
              </div>
            </div>
          </section>
          <p className="mt-3 text-center text-[8px] text-[#899386] sm:mt-4 sm:text-[10px]">
            Kaduna Explorer · Discover more. Connect locally. Grow together.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes adFadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .ad-reveal { opacity: 0; animation: adFadeUp .48s ease-out forwards; }
        .ad-reveal:nth-child(1) { animation-delay: .04s; }
        .ad-reveal:nth-child(2) { animation-delay: .12s; }
        .ad-reveal:nth-child(3) { animation-delay: .2s; }
        .ad-reveal:nth-child(4) { animation-delay: .28s; }
        .ad-shell .ad-reveal { animation-delay: .08s; }
        .ad-shell header .ad-reveal:nth-of-type(2) { animation-delay: .16s; }
        .ad-shell header .ad-reveal:nth-of-type(3) { animation-delay: .24s; }
        .ad-shell header .ad-reveal:nth-of-type(4) { animation-delay: .32s; }
        @media (prefers-reduced-motion: reduce) { .ad-reveal { animation: none !important; opacity: 1 !important; transform: none !important; } }
      `}</style>
    </main>
  );
}
