import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import DataHelix from '@/components/dna/DataHelix';
import SVGPortrait from '@/components/dna/SVGPortrait';

// ── First Principles Data ────────────────────────────────────────────────────

const IconComment = () => (
  <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M9.23892 16.1564L9.69067 15.3932C10.041 14.8012 10.2162 14.5052 10.4977 14.3415C10.7791 14.1778 11.1333 14.1718 11.842 14.1596C12.8882 14.1415 13.5443 14.0774 14.0945 13.8495C15.1155 13.4266 15.9266 12.6155 16.3495 11.5945C16.6667 10.8288 16.6667 9.85808 16.6667 7.91667V7.08333C16.6667 4.35547 16.6667 2.99154 16.0527 1.98959C15.7091 1.42894 15.2378 0.957567 14.6771 0.614C13.6751 -3.72529e-08 12.3112 0 9.58333 0H7.08333C4.35547 0 2.99154 -3.72529e-08 1.98959 0.614C1.42894 0.957567 0.957567 1.42894 0.614 1.98959C-3.72529e-08 2.99154 0 4.35547 0 7.08333V7.91667C0 9.85808 -7.45058e-08 10.8288 0.317167 11.5945C0.740058 12.6155 1.5512 13.4266 2.57215 13.8495C3.12241 14.0774 3.77852 14.1415 4.82465 14.1596C5.53327 14.1718 5.88757 14.1778 6.16899 14.3415C6.45041 14.5052 6.62561 14.8012 6.976 15.3932L7.42775 16.1564C7.83042 16.8367 8.83625 16.8367 9.23892 16.1564ZM11.6667 8.33333C12.1269 8.33333 12.5 7.96025 12.5 7.5C12.5 7.03975 12.1269 6.66667 11.6667 6.66667C11.2064 6.66667 10.8333 7.03975 10.8333 7.5C10.8333 7.96025 11.2064 8.33333 11.6667 8.33333ZM9.16667 7.5C9.16667 7.96025 8.79358 8.33333 8.33333 8.33333C7.87308 8.33333 7.5 7.96025 7.5 7.5C7.5 7.03975 7.87308 6.66667 8.33333 6.66667C8.79358 6.66667 9.16667 7.03975 9.16667 7.5ZM5 8.33333C5.46023 8.33333 5.83333 7.96025 5.83333 7.5C5.83333 7.03975 5.46023 6.66667 5 6.66667C4.53977 6.66667 4.16667 7.03975 4.16667 7.5C4.16667 7.96025 4.53977 8.33333 5 8.33333Z" fill="#594CE8"/>
  </svg>
);

const IconFocus = () => (
  <svg width="24" height="25" viewBox="0 0 24 25" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M17.1076 3.04785H15.8496C15.4356 3.04785 15.0996 3.38385 15.0996 3.79785C15.0996 4.21185 15.4356 4.54785 15.8496 4.54785H17.1076C18.8396 4.54785 20.2506 5.95785 20.2506 7.69085V9.26785C20.2506 9.68185 20.5866 10.0179 21.0006 10.0179C21.4146 10.0179 21.7506 9.68185 21.7506 9.26785V7.69085C21.7506 5.13085 19.6676 3.04785 17.1076 3.04785Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M2.99976 10.0179C3.41376 10.0179 3.74976 9.68185 3.74976 9.26785V7.69085C3.74976 5.95785 5.15976 4.54785 6.89276 4.54785H8.18176C8.59576 4.54785 8.93176 4.21185 8.93176 3.79785C8.93176 3.38385 8.59576 3.04785 8.18176 3.04785H6.89276C4.33276 3.04785 2.24976 5.13085 2.24976 7.69085V9.26785C2.24976 9.68185 2.58576 10.0179 2.99976 10.0179Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M8.15012 21.053H6.89212C5.16012 21.053 3.75012 19.643 3.75012 17.911V16.334C3.75012 15.92 3.41412 15.584 3.00012 15.584C2.58612 15.584 2.25012 15.92 2.25012 16.334V17.911C2.25012 20.47 4.33312 22.553 6.89212 22.553H8.15012C8.56412 22.553 8.90012 22.217 8.90012 21.803C8.90012 21.389 8.56412 21.053 8.15012 21.053Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M20.9994 15.583C20.5854 15.583 20.2494 15.919 20.2494 16.333V17.91C20.2494 19.643 18.8394 21.052 17.1064 21.052H15.8174C15.4034 21.052 15.0674 21.388 15.0674 21.802C15.0674 22.216 15.4034 22.552 15.8174 22.552H17.1064C19.6664 22.552 21.7494 20.47 21.7494 17.91V16.333C21.7494 15.919 21.4134 15.583 20.9994 15.583Z" fill="#594CE8"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M15.3556 13.5526H16.9856C17.3996 13.5526 17.7356 13.2166 17.7356 12.8026C17.7356 12.3886 17.3996 12.0526 16.9856 12.0526H15.3566C15.0676 10.7566 14.0486 9.73659 12.7536 9.44559V7.80859C12.7536 7.39459 12.4176 7.05859 12.0036 7.05859C11.5896 7.05859 11.2536 7.39459 11.2536 7.80859V9.44359C9.95464 9.73259 8.93264 10.7546 8.64264 12.0526H7.00964C6.59564 12.0526 6.25964 12.3886 6.25964 12.8026C6.25964 13.2166 6.59564 13.5526 7.00964 13.5526H8.64364C8.93464 14.8486 9.95564 15.8676 11.2536 16.1566V17.7866C11.2536 18.2006 11.5896 18.5366 12.0036 18.5366C12.4176 18.5366 12.7536 18.2006 12.7536 17.7866V16.1546C14.0476 15.8646 15.0656 14.8466 15.3556 13.5526Z" fill="#594CE8"/>
  </svg>
);

const IconElevate = () => (
  <svg width="22" height="17" viewBox="0 0 22 17" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.375 4.125C12.375 5.21902 11.9404 6.26823 11.1668 7.04182C10.3932 7.8154 9.34402 8.25 8.25 8.25C7.15598 8.25 6.10677 7.8154 5.33318 7.04182C4.5596 6.26823 4.125 5.21902 4.125 4.125C4.125 3.03098 4.5596 1.98177 5.33318 1.20818C6.10677 0.434597 7.15598 0 8.25 0C9.34402 0 10.3932 0.434597 11.1668 1.20818C11.9404 1.98177 12.375 3.03098 12.375 4.125ZM0 15.125C0 16.5 1.375 16.5 1.375 16.5H15.125C15.125 16.5 16.5 16.5 16.5 15.125C16.5 13.75 15.125 9.625 8.25 9.625C1.375 9.625 0 13.75 0 15.125ZM18.5625 4.00125C20.4696 2.04187 25.2381 5.4725 18.5625 9.88213C11.8883 5.4725 16.6554 2.0405 18.5625 4.00125Z" fill="#594CE8"/>
  </svg>
);

const IconICP = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M18.3645 17.412L21.4848 13.9446L20.4447 12.0898H16.2843L15.2441 13.9446L18.3645 17.412Z" fill="#594CE8" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M15.1639 19.8768H5.75155C4.34422 19.8768 3.4938 18.9636 3.43359 17.6917C3.43359 15.1029 6.23572 14.2098 10.4577 14.1797C10.9272 14.1841 11.3792 14.1991 11.8117 14.2257" fill="#594CE8"/>
    <path d="M15.1639 19.8768H5.75155C4.34422 19.8768 3.4938 18.9636 3.43359 17.6917C3.43359 15.1029 6.23572 14.2098 10.4577 14.1797C10.9272 14.1841 11.3792 14.1991 11.8117 14.2257" stroke="#594CE8" strokeWidth="1.5" strokeMiterlimit="10" strokeLinecap="round"/>
    <path d="M10.4638 11.2244C12.4242 11.2244 14.0134 9.63513 14.0134 7.67469C14.0134 5.71425 12.4242 4.125 10.4638 4.125C8.50331 4.125 6.91406 5.71425 6.91406 7.67469C6.91406 9.63513 8.50331 11.2244 10.4638 11.2244Z" fill="#594CE8" stroke="#594CE8" strokeWidth="1.5" strokeMiterlimit="10"/>
  </svg>
);

const IconVelocity = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4.77637 6.63133C5.19627 6.0582 5.68482 5.5388 6.2281 5.0791" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M3.32681 9.5459C3.06413 10.5091 2.9497 11.528 3.02831 12.5797" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M6.85181 19.3612C5.4956 18.4239 4.41003 17.1174 3.73242 15.5791" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M17.5634 19.0859C16.2072 20.1486 14.5325 20.8362 12.6848 20.9745C11.7743 21.0421 10.8868 20.9705 10.041 20.7805" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19.6446 16.7241C20.554 15.2555 21.0615 13.5192 20.9898 11.6635C20.7988 6.69133 16.6137 2.81573 11.6406 3.00677" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconSystemise = () => (
  <svg width="17" height="14" viewBox="0 0 17 14" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M14.166 13.0877C16.5944 10.1186 16.4236 5.73387 13.6537 2.96392C10.7018 0.012025 5.91588 0.012025 2.96392 2.96392C0.19402 5.73387 0.0232496 10.1186 2.45159 13.0877" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M11.0459 5.39844L7.9668 8.47729" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const IconPioneer = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10.0003 1.66699C14.6003 1.66699 18.3337 5.40033 18.3337 10.0003C18.3337 14.6087 14.6003 18.3337 10.0003 18.3337C5.39199 18.3337 1.66699 14.6087 1.66699 10.0003C1.66699 5.40033 5.39199 1.66699 10.0003 1.66699ZM13.2087 7.25866C13.3003 6.96699 13.0337 6.69199 12.742 6.78366L8.47533 8.11699C8.30033 8.17533 8.15866 8.30866 8.10866 8.48366L6.77533 12.7587C6.68366 13.042 6.95866 13.317 7.24199 13.2253L11.492 11.892C11.667 11.842 11.8087 11.7003 11.8587 11.5253L13.2087 7.25866Z" fill="#594CE8"/>
  </svg>
);

const IconCube = () => (
  <svg width="16" height="17" viewBox="0 0 16 17" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M8.6182 0.230572C8.0802 -0.0768575 7.4198 -0.0768575 6.8818 0.230572L0.88176 3.65914C0.3365 3.97072 0 4.55057 0 5.17857V11.0179C0 11.6459 0.3365 12.2257 0.88176 12.5373L6.8818 15.9659C7.4198 16.2733 8.0802 16.2733 8.6182 15.9659L14.6182 12.5373C15.1635 12.2257 15.5 11.6459 15.5 11.0179V5.17857C15.5 4.55057 15.1635 3.97072 14.6182 3.65914L8.6182 0.230572ZM3.1056 5.24604C2.7409 5.04966 2.28605 5.18611 2.08967 5.55082C1.89329 5.91553 2.02975 6.37033 2.39445 6.56673L7 9.04663V13.0987C7 13.513 7.3358 13.8487 7.75 13.8487C8.1642 13.8487 8.5 13.513 8.5 13.0987V9.04663L13.1056 6.56673C13.4703 6.37033 13.6068 5.91553 13.4104 5.55082C13.214 5.18611 12.7592 5.04966 12.3944 5.24604L7.75 7.74693L3.1056 5.24604Z" fill="#594CE8"/>
  </svg>
);

const IconBolt = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M11.3339 3.40762L4.9067 12.2605C4.44809 12.8919 4.89923 13.7765 5.67915 13.7765H10.9369V19.335C10.9369 20.2596 12.1222 20.6454 12.6658 19.8953L19.093 11.0434C19.5516 10.412 19.1005 9.52654 18.3205 9.52654H13.0619V3.96898C13.0619 3.04335 11.8774 2.65852 11.3339 3.40762Z" fill="#594CE8" stroke="#594CE8" strokeWidth="1.44" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

interface PrincipleCard {
  icon: React.ReactNode;
  title: string;
  body: string;
}

const HUMAN_FOUNDATION: PrincipleCard[] = [
  {
    icon: <IconComment />,
    title: 'Be a critical friend',
    body: 'Great teams challenge. We offer direct, candid pushback without ego.',
  },
  {
    icon: <IconFocus />,
    title: 'Clarity is our currency',
    body: 'Execution dies in ambiguity. We communicate with absolute, uncompromising precision.',
  },
  {
    icon: <IconElevate />,
    title: 'Elevate the human',
    body: 'AI handles the mechanics, protecting your bandwidth for truly original strategy.',
  },
];

const EXECUTION_ENGINE: PrincipleCard[] = [
  {
    icon: <IconICP />,
    title: 'Customer impact over output',
    body: "Success isn't features shipped; it's the tangible value delivered.",
  },
  {
    icon: <IconVelocity />,
    title: 'Velocity over motion',
    body: "Activity isn't progress. We move fast, with absolute purpose, cutting bloat.",
  },
  {
    icon: <IconSystemise />,
    title: 'Systemise the strategy',
    body: 'We turn strategic intent into the repeatable machinery that guarantees execution.',
  },
];

const VISIONARY_EDGE: PrincipleCard[] = [
  {
    icon: <IconPioneer />,
    title: "Pioneer, don't iterate",
    body: 'We reject the status quo to define the next software paradigm.',
  },
  {
    icon: <IconCube />,
    title: 'Think in first principles',
    body: 'We strip away assumptions and build upward from fundamental truths.',
  },
  {
    icon: <IconBolt />,
    title: 'Constructive impatience',
    body: 'Waiting isn\'t a strategy. We push boundaries and execute ruthlessly.',
  },
];

function PrincipleGroup({ heading, cards }: { heading: string; cards: PrincipleCard[] }) {
  return (
    <div className="mb-16">
      <h3 className="text-lg font-semibold text-[#918EB1] uppercase tracking-widest mb-6">
        {heading}
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((card) => (
          <div
            key={card.title}
            className="bg-white border border-[#F5F3FF] rounded-ds-16 p-6 shadow-sm hover:shadow-card transition-shadow duration-200"
          >
            <div className="mb-4 flex items-center justify-center w-10 h-10 rounded-ds-12 bg-[#ECF5FF]">
              {card.icon}
            </div>
            <h4 className="font-semibold text-[#0c0c1d] text-sm mb-2">{card.title}</h4>
            <p className="text-[#676597] text-sm leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function DNA() {
  return (
    <div className="min-h-screen font-jakarta antialiased bg-white">
      <PublicHeader />

      {/* ══ SECTION 1: HERO ══════════════════════════════════════════════════ */}
      <section
        data-header-theme="dark"
        className="relative overflow-hidden"
        style={{
          height: '100vh',
          backgroundColor: '#323052',
          backgroundImage: "url('/agents-hero-bg.svg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* Three.js double helix fills the section */}
        <DataHelix />

        {/* Text overlay — sits above the helix, pushed to 60vh so it clears the dense core */}
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-start px-4 text-center pointer-events-none" style={{ paddingTop: '60vh' }}>
          <h1
            className="text-5xl sm:text-6xl lg:text-7xl text-corp-violet-white tracking-tight leading-[1.08] mb-5"
            style={{ fontWeight: 100 }}
          >
            DNA
          </h1>
          <p className="text-corp-violet-white/60 text-lg sm:text-xl max-w-md leading-relaxed">
            Enabling agentic alignment for teams that refuse the status quo.
          </p>
        </div>
      </section>

      {/* ══ SECTION 2: THE AGE OF AUTONOMY ══════════════════════════════════ */}
      <section data-header-theme="light" className="bg-white py-24 px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl sm:text-5xl font-bold text-[#0c0c1d] tracking-tight mb-10 leading-tight">
            Wired Differently
          </h2>

          <p className="text-[#0c0c1d] font-semibold text-lg leading-relaxed mb-8">
            When everything is built purely for speed, something vital gets left behind.
          </p>

          <div className="space-y-6 text-[#676597] text-base leading-[1.8]">
            <p>
              For a decade, Go-To-Market has been an industrial assembly line. Engineering throws a feature to
              Product. Product throws a brief to Marketing. Marketing throws leads to Sales. Teams operate in
              fragmented silos, drowning in notifications and executing the same tired, rinse-and-repeat motions.
            </p>
            <p>
              Now, generative AI has handed everyone the exact same easy button. The factory can produce more than
              ever. But when every competitor has access to the same LLMs, the same data signals, and the same
              automated playbooks, knowledge ceases to be an advantage. It becomes a commodity. 'Best practice'
              devolves into a rapid race to the middle.
            </p>
            <p className="font-semibold text-[#0c0c1d]">
              We refuse to participate in a race to the middle.
            </p>
            <p>
              At Vee, we know that true breakthrough execution isn't simply assembled in sprints; it is crafted.
              We believe that AI should do the dishes — handling the admin, the cross-team alignment, and the
              trivial workflows — so that human originality can actually flourish. When the mechanical execution
              of work is automated, your ultimate competitive advantage is the human condition. It is the ability
              to apply first principles, counter-intuitive thinking, and lateral strategy to solve complex problems.
            </p>
            <p>
              But a uniquely wired mind cannot scale if it is suffocating under operational drag. You cannot build
              a 100x organisation if your humans are trapped doing the heavy lifting of machines.
            </p>
            <p>
              We are building the connective tissue for the agentic era. Vee is the interface that strips away the
              noise, obliterates the walls between teams, and systemises the strategy with uncompromising precision.
              We automate the machinery of GTM, keeping humans strictly in the loop where their impact is exponential.
            </p>
            <p>
              We do not settle for the status quo. We build for teams who demand velocity over motion, who treat
              directness as respect, and who know that the next game-changing market advantage will not come from
              an algorithm. It will come from you.
            </p>
          </div>

          <p className="mt-10 text-[#0c0c1d] font-bold text-base leading-relaxed border-l-4 border-[#0D4BA8] pl-5 py-1">
            Knowledge is a commodity. Structured originality is the moat. Alignment is how you win.
          </p>
        </div>
      </section>

      {/* ══ SECTION 3: SVG PORTRAIT ══════════════════════════════════════════ */}
      {/* SVGPortrait owns its 400vh height + sticky internals; data-theme set inline */}
      <div data-header-theme="light">
        <SVGPortrait />
      </div>

      {/* ══ SECTION 4: OUR FIRST PRINCIPLES ═════════════════════════════════ */}
      <section data-header-theme="light" className="bg-[#F8F8FF] py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-[#0c0c1d] tracking-tight leading-tight">
              Our First Principles
            </h2>
          </div>

          <PrincipleGroup heading="A Human Foundation" cards={HUMAN_FOUNDATION} />
          <PrincipleGroup heading="The Execution Engine"  cards={EXECUTION_ENGINE} />
          <PrincipleGroup heading="The Visionary Edge"    cards={VISIONARY_EDGE}   />
        </div>
      </section>

      {/* ══ FOOTER ═══════════════════════════════════════════════════════════ */}
      <PublicFooter />
    </div>
  );
}
