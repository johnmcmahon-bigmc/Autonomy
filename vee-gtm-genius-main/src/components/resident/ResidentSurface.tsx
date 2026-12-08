/**
 * Resident Experience — full-screen shell.
 * Brand-themed surface with a secure header, centred scrolling thread, sticky
 * action tray and composer.
 */
import { type ReactNode, type CSSProperties, useEffect, useRef } from 'react';
import { ChevronLeft, Lock } from '@/components/icons/ds';
import { civicTheme, type ResidentTheme } from './theme';
import { ResidentThemeProvider } from './ThemeContext';
import { Composer } from './primitives';
import { VerifiedServiceBadge } from './BrandMarks';
import { themeToCssVars, useResidentAppearanceValue, ResidentAvatarContext } from './appearance';
import './ResidentSurface.css';

export function ResidentSurface({
  serviceName,
  caseReference,
  online,
  theme = civicTheme,
  onBack,
  brandMark,
  headerActions,
  onRestart,
  actions,
  children,
  composerValue,
  onComposerChange,
  onSend,
  onAttach,
  composerDisabled = false,
  hideComposer = false,
  autoScrollKey,
}: {
  serviceName: string;
  caseReference?: string;
  online?: boolean;
  theme?: ResidentTheme;
  onBack?: () => void;
  brandMark?: ReactNode;
  headerActions?: ReactNode;
  onRestart?: () => void;
  actions?: ReactNode;
  children: ReactNode;
  composerValue: string;
  onComposerChange: (v: string) => void;
  onSend?: () => void;
  onAttach?: (file: File) => void;
  composerDisabled?: boolean;
  hideComposer?: boolean;
  autoScrollKey?: unknown;
}) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const appearance = useResidentAppearanceValue();
  const customCss = appearance.css;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [autoScrollKey]);

  // Point the favicon / home-screen icon at the branded mark while a resident
  // surface is mounted, restoring it on unmount.
  useEffect(() => {
    if (!appearance.messageIconUrl) return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link');
    const previous = link.href;
    const existed = link.parentNode != null;
    link.rel = 'icon';
    link.href = appearance.messageIconUrl;
    if (!existed) document.head.appendChild(link);
    const apple = document.createElement('link');
    apple.rel = 'apple-touch-icon';
    apple.href = appearance.messageIconUrl;
    document.head.appendChild(apple);
    return () => {
      if (existed && previous) link.href = previous;
      else if (!existed) link.remove();
      apple.remove();
    };
  }, [appearance.messageIconUrl]);


  const rootStyle = {
    ...themeToCssVars(theme),
    background: 'radial-gradient(circle at 50% -10%, rgba(214,244,225,.72), transparent 34%), var(--r-surface)',
  } as CSSProperties;

  // Header identity is appearance-driven: the org logo, org name, service name
  // and a verified badge. Falls back to the plain service name when no logo is
  // configured. The `brandMark` prop is a legacy override, honoured if given.
  const headerLogo = brandMark ?? (appearance.headerLogoUrl ? (
    <img
      src={appearance.headerLogoUrl}
      alt=""
      aria-hidden="true"
      className="shrink-0 object-contain"
      style={{ maxWidth: 100, maxHeight: 36, width: 'auto', height: 'auto' }}
    />
  ) : null);

  const statusRow = (
    <div className="mt-0.5 flex items-center gap-1.5 sm:absolute sm:right-5 sm:top-4 sm:mt-0">
      {online && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.success }} />}
      {onRestart ? (
        <button
          type="button"
          onClick={onRestart}
          title="Restart demo"
          aria-label="Restart demo"
          className="text-[12px] hover:underline focus:outline-none focus-visible:underline"
          style={{ color: theme.onSurfaceMuted }}
        >
          {online ? 'Online' : 'Secure, confidential support'}
        </button>
      ) : (
        <p className="text-[12px]" style={{ color: theme.onSurfaceMuted }}>{online ? 'Online' : 'Secure, confidential support'}</p>
      )}
    </div>
  );

  return (
    <ResidentThemeProvider theme={theme}>
      <ResidentAvatarContext.Provider value={appearance.messageIconUrl || undefined}>
      {customCss && <style dangerouslySetInnerHTML={{ __html: customCss }} />}
      <div className="resident-root fixed inset-0 flex flex-col" style={rootStyle}>
        <header className="resident-header shrink-0 px-2 pt-2 sm:px-4 sm:pt-3">
          <div
            className="resident-header-card mx-auto flex w-full max-w-6xl items-center gap-3 rounded-2xl px-3 py-3 sm:relative sm:px-5"
            style={{
              border: `1px solid ${theme.hairline}`,
              backgroundColor: 'rgba(255, 255, 255, 0.24)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            {onBack && (
              <button type="button" onClick={onBack} aria-label="Back" className="resident-icon-green -ml-1 shrink-0 rounded-full p-1.5" style={{ color: theme.success }}>
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            {headerLogo}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                {appearance.organisationName && (
                  <>
                    <span className="truncate text-[15px] font-bold tracking-[-0.02em] sm:text-base" style={{ color: theme.onSurface }}>{appearance.organisationName}</span>
                    <span className="hidden h-6 w-px sm:block" style={{ backgroundColor: theme.hairline }} aria-hidden="true" />
                  </>
                )}
                <p className="truncate text-[15px] font-bold sm:text-base" style={{ color: theme.onSurface }}>{serviceName}</p>
                <VerifiedServiceBadge label={appearance.verifiedLabel} />
              </div>
              {statusRow}
            </div>
            {caseReference && <span className="shrink-0 text-[11px] font-mono sm:text-[12px]" style={{ color: theme.onSurfaceMuted }}>Ref {caseReference}</span>}
            {headerActions}
          </div>
        </header>


        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-3xl space-y-3 px-3 py-5 sm:px-5 sm:py-6">{children}</div>
        </div>

        <footer className="resident-composer resident-footer-surface shrink-0" style={{ borderTop: `1px solid ${theme.hairline}` }}>
          <div className="mx-auto w-full max-w-3xl px-3 pb-2 pt-2 sm:px-5">
            {actions && !composerDisabled && <div className="resident-action-tray mb-2 max-h-32 overflow-y-auto rounded-2xl bg-white/75 p-1 sm:max-h-none">{actions}</div>}
            {!hideComposer && (
              <Composer
                value={composerValue}
                onChange={onComposerChange}
                onSend={onSend}
                onAttach={onAttach}
                disabled={composerDisabled}
                placeholder={`Ask ${serviceName}…`}
              />
            )}
            <div className="mt-2 flex items-center justify-center gap-1.5 pb-1">
              <span className="resident-icon-green"><Lock className="h-3 w-3" style={{ color: theme.success }} /></span>
              <span className="text-[11px]" style={{ color: theme.onSurfaceMuted }}>Your conversations are secure and confidential.</span>
            </div>
          </div>
        </footer>
      </div>
      </ResidentAvatarContext.Provider>
    </ResidentThemeProvider>
  );
}
