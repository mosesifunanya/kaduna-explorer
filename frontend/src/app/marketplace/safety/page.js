import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Flag,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  UserRoundCheck,
  Wallet,
} from "lucide-react";
import styles from "./safety.module.css";
import MarketplaceRevealController from "@/components/marketplace/MarketplaceRevealController";

const purchaseSteps = [
  {
    icon: Store,
    number: "01",
    title: "Find the physical shop",
    text: "Check the seller's storefront and confirm the shop address and location shown on Kaduna Explorer.",
  },
  {
    icon: MapPin,
    number: "02",
    title: "Visit and inspect",
    text: "Go to the shop, see the actual product and check its condition, size, specifications and price before deciding.",
  },
  {
    icon: CheckCircle2,
    number: "03",
    title: "Confirm everything in person",
    text: "Make sure the item is the one you want and that the final price and any agreed terms are clear before paying.",
  },
  {
    icon: Wallet,
    number: "04",
    title: "Pay at the shop",
    text: "Pay the seller in person only after you have inspected the product and are satisfied with the purchase.",
  },
];

const warningSigns = [
  "A seller asks you to transfer money, pay a deposit or pay online before you have physically inspected the product at the shop.",
  "Someone pressures you to pay immediately to secure a deal or claims you will lose the product if you do not transfer money now.",
  "The seller refuses to provide a clear physical shop address or the location does not match the information shown.",
  "The actual product, condition, specifications or price do not match the listing.",
  "You are asked for your bank PIN, card PIN, password, one-time passcode (OTP) or banking login.",
  "A review contains phone numbers, private contact details, payment instructions or requests to continue a conversation elsewhere.",
];

const beforeVisiting = [
  "I have checked the shop name and physical address.",
  "I know which product I am going to inspect.",
  "I will check the actual item before making a payment.",
  "I will confirm the final price and terms at the shop.",
  "I will pay in person only after I am satisfied.",
];

const revealDelay = (milliseconds) => ({
  "--reveal-delay": `${milliseconds}ms`,
});

function ShieldIllustration() {
  return (
    <svg
      className={styles.shieldArt}
      viewBox="0 0 420 340"
      role="img"
      aria-labelledby="shieldTitle shieldDesc"
      fill="none"
    >
      <title id="shieldTitle">A shield protecting a shopping bag</title>
      <desc id="shieldDesc">
        A simple illustration representing careful in-person shopping.
      </desc>
      <path
        className={styles.artOrbit}
        d="M44 178c-12-72 43-132 117-145 78-14 158 16 191 82"
      />
      <path className={styles.artOrbit} d="M365 238c-28 59-95 87-164 80" />
      <path
        className={styles.artShield}
        d="M211 35c38 27 78 30 103 34v89c0 72-47 117-103 151-56-34-103-79-103-151V69c25-4 65-7 103-34Z"
      />
      <path
        className={styles.artShieldInner}
        d="M211 62c29 18 57 23 79 27v68c0 56-32 94-79 125-47-31-79-69-79-125V89c22-4 50-9 79-27Z"
      />
      <path className={styles.artBag} d="M165 142h92l-8 91h-76l-8-91Z" />
      <path
        className={styles.artBag}
        d="M185 144v-13c0-16 10-27 26-27s26 11 26 27v13"
      />
      <path className={styles.artCheck} d="m191 188 14 14 28-31" />
      <path
        className={styles.artSpark}
        d="m65 90 5 14 14 5-14 5-5 14-5-14-14-5 14-5 5-14Z"
      />
      <path
        className={styles.artSpark}
        d="m343 54 4 11 11 4-11 4-4 11-4-11-11-4 11-4 4-11Z"
      />
      <path
        className={styles.artDash}
        d="M52 264c25 15 46 22 71 24M293 285c20-7 37-18 51-33"
      />
      <circle className={styles.artDot} cx="91" cy="53" r="5" />
      <circle className={styles.artDot} cx="339" cy="185" r="5" />
    </svg>
  );
}

export default function MarketplaceSafetyPage() {
  return (
    <main className={styles.page} data-marketplace-reveal-root>
      <MarketplaceRevealController />
      <div className={styles.shell}>
        <Link href="/marketplace" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to marketplace
        </Link>

        <section className={styles.hero} data-reveal>
          <div className={styles.heroCopy}>
            <span className={styles.kicker} data-reveal style={revealDelay(80)}>
              <ShieldCheck size={15} /> KADUNA EXPLORER · BUYER SAFETY
            </span>
            <h1 data-reveal style={revealDelay(190)}>
              Discover online.
              <br />
              <span>Buy in person.</span>
            </h1>
            <p data-reveal style={revealDelay(300)}>
              Kaduna Explorer helps you discover products and physical shops.
              Before you buy, visit the shop, inspect the actual product and pay
              the seller in person. Your safety starts with that simple rule.
            </p>
            <div
              className={styles.heroActions}
              data-reveal
              style={revealDelay(410)}
            >
              <a href="#how-to-buy" className={styles.primaryAction}>
                See how to shop safely <ArrowRight size={16} />
              </a>
              <Link
                href="/marketplace/products"
                className={styles.secondaryAction}
              >
                Browse products <ShoppingBag size={16} />
              </Link>
            </div>
            <p className={styles.heroNote} data-reveal style={revealDelay(520)}>
              <AlertTriangle size={14} />
              Never pay online, transfer an advance payment or send a deposit to
              a seller for a Marketplace product.
            </p>
          </div>
          <div
            className={styles.artPanel}
            aria-hidden="true"
            data-reveal
            style={revealDelay(260)}
          >
            <span className={styles.artLabel}>CHECK FIRST. PAY IN PERSON.</span>
            <ShieldIllustration />
            <span className={styles.artCaption}>Visit · Inspect · Pay</span>
          </div>
        </section>

        <section className={styles.principle} data-reveal>
          <div className={styles.principleIcon}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <strong>Kaduna Explorer does not process product payments.</strong>
            <p>
              There is no Marketplace online checkout or payment collection.
              Buyers must visit the seller's physical shop, inspect the product
              and pay in person only when satisfied. Do not transfer money in
              advance to secure a listing.
            </p>
          </div>
        </section>

        <section className={styles.section} id="how-to-buy" data-reveal>
          <div className={styles.sectionHeading}>
            <span className={styles.kicker}>THE SAFE PURCHASE ROUTE</span>
            <h2>4 steps before you pay</h2>
            <p>Use this same process for every Marketplace purchase.</p>
          </div>
          <div className={styles.stepsGrid}>
            {purchaseSteps.map(
              ({ icon: Icon, number, title, text: detail }) => (
                <article
                  className={styles.stepCard}
                  key={number}
                  data-reveal
                  style={revealDelay(100 + Number(number) * 90)}
                >
                  <div className={styles.stepTop}>
                    <span className={styles.stepIcon}>
                      <Icon size={20} />
                    </span>
                    <span className={styles.stepNumber}>{number}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                  <span className={styles.stepUnderline} aria-hidden="true" />
                </article>
              ),
            )}
          </div>
        </section>

        <section className={styles.meetPanel} data-reveal>
          <div className={styles.meetIcon}>
            <UserRoundCheck size={22} />
          </div>
          <div>
            <span className={styles.kicker}>TOO FAR AWAY TO VISIT?</span>
            <h2>Ask someone you trust to inspect it for you</h2>
            <p>
              If you cannot travel to the shop, you may ask a trusted friend or
              family member to visit on your behalf. They should inspect the
              actual product, confirm its condition and check the price before
              reporting back to you. Make your decision only after receiving
              that confirmation. If you authorize them to buy it for you, they
              must inspect it first and pay at the physical shop. If nobody can
              inspect it for you, wait until you can verify it in person. Do not
              replace inspection with an advance transfer.
            </p>
            <Link href="/marketplace/stores" className={styles.inlineLink}>
              Find physical shops <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className={styles.meetDoodle} aria-hidden="true">
            <svg viewBox="0 0 180 130" fill="none">
              <path d="M17 108V54l73-39 73 39v54H17Z" />
              <path d="M39 108V67h102v41M72 108V79h36v29M8 54l82-44 82 44" />
              <path d="M28 43c-5-13 3-25 16-28M145 27c8-9 19-7 24 2" />
            </svg>
          </div>
        </section>

        <section className={styles.twoColumn} data-reveal>
          <div className={styles.redFlags}>
            <span className={styles.kicker}>
              <AlertTriangle size={14} /> WARNING SIGNS
            </span>
            <h2>Stop if someone asks you to pay first.</h2>
            <p>
              Do not let urgency or pressure push you into paying before
              inspection. Be cautious if you notice any of these signs:
            </p>
            <ul>
              {warningSigns.map((item, index) => (
                <li key={item} data-reveal style={revealDelay(index * 65)}>
                  <AlertTriangle size={16} /> <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.checklist} id="before-you-pay">
            <span className={styles.kicker}>
              <CheckCircle2 size={14} /> BEFORE YOU VISIT
            </span>
            <h2>Your shop-visit checklist</h2>
            <p>Keep these points in mind before making the trip.</p>
            <ul>
              {beforeVisiting.map((item, index) => (
                <li key={item} data-reveal style={revealDelay(index * 75)}>
                  <CheckCircle2 size={17} /> <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className={styles.checklistFoot}>
              <Wallet size={18} />
              <span>
                Never pay online or send an advance deposit for a product.
              </span>
            </div>
          </div>
        </section>

        <section className={styles.section} data-reveal>
          <div className={styles.sectionHeading}>
            <span className={styles.kicker}>PRODUCT REVIEWS & COMMENTS</span>
            <h2>Share product feedback. Keep it public and safe.</h2>
            <p>
              Kaduna Explorer supports product ratings and written reviews.
              These help other shoppers learn from product feedback without
              turning the Marketplace into a private messaging service.
            </p>
          </div>
          <div className={styles.stepsGrid}>
            <article
              className={styles.stepCard}
              data-reveal
              style={revealDelay(80)}
            >
              <div className={styles.stepTop}>
                <span className={styles.stepIcon}>
                  <Star size={20} />
                </span>
                <span className={styles.stepNumber}>01</span>
              </div>
              <h3>Rate the product</h3>
              <p>
                Signed-in users can leave a 1–5 star rating and written feedback
                about the product.
              </p>
            </article>
            <article
              className={styles.stepCard}
              data-reveal
              style={revealDelay(150)}
            >
              <div className={styles.stepTop}>
                <span className={styles.stepIcon}>
                  <Flag size={20} />
                </span>
                <span className={styles.stepNumber}>02</span>
              </div>
              <h3>Keep reviews relevant</h3>
              <p>
                Talk about the product, its quality, condition or how it matched
                the listing. Do not use reviews to contact a seller or another
                buyer.
              </p>
            </article>
            <article
              className={styles.stepCard}
              data-reveal
              style={revealDelay(220)}
            >
              <div className={styles.stepTop}>
                <span className={styles.stepIcon}>
                  <ShieldCheck size={20} />
                </span>
                <span className={styles.stepNumber}>03</span>
              </div>
              <h3>Reviews are moderated</h3>
              <p>
                Reviews can be reported and moderated. A rating or review is not
                a guarantee that a seller or transaction is risk-free.
              </p>
            </article>
            <article
              className={styles.stepCard}
              data-reveal
              style={revealDelay(290)}
            >
              <div className={styles.stepTop}>
                <span className={styles.stepIcon}>
                  <ShoppingBag size={20} />
                </span>
                <span className={styles.stepNumber}>04</span>
              </div>
              <h3>No chat or DMs</h3>
              <p>
                The Comment/Review action opens the moderated product review
                area. It is not a private inbox, chat or buyer–seller
                conversation.
              </p>
            </article>
          </div>
        </section>

        <section className={styles.principle} data-reveal>
          <div className={styles.principleIcon}>
            <AlertTriangle size={22} />
          </div>
          <div>
            <strong>
              Never post private contact or payment details in a review.
            </strong>
            <p>
              Reviews must not contain phone numbers, WhatsApp details, private
              email addresses, social handles, external URLs, payment
              instructions or messages asking people to continue elsewhere.
              (Approved public business social-profile links may appear on
              storefronts under the Marketplace rules; this does not make
              reviews a place to exchange contact details.) Keep feedback
              focused on the product. Use the Marketplace reporting controls to
              report suspicious products, sellers or reviews.
            </p>
          </div>
        </section>

        <section className={styles.helpPanel} data-reveal>
          <div className={styles.helpIcon}>
            <Flag size={21} />
          </div>
          <div>
            <span className={styles.kicker}>REPORT A CONCERN</span>
            <h2>See something suspicious?</h2>
            <p>
              Report a product, seller or review if you suspect fraud, see
              misleading information, notice a prohibited item or find
              inappropriate contact details in public content. Include clear,
              relevant information so the moderation team can investigate. Do
              not send money while a concern remains unresolved.
            </p>
            <Link href="/marketplace/products" className={styles.helpLink}>
              Return to products <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>

        <footer className={styles.pageFooter}>
          <span>Discover online. Verify physically. Pay in person.</span>
          <Link href="/marketplace">
            Return to Kaduna Marketplace <ArrowRight size={15} />
          </Link>
        </footer>
      </div>
    </main>
  );
}
