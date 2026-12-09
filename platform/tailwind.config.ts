import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
	extend: {
		colors: {
			border: 'hsl(var(--border))',
			input: 'hsl(var(--input))',
			ring: 'hsl(var(--ring))',
			background: 'hsl(var(--background))',
			foreground: 'hsl(var(--foreground))',
			primary: {
				DEFAULT: 'hsl(var(--primary))',
				foreground: 'hsl(var(--primary-foreground))'
			},
			secondary: {
				DEFAULT: 'hsl(var(--secondary))',
				foreground: 'hsl(var(--secondary-foreground))'
			},
			destructive: {
				DEFAULT: 'hsl(var(--destructive))',
				foreground: 'hsl(var(--destructive-foreground))'
			},
			muted: {
				DEFAULT: 'hsl(var(--muted))',
				foreground: 'hsl(var(--muted-foreground))'
			},
			accent: {
				DEFAULT: 'hsl(var(--accent))',
				foreground: 'hsl(var(--accent-foreground))'
			},
			popover: {
				DEFAULT: 'hsl(var(--popover))',
				foreground: 'hsl(var(--popover-foreground))'
			},
			card: {
				DEFAULT: 'hsl(var(--card))',
				foreground: 'hsl(var(--card-foreground))'
			},
			sidebar: {
				DEFAULT: 'hsl(var(--sidebar-background))',
				foreground: 'hsl(var(--sidebar-foreground))',
				primary: 'hsl(var(--sidebar-primary))',
				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
				accent: 'hsl(var(--sidebar-accent))',
				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
				border: 'hsl(var(--sidebar-border))',
				ring: 'hsl(var(--sidebar-ring))'
			},
			// ── Made Tech green (mt) — Public Services surfaces (Design PRD V0) ──
			// One brand green + neutrals + reserved status. PS pages use these
			// tokens instead of raw hex so colour stays consistent and enforceable.
			// Anchored on the existing PS green (#0F766E) so nothing shifts visually;
			// swap the ramp here to retarget the exact brand hex in one place.
			mt: {
				50:  '#ECF6F4',
				100: '#D2ECE7',
				200: '#A8DAD0',
				300: '#73C2B4',
				400: '#3DA595',
				500: '#128577',
				600: '#0F766E', // primary accent (matches current)
				700: '#0B5F58',
				800: '#065F46', // strong accent / active text
				900: '#0A3D34',
				accent:          '#0F766E',
				'accent-strong': '#065F46',
				'accent-fg':     '#F8F8FF', // text/icon on accent (never pure white)
				ink:             '#16241F', // near-black, green-tinted
				'ink-muted':     '#5A6B66',
				'ink-subtle':    '#8A9A95',
				surface:         '#FFFFFF',
				'surface-sunken':'#F4F8F7',
				border:          '#E3ECEA',
				warn:            '#B45309',
				critical:        '#B91C1C',
				info:            '#0D4BA8',
			},
			// ── Corporate palette (single source of truth, mirrors index.css) ──
			corp: {
				black:           'hsl(var(--corp-black))',
				accent:          'hsl(var(--corp-accent))',
				'violet-black':  'hsl(var(--corp-violet-black))',
				'violet-dark':   'hsl(var(--corp-violet-dark))',
				'violet-dark3':  'hsl(var(--corp-violet-dark3))',
				'violet-gray':   'hsl(var(--corp-violet-gray))',
				'violet-gray2':  'hsl(var(--corp-violet-gray2))',
				'violet-light':  'hsl(var(--corp-violet-light))',
				'violet-white2': 'hsl(var(--corp-violet-white2))',
				'violet-white':  'hsl(var(--corp-violet-white))',
				blu:             'hsl(var(--corp-blu))',
				'light-blu':     'hsl(var(--corp-light-blu))',
			},
			health: {
				'low-1':  'hsl(var(--health-low-1))',
				'low-2':  'hsl(var(--health-low-2))',
				'mid-1':  'hsl(var(--health-mid-1))',
				'mid-2':  'hsl(var(--health-mid-2))',
				'mid-3':  'hsl(var(--health-mid-3))',
				'high-1': 'hsl(var(--health-high-1))',
				'high-2': 'hsl(var(--health-high-2))',
				'high-3': 'hsl(var(--health-high-3))',
				'max-1':  'hsl(var(--health-max-1))',
				'max-2':  'hsl(var(--health-max-2))',
			},
		},
		fontFamily: {
			// Design System §1 — canonical app font. `font-sans` now resolves
			// to Plus Jakarta Sans so every surface inherits it without a
			// per-component `font-jakarta` class.
			sans:      ['"Plus Jakarta Sans"', 'sans-serif'],
			'gilda':   ['"Gilda Display"', 'serif'],
			'noto':    ['"Noto Serif"', 'serif'],
			'jakarta': ['"Plus Jakarta Sans"', 'sans-serif'],
			'poppins': ['"Poppins"', 'sans-serif'],
			'urbanist':['"Urbanist"', 'sans-serif'],
		},
			borderRadius: {
				// Existing shadcn aliases — preserved so current code keeps
				// working. Phase C migrates pages onto the `ds-*` ladder.
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)',
				// Design System §3 — canonical radii ladder. Prefer these
				// named aliases over arbitrary `rounded-[16px]` values so a
				// future ladder change (e.g. bumping 16 → 18) is one edit.
				'ds-4':  '4px',
				'ds-8':  '8px',
				'ds-10': '10px',
				'ds-12': '12px',
				'ds-16': '16px',
				'ds-20': '20px',
				'ds-24': '24px',
				'ds-40': '40px',
			},
			boxShadow: {
				// Design System §3 — canonical card shadows. Map to the CSS
				// vars so dark-mode inherits the heavier shadow automatically.
				card:      'var(--card-shadow)',
				'card-lg': 'var(--card-shadow-lg)',
			},
			// Design System §27.1 — motion duration ladder. Read from the
			// CSS vars in src/index.css so the reduced-motion media query
			// can collapse every duration to 0 with one override.
			transitionDuration: {
				'ds-0':  '0ms',
				'ds-xs': 'var(--motion-duration-xs)',
				'ds-sm': 'var(--motion-duration-sm)',
				'ds-md': 'var(--motion-duration-md)',
				'ds-lg': 'var(--motion-duration-lg)',
				'ds-xl': 'var(--motion-duration-xl)',
			},
			// Design System §27.2 — easing tokens.
			transitionTimingFunction: {
				'ds-standard':  'var(--motion-ease-standard)',
				'ds-enter':     'var(--motion-ease-enter)',
				'ds-exit':      'var(--motion-ease-exit)',
				'ds-emphasize': 'var(--motion-ease-emphasize)',
			},
			keyframes: {
				// DS §27.6 — Accordion. Height + opacity animate together so
				// the body doesn't snap in at the end of the height sweep.
				// Opacity uses a shorter portion of the curve (0 → 60% of
				// the run) to avoid a long fade tail after the panel has
				// finished expanding.
				'accordion-down': {
					from: { height: '0', opacity: '0' },
					'60%': { opacity: '1' },
					to:   { height: 'var(--radix-accordion-content-height)', opacity: '1' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)', opacity: '1' },
					'40%': { opacity: '0' },
					to:   { height: '0', opacity: '0' }
				},
				// DS §27.5 — page enter. CSS-animation route (not
				// framer-motion) so no inline transform is left on the
				// element after the keyframes finish — fixed-position
				// overlays inside the page body keep their viewport
				// containing block.
				// Ramped to a Keynote-style "settle into focus" reveal: scale + blur
				// fade + lift, with the opacity floor reaching 1 by 70% so most of
				// the remaining motion happens against a fully-opaque page.
				'page-enter': {
					from: { opacity: '0', transform: 'scale(1.02) translateY(12px)', filter: 'blur(6px)' },
					'70%': { opacity: '1', filter: 'blur(0)' },
					to:   { opacity: '1', transform: 'scale(1) translateY(0)', filter: 'blur(0)' }
				},
				// DS §27.5b — sibling-route fade. Used when a parent layout
				// stays mounted (e.g. GTM HQ tabs) and only the inner content
				// swaps. Opacity + 4 px lift; short enough to feel instant.
				'gtm-fade': {
					from: { opacity: '0', transform: 'translateY(4px)' },
					to:   { opacity: '1', transform: 'translateY(0)' }
				},
				// DS §5.2 — segmented tab active chip: a quick horizontal
				// stretch then bouncy settle, evoking a soft elastic snap
				// when the user moves between options.
				'tab-bounce': {
					'0%':   { transform: 'scale(1, 1)' },
					'40%':  { transform: 'scale(1.08, 0.92)' },
					'70%':  { transform: 'scale(0.97, 1.03)' },
					'100%': { transform: 'scale(1, 1)' }
				},
				// Agentic tool execution — left-to-right wiping shimmer
				// over the active tool chip, signalling live querying.
				'tool-wipe': {
					'0%':   { transform: 'translateX(-120%)' },
					'100%': { transform: 'translateX(220%)' }
				},
				// Gentle breathing scale on the active tool icon.
				'tool-breathe': {
					'0%, 100%': { transform: 'scale(0.95)' },
					'50%':      { transform: 'scale(1.05)' }
				},
				// Spring-style expand for the resolved reasoning pill.
				'pill-spring': {
					'0%':   { transform: 'scaleY(0.6)', opacity: '0' },
					'60%':  { transform: 'scaleY(1.04)', opacity: '1' },
					'100%': { transform: 'scaleY(1)', opacity: '1' }
				},
				// Soft fade-up for word-group chunks during typed output.
				'chunk-in': {
					'0%':   { opacity: '0', transform: 'translateY(2px)' },
					'100%': { opacity: '1', transform: 'translateY(0)' }
				}
			},
			animation: {
				// DS §27.6 — accordion: md duration, standard easing. Durations
				// read from CSS vars so reduced-motion collapses them to 0.
				'accordion-down': 'accordion-down var(--motion-duration-md) var(--motion-ease-standard)',
				'accordion-up':   'accordion-up var(--motion-duration-md) var(--motion-ease-standard)',
				// DS §27.5 — page enter. `animation-fill-mode` defaults to
				// `none`, so after the run the transform reverts to no
				// value (not `translateY(0)`) and stops creating a
				// containing block.
				'page-enter':     'page-enter var(--motion-duration-lg) var(--motion-ease-enter)',
				// DS §27.5b — short opacity+lift for sibling-route swaps.
				'gtm-fade':       'gtm-fade 180ms var(--motion-ease-standard)',
				// DS §5.2 — segmented tab pop on activation.
				'tab-bounce':     'tab-bounce 420ms cubic-bezier(0.34, 1.56, 0.64, 1)'
			}
		}
	},
	plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
