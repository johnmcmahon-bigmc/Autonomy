import { X, ChevronDown } from "@/components/icons/ds";
import { useState } from 'react';
import {
  INTENT_GROUPS,
  ROLE_GROUPS,
  COLLECTION_ITEMS,
  hasActiveFilters,
  type DiscoverFilterState,
  EMPTY_FILTERS,
} from '@/lib/discoverTaxonomy';

// ── Custom SVG Icons ────────────────────────────────────────────────────────

function GrowRevenueIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M17.748 9.978L14.836 13.758C14.714 13.916 14.534 14.019 14.336 14.044C14.137 14.067 13.937 14.014 13.78 13.891L11.051 11.755L8.663 14.831C8.515 15.021 8.294 15.121 8.069 15.121C7.909 15.121 7.747 15.069 7.61 14.963C7.283 14.708 7.224 14.238 7.477 13.911L10.327 10.241C10.45 10.083 10.63 9.981 10.828 9.957C11.023 9.931 11.225 9.988 11.382 10.11L14.109 12.244L16.561 9.062C16.812 8.736 17.282 8.671 17.612 8.926C17.94 9.178 18.001 9.65 17.748 9.978ZM16.717 2.5H8.283C5.123 2.5 3 4.723 3 8.031V15.97C3 19.278 5.123 21.5 8.282 21.5H16.717C19.877 21.5 22 19.278 22 15.97V8.031C22 4.723 19.877 2.5 16.717 2.5Z" fill="currentColor"/>
    </svg>
  );
}

function ProtectRetainIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M18.3645 17.412L21.4848 13.9446L20.4447 12.0898H16.2843L15.2441 13.9446L18.3645 17.412Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M15.1639 19.8768H5.75155C4.34422 19.8768 3.4938 18.9636 3.43359 17.6917C3.43359 15.1029 6.23572 14.2098 10.4577 14.1797C10.9272 14.1841 11.3792 14.1991 11.8117 14.2257" fill="currentColor"/>
      <path d="M15.1639 19.8768H5.75155C4.34422 19.8768 3.4938 18.9636 3.43359 17.6917C3.43359 15.1029 6.23572 14.2098 10.4577 14.1797C10.9272 14.1841 11.3792 14.1991 11.8117 14.2257" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10" strokeLinecap="round"/>
      <path d="M10.4638 11.2244C12.4242 11.2244 14.0134 9.63513 14.0134 7.67469C14.0134 5.71425 12.4242 4.125 10.4638 4.125C8.50331 4.125 6.91406 5.71425 6.91406 7.67469C6.91406 9.63513 8.50331 11.2244 10.4638 11.2244Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10"/>
    </svg>
  );
}

function AlignStrategyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10.0003 1.66699C14.6003 1.66699 18.3337 5.40033 18.3337 10.0003C18.3337 14.6087 14.6003 18.3337 10.0003 18.3337C5.39199 18.3337 1.66699 14.6087 1.66699 10.0003C1.66699 5.40033 5.39199 1.66699 10.0003 1.66699ZM13.2087 7.25866C13.3003 6.96699 13.0337 6.69199 12.742 6.78366L8.47533 8.11699C8.30033 8.17533 8.15866 8.30866 8.10866 8.48366L6.77533 12.7587C6.68366 13.042 6.95866 13.317 7.24199 13.2253L11.492 11.892C11.667 11.842 11.8087 11.7003 11.8587 11.5253L13.2087 7.25866Z" fill="currentColor"/>
    </svg>
  );
}

function OptimiseOpsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M11.9988 8.24654C11.2572 8.24654 10.5322 8.46646 9.91555 8.87848C9.29892 9.29051 8.81831 9.87613 8.5345 10.5613C8.25069 11.2465 8.17643 12.0004 8.32112 12.7278C8.4658 13.4552 8.82293 14.1233 9.34733 14.6477C9.87174 15.1721 10.5399 15.5292 11.2673 15.6739C11.9946 15.8186 12.7486 15.7444 13.4337 15.4605C14.1189 15.1767 14.7045 14.6961 15.1166 14.0795C15.5286 13.4629 15.7485 12.7379 15.7485 11.9963C15.7455 11.0027 15.3495 10.0507 14.647 9.34809C13.9444 8.64552 12.9924 8.24951 11.9988 8.24654ZM20.0944 11.9963C20.0925 12.3466 20.0668 12.6965 20.0176 13.0434L22.2997 14.8301C22.3991 14.9122 22.4661 15.0269 22.4887 15.1538C22.5113 15.2807 22.488 15.4115 22.423 15.5229L20.2641 19.2501C20.1985 19.3604 20.096 19.4441 19.9748 19.4864C19.8536 19.5286 19.7213 19.5268 19.6013 19.4812L16.9179 18.4031C16.3592 18.8334 15.7477 19.1905 15.0984 19.4657L14.6972 22.3145C14.6747 22.4422 14.6086 22.558 14.5102 22.6423C14.4118 22.7266 14.2872 22.7741 14.1577 22.7767H9.83988C9.7127 22.7742 9.59011 22.7287 9.49213 22.6476C9.39414 22.5665 9.32655 22.4545 9.30039 22.33L8.89917 19.4812C8.24807 19.2091 7.63616 18.8515 7.07963 18.4177L4.39623 19.4957C4.27628 19.5414 4.14408 19.5433 4.02286 19.5011C3.90164 19.4589 3.79917 19.3753 3.73347 19.2651L1.57457 15.5383C1.50959 15.427 1.48631 15.2962 1.50889 15.1693C1.53147 15.0424 1.59845 14.9276 1.69784 14.8456L3.98002 13.0588C3.93134 12.7067 3.90566 12.3517 3.90315 11.9963C3.9051 11.6459 3.93078 11.2961 3.98002 10.9492L1.69784 9.16241C1.59845 9.08034 1.53147 8.96559 1.50889 8.83868C1.48631 8.71178 1.50959 8.58097 1.57457 8.46965L3.73347 4.74243C3.7991 4.63209 3.90154 4.54843 4.02276 4.50617C4.14399 4.4639 4.27623 4.46574 4.39623 4.51135L7.07963 5.5894C7.63839 5.15912 8.24986 4.80204 8.89917 4.52682L9.30039 1.67797C9.32285 1.55037 9.38892 1.43452 9.48732 1.35022C9.58572 1.26593 9.71034 1.21842 9.83988 1.21582H14.1577C14.2849 1.2183 14.4075 1.26381 14.5054 1.34494C14.6034 1.42607 14.671 1.53801 14.6972 1.66251L15.0984 4.51135C15.7503 4.78319 16.363 5.14086 16.9203 5.57487L19.6013 4.49682C19.7213 4.45117 19.8535 4.44926 19.9747 4.49144C20.0959 4.53361 20.1984 4.61718 20.2641 4.72743L22.423 8.45465C22.488 8.56597 22.5113 8.69678 22.4887 8.82369C22.4661 8.95059 22.3991 9.06534 22.2997 9.14741L20.0176 10.9342C20.0662 11.2861 20.0919 11.6409 20.0944 11.9963Z" fill="currentColor"/>
    </svg>
  );
}

function ExecLeadershipIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M12.677 9.69817C12.6991 9.59825 12.6204 9.50684 12.5182 9.50684H7.48094C7.37862 9.50684 7.29995 9.59834 7.32213 9.69825C7.34287 9.79175 7.36755 9.87984 7.39615 9.96017L9.84243 16.869C9.89484 17.0171 10.1042 17.0171 10.1566 16.869L12.6037 9.96017C12.6318 9.87975 12.6563 9.79175 12.677 9.69817Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M11.3742 3.14166C11.3549 3.06853 11.2887 3.01758 11.213 3.01758H8.7921C8.71652 3.01758 8.65044 3.06845 8.63102 3.14152L7.34806 7.97841C7.34099 8.00513 7.33507 8.03324 7.32979 8.06216C7.31126 8.16357 7.39284 8.25674 7.49593 8.25674H12.5061C12.6086 8.25674 12.6899 8.16457 12.6714 8.06375C12.6659 8.03406 12.6597 8.00514 12.6523 7.97758L11.3742 3.14166Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M13.8606 7.65807C13.8987 7.80232 13.9267 7.95483 13.9489 8.11077C13.9608 8.19423 14.0315 8.25723 14.1158 8.25723H17.6637C17.7695 8.25723 17.8489 8.15968 17.8179 8.05852C17.76 7.87002 17.676 7.68721 17.5598 7.51723L15.1098 3.91807C14.729 3.3539 14.0948 3.01807 13.414 3.01807H12.8504C12.741 3.01807 12.6613 3.12161 12.6892 3.22733L13.8606 7.65807Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M6.21745 10.3777C6.14032 10.1589 6.08974 9.91184 6.05379 9.65384C6.04213 9.57009 5.97128 9.50684 5.88678 9.50684H2.51974C2.39913 9.50684 2.31914 9.63092 2.38055 9.73475C2.44671 9.84659 2.52403 9.95367 2.61395 10.0533L2.61577 10.0556L2.61764 10.058L7.76576 15.7084C7.88822 15.8428 8.10677 15.7119 8.04606 15.5405L6.21745 10.3777Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M5.88351 8.25674C5.96782 8.25674 6.03855 8.19375 6.05043 8.11028C6.07268 7.95407 6.10079 7.80104 6.13956 7.65674L7.31405 3.22696C7.34209 3.12121 7.26236 3.01758 7.15296 3.01758H6.59207C5.91124 3.01758 5.2779 3.35424 4.89873 3.91591L2.43956 7.51591C2.32315 7.68621 2.23894 7.8694 2.18146 8.05864C2.1508 8.15963 2.23014 8.25674 2.33569 8.25674H5.88351Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M14.1127 9.50684C14.0283 9.50684 13.9574 9.57009 13.9457 9.65384C13.9098 9.912 13.8592 10.1596 13.7821 10.3777L11.9548 15.5368C11.894 15.7083 12.1127 15.8392 12.2351 15.7046L17.3821 10.0485C17.4711 9.9505 17.5483 9.84542 17.6146 9.7355C17.6772 9.63184 17.5973 9.50684 17.4762 9.50684H14.1127Z" fill="currentColor"/>
    </svg>
  );
}

function SalesRevenueIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M4.25884 13.3867C3.05967 13.3867 2.08301 14.3235 2.08301 15.4739C2.08301 16.6259 3.05967 17.5627 4.25884 17.5627C5.45884 17.5627 6.43551 16.6259 6.43551 15.4739C6.43551 14.3235 5.45884 13.3867 4.25884 13.3867Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M15.7411 3.25098C14.5411 3.25098 13.5645 4.18778 13.5645 5.33818V15.4742C13.5645 16.6262 14.5411 17.563 15.7411 17.563C16.9403 17.563 17.917 16.6262 17.917 15.4742V5.33818C17.917 4.18778 16.9403 3.25098 15.7411 3.25098Z" fill="currentColor"/>
      <path fillRule="evenodd" clipRule="evenodd" d="M9.84075 8.1626C8.64075 8.1626 7.66406 9.09942 7.66406 10.2506V15.4746C7.66406 16.6258 8.64075 17.5626 9.84075 17.5626C11.0399 17.5626 12.0166 16.6258 12.0166 15.4746V10.2506C12.0166 9.09942 11.0399 8.1626 9.84075 8.1626Z" fill="currentColor"/>
    </svg>
  );
}

function ProductMarketingIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M17.2915 9.13857L12.4673 7.58025L10.8582 2.70525C10.7357 2.33025 10.399 2.08775 10.0015 2.08691H10.0007C9.60315 2.08691 9.26648 2.32941 9.14232 2.70608L7.53402 7.58025L2.70568 9.13941C2.32485 9.26691 2.08068 9.60774 2.08402 10.0086C2.08735 10.4052 2.33402 10.7377 2.70902 10.8561L7.57819 12.4719L9.14315 17.2986C9.26648 17.6744 9.60315 17.9161 10.0007 17.9161H10.0015C10.399 17.9161 10.7357 17.6736 10.859 17.2969L12.4682 12.4227L17.289 10.8577C17.6673 10.7377 17.914 10.4052 17.9173 10.0086C17.9207 9.60774 17.6765 9.26691 17.2915 9.13857Z" fill="currentColor"/>
    </svg>
  );
}

function CustomerExperienceIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g clipPath="url(#ce-clip)">
        <path fillRule="evenodd" clipRule="evenodd" d="M15.6044 10.2568C14.6544 10.2568 13.7627 10.4485 13.0127 10.7735C15.6377 11.5318 17.496 13.3485 17.546 15.4735C18.9127 15.2985 20.3877 14.7818 20.3877 13.3735C20.3877 11.6818 18.196 10.2568 15.6044 10.2568Z" fill="currentColor"/>
        <path fillRule="evenodd" clipRule="evenodd" d="M15.579 9.05718H15.5957C17.3707 9.05718 18.8207 7.60715 18.8207 5.84048C18.8207 4.06548 17.3707 2.61548 15.5957 2.61548C15.2457 2.61548 14.9124 2.67381 14.5957 2.77381C15.1707 3.62381 15.504 4.64881 15.504 5.75715C15.5124 6.88215 15.1624 7.96548 14.504 8.86551C14.8457 8.99051 15.204 9.05718 15.579 9.05718Z" fill="currentColor"/>
        <path fillRule="evenodd" clipRule="evenodd" d="M7.39572 10.7654C6.64572 10.4487 5.75405 10.2571 4.81238 10.2571C2.22072 10.2571 0.0290527 11.6821 0.0290527 13.3737C0.0290527 14.7821 1.49572 15.2904 2.86238 15.4737C2.90405 13.3487 4.76238 11.5321 7.39572 10.7654Z" fill="currentColor"/>
        <path fillRule="evenodd" clipRule="evenodd" d="M4.81249 9.05718H4.83749C5.21249 9.05718 5.57083 8.99051 5.91249 8.86551C5.27916 7.99881 4.90416 6.92381 4.90416 5.75715C4.90416 4.64881 5.23749 3.62381 5.81249 2.77381C5.49583 2.67381 5.16249 2.61548 4.81249 2.61548C3.03749 2.61548 1.59583 4.06548 1.59583 5.84048C1.59583 7.60715 3.03749 9.05718 4.81249 9.05718Z" fill="currentColor"/>
        <path fillRule="evenodd" clipRule="evenodd" d="M10.2033 11.6211C6.90245 11.6211 4.11328 13.4178 4.11328 15.5444C4.11328 18.2944 8.6966 18.2944 10.2033 18.2944C12.8183 18.2944 16.2949 18.0111 16.2949 15.5619C16.2949 13.4253 13.5049 11.6211 10.2033 11.6211Z" fill="currentColor"/>
        <path fillRule="evenodd" clipRule="evenodd" d="M10.2048 9.81171H10.2323C11.3115 9.80838 12.3248 9.38421 13.0848 8.61838C13.8457 7.85258 14.2623 6.83674 14.2582 5.75924C14.2582 3.52341 12.4407 1.70508 10.2048 1.70508C7.96984 1.70508 6.15234 3.52341 6.15234 5.75924C6.15234 7.99341 7.96984 9.81171 10.2048 9.81171Z" fill="currentColor"/>
      </g>
      <defs>
        <clipPath id="ce-clip">
          <rect width="20" height="20" fill="white"/>
        </clipPath>
      </defs>
    </svg>
  );
}

/** Map icon key → React component */
const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  'grow-revenue': GrowRevenueIcon,
  'protect-retain': ProtectRetainIcon,
  'align-strategy': AlignStrategyIcon,
  'optimise-ops': OptimiseOpsIcon,
  'exec-leadership': ExecLeadershipIcon,
  'sales-revenue': SalesRevenueIcon,
  'product-marketing': ProductMarketingIcon,
  'customer-experience': CustomerExperienceIcon,
};

// ── Sidebar Components ──────────────────────────────────────────────────────

interface DiscoverSidebarProps {
  filters: DiscoverFilterState;
  onChange: (filters: DiscoverFilterState) => void;
}

function ParentHeader({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[11px] font-bold text-foreground uppercase tracking-wider px-1 mb-3">
      {children}
    </h3>
  );
}

function FilterButton({
  label,
  active,
  onClick,
  indent = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  indent?: boolean;
}) {
  // QA round 7 (revised) — unified sidebar submenu treatment across Apps /
  // Discover / Settings. Active + hover = #E1DBFF bg + #594CE8 ink; idle
  // ink is #676597 so the accent only lights up on engagement.
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center text-left py-1.5 rounded-md text-sm font-medium transition-colors duration-ds-md ease-ds-standard hover:bg-[#E1DBFF] hover:text-[#594CE8] ${
        indent ? 'px-4' : 'px-2'
      } ${active ? 'bg-[#E1DBFF] text-[#594CE8]' : 'text-[#676597]'}`}
    >
      {label}
    </button>
  );
}

function CollapsibleGroup({
  icon,
  label,
  items,
  selectedItem,
  onSelectGroup,
  onSelectItem,
  defaultOpen = false,
}: {
  icon: string;
  label: string;
  items: string[];
  selectedItem: string | null;
  onSelectGroup: () => void;
  onSelectItem: (item: string) => void;
  defaultOpen?: boolean;
}) {
  // Auto-open if any child is selected
  const hasActiveChild = selectedItem !== null && items.includes(selectedItem);
  const isGroupActive = selectedItem === label;
  const [open, setOpen] = useState(defaultOpen || hasActiveChild);

  const IconComponent = ICON_MAP[icon];

  return (
    <div>
      <div className="flex items-center gap-0.5">
        <button
          onClick={onSelectGroup}
          className={`group flex-1 flex items-center gap-2 text-left px-2 py-1.5 rounded-md text-sm font-medium transition-colors duration-ds-md ease-ds-standard hover:bg-[#E1DBFF] hover:text-[#594CE8] ${
            isGroupActive ? 'bg-[#E1DBFF] text-[#594CE8]' : 'text-[#676597]'
          }`}
        >
          {IconComponent && (
            <span
              className={`shrink-0 transition-colors duration-ds-md ease-ds-standard group-hover:text-[#594CE8] ${
                isGroupActive ? 'text-[#594CE8]' : 'text-[#676597]'
              }`}
            >
              <IconComponent className="h-[18px] w-[18px]" />
            </span>
          )}
          <span className="text-[13px]">{label}</span>
        </button>
        <button
          onClick={() => setOpen(o => !o)}
          className="p-1 rounded text-[#676597] hover:bg-[#E1DBFF] hover:text-[#594CE8] transition-colors duration-ds-md ease-ds-standard"
        >
          <ChevronDown className={`h-3 w-3 transition-transform duration-ds-md ease-ds-standard ${open ? '' : '-rotate-90'}`} />
        </button>
      </div>
      {/* DS §27.6 — silk-smooth accordion expansion via the modern
          `grid-template-rows: 0fr → 1fr` trick. Animating to an unknown
          content height is impossible with `height: auto`, but a grid
          row with `1fr` resolves to the natural content height and is
          fully animatable. The inner wrapper handles overflow clipping
          so the children fade-in cleanly behind the closing edge.
          Durations + easings come from the DS motion tokens so a global
          reduced-motion preference collapses the transition to 0ms. */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-ds-md ease-ds-standard ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">
          <div className="mt-0.5 space-y-0.5">
            {items.map(item => (
              <FilterButton
                key={item}
                label={item}
                active={selectedItem === item}
                onClick={() => onSelectItem(item)}
                indent
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DiscoverSidebar({ filters, onChange }: DiscoverSidebarProps) {
  const set = (partial: Partial<DiscoverFilterState>) =>
    onChange({ ...filters, ...partial });

  const toggleIntent = (value: string) => {
    set({ intent: filters.intent === value ? null : value });
  };

  const toggleRole = (value: string) => {
    set({ role: filters.role === value ? null : value });
  };

  const toggleCollection = (value: string) => {
    set({ collection: filters.collection === value ? null : value });
  };

  return (
    <aside className="w-full md:w-56 shrink-0 space-y-6">
      {/* Collection: curated GTM playbooks. Sits at the top so the
          AI-Native GTM Playbooks set the PRD introduces is one click away
          regardless of which intent/role the user is exploring. */}
      <div className="space-y-1.5">
        <ParentHeader>Collection</ParentHeader>
        {COLLECTION_ITEMS.map(item => (
          <FilterButton
            key={item.value}
            label={item.label}
            active={filters.collection === item.value}
            onClick={() => toggleCollection(item.value)}
          />
        ))}
      </div>

      {/* Intent: What do you want to do? */}
      <div className="space-y-1.5">
        <ParentHeader>What do you want to do?</ParentHeader>
        {INTENT_GROUPS.map(group => (
          <CollapsibleGroup
            key={group.label}
            icon={group.icon}
            label={group.label}
            items={group.items}
            selectedItem={filters.intent}
            onSelectGroup={() => toggleIntent(group.label)}
            onSelectItem={item => toggleIntent(item)}
          />
        ))}
      </div>

      {/* Role: What role do you do? */}
      <div className="space-y-1.5">
        <ParentHeader>What role do you do?</ParentHeader>
        {ROLE_GROUPS.map(group => (
          <CollapsibleGroup
            key={group.label}
            icon={group.icon}
            label={group.label}
            items={group.items}
            selectedItem={filters.role}
            onSelectGroup={() => toggleRole(group.label)}
            onSelectItem={item => toggleRole(item)}
          />
        ))}
      </div>

      {/* Clear all */}
      {hasActiveFilters(filters) && (
        <button
          onClick={() => onChange(EMPTY_FILTERS)}
          className="flex items-center gap-1 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3 w-3" />
          Clear all filters
        </button>
      )}
    </aside>
  );
}
