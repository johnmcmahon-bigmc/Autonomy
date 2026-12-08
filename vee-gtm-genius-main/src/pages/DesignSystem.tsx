import React, { useState } from 'react';
import { MessageSquare, Plus, MoreHorizontal, Play, ChevronDown, Send, Bell, Database, AlertTriangle, Info, XCircle, Circle, Cpu, Globe, Search, Copy, Trash2, X, ChevronRight } from "@/components/icons/ds";
import { Sun, Moon, Type, Palette, MousePointer2, Settings, TrendingUp, Zap, GitMerge, Menu, Box, CheckCircle2, Sparkles, PanelRight, Heart, Blocks, Layers, CopyPlus } from "lucide-react";
import { usePageHeader } from '@/components/ui/page-header';
import SEO from '@/components/SEO';

// ---------------------------------------------------------------------------
// Custom Send Icon
// ---------------------------------------------------------------------------
const CustomSendIcon = ({ className }: { className?: string }) => (
  <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.07 8.50989L9.51002 4.22989C3.76002 1.34989 1.40002 3.70989 4.28002 9.45989L5.15002 11.1999C5.40002 11.7099 5.40002 12.2999 5.15002 12.8099L4.28002 14.5399C1.40002 20.2899 3.75002 22.6499 9.51002 19.7699L18.07 15.4899C21.91 13.5699 21.91 10.4299 18.07 8.50989ZM14.84 12.7499H9.44002C9.03002 12.7499 8.69002 12.4099 8.69002 11.9999C8.69002 11.5899 9.03002 11.2499 9.44002 11.2499H14.84C15.25 11.2499 15.59 11.5899 15.59 11.9999C15.59 12.4099 15.25 12.7499 14.84 12.7499Z" fill="currentColor"/>
  </svg>
);

// ---------------------------------------------------------------------------
// Utility Components
// ---------------------------------------------------------------------------
type NavItemProps = {
  icon: React.ComponentType<any>;
  label: string;
  active: boolean;
  onClick: () => void;
};

const NavItem = ({ icon: Icon, label, active, onClick }: NavItemProps) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-[12px] transition-colors text-[14px] font-[600]
      ${active
        ? 'bg-[#F5F3FF] dark:bg-[#1A1835] text-[#594CE8] dark:text-[#E1DBFF]'
        : 'text-[#676597] dark:text-[#918EB1] hover:bg-white dark:hover:bg-[#1A1835]/50 hover:text-[#10141A] dark:hover:text-[#F8F8FF]'
      }`}
  >
    <Icon size={18} strokeWidth={active ? 2.5 : 2} />
    <span>{label}</span>
  </button>
);

const SectionHeader = ({ title, desc }: { title: string; desc: string }) => (
  <div className="border-b border-[#E1DBFF] dark:border-[#323052] pb-6 mb-8">
    <h2 className="text-[32px] font-[800] tracking-tight mb-2">{title}</h2>
    <p className="text-[16px] text-[#676597] dark:text-[#C7C7DF] font-[500]">{desc}</p>
  </div>
);

const TypoRow = ({ label, specs, children }: { label: string; specs: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end border-b border-[#F5F3FF] dark:border-[#323052]/50 pb-8 last:border-0 last:pb-0">
    <div className="md:col-span-1">
      <p className="text-[14px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">{label}</p>
      <p className="text-[12px] font-[500] text-[#676597] dark:text-[#918EB1]">{specs}</p>
    </div>
    <div className="md:col-span-3 text-[#10141A] dark:text-[#F8F8FF]">
      {children}
    </div>
  </div>
);

const ColorSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-4">
    <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597]">{title}</h4>
    <div className="space-y-3">
      {children}
    </div>
  </div>
);

const ColorSwatch = ({ name, hex, bgClass, textClass, border = false }: { name: string; hex: string; bgClass: string; textClass: string; border?: boolean }) => (
  <div className={`h-14 rounded-[8px] flex items-center justify-between px-4 ${bgClass} ${textClass} ${border ? 'border border-[#E1DBFF] dark:border-[#323052] shadow-sm' : ''}`}>
    <span className="font-[600] text-[14px]">{name}</span>
    <span className="font-[700] text-[12px] opacity-80 uppercase tracking-wider">{hex}</span>
  </div>
);

const TokenTable = ({ title, headers, rows }: { title: string; headers: string[]; rows: React.ReactNode[][] }) => (
  <div className="mb-10 overflow-hidden bg-white dark:bg-[#14171E] rounded-[16px] shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow">
    <div className="px-6 py-4 border-b border-[#E1DBFF] dark:border-[#323052] bg-[#F8F8FF] dark:bg-[#10141A]">
      <h4 className="text-[13px] font-[800] text-[#10141A] dark:text-[#F8F8FF] uppercase tracking-[0.1em]">{title}</h4>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E1DBFF] dark:border-[#323052]/50">
            {headers.map(h => <th key={h} className="px-6 py-4 text-[11px] font-[800] uppercase tracking-widest text-[#676597]">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F5F3FF] dark:divide-[#323052]/50">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-[#F5F3FF]/50 dark:hover:bg-[#1A1835]/50 transition-colors">
              {row.map((cell, j) => (
                <td key={j} className="px-6 py-5 text-[13px] font-[500] text-[#10141A] dark:text-[#C7C7DF] align-middle leading-relaxed">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Code tag helper
// ---------------------------------------------------------------------------
const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="px-1.5 py-0.5 bg-[#F5F3FF] dark:bg-[#323052] rounded border border-[#E1DBFF] dark:border-[#46446C] font-mono text-[12px] text-[#594CE8] dark:text-[#E1DBFF]">
    {children}
  </code>
);

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function DesignSystem() {
  usePageHeader('Design System', 'VDS Engine — Canonical design reference');
  const [activeTab, setActiveTab] = useState('tokens');
  const [toggleState, setToggleState] = useState(true);
  const [chatValue, setChatValue] = useState('');

  return (
    <div className="flex gap-0 min-h-[calc(100vh-4rem)] -m-6">
      <SEO title="Design System" description="Vee Design System reference — colours, typography, tokens, and component patterns." />

      {/* Internal Sidebar Navigation */}
      <aside className="w-64 shrink-0 bg-white/80 dark:bg-[#14171E]/80 backdrop-blur-md border-r border-[#E1DBFF] dark:border-[#323052] flex flex-col overflow-hidden sticky top-0 h-[calc(100vh-4rem)]">
        <div className="p-6 pt-8 border-b border-[#E1DBFF]/50 dark:border-[#323052]/50 flex items-center space-x-2">
          <svg width="24" height="24" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 35L5 10H35L20 35Z" className="fill-[#10141A] dark:fill-white" />
            <path d="M20 35L5 10H20V35Z" fill="#C7C7DF" />
            <path d="M12.5 22.5L5 10H20L12.5 22.5Z" fill="#594CE8" />
            <path d="M27.5 22.5L35 10H20L27.5 22.5Z" fill="#323052" />
          </svg>
          <span className="text-lg font-bold tracking-tight">VDS Engine</span>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#E1DBFF] dark:[&::-webkit-scrollbar-thumb]:bg-[#323052] [&::-webkit-scrollbar-thumb]:rounded-full">
          <p className="px-3 py-2 text-[11px] font-[800] uppercase tracking-[0.1em] text-[#676597] mb-2">Foundation</p>
          <NavItem icon={Type} label="Typography" active={activeTab === 'typography'} onClick={() => setActiveTab('typography')} />
          <NavItem icon={Palette} label="Colours" active={activeTab === 'colors'} onClick={() => setActiveTab('colors')} />
          <NavItem icon={Blocks} label="Design Tokens" active={activeTab === 'tokens'} onClick={() => setActiveTab('tokens')} />

          <p className="px-3 py-2 text-[11px] font-[800] uppercase tracking-[0.1em] text-[#676597] mt-6 mb-2">Core UI</p>
          <NavItem icon={MousePointer2} label="Buttons & Toggles" active={activeTab === 'buttons'} onClick={() => setActiveTab('buttons')} />
          <NavItem icon={Menu} label="Menus & Segments" active={activeTab === 'menus'} onClick={() => setActiveTab('menus')} />
          <NavItem icon={Box} label="Surfaces & Cards" active={activeTab === 'cards'} onClick={() => setActiveTab('cards')} />
          <NavItem icon={Bell} label="Alerts & Toasts" active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} />
          <NavItem icon={CheckCircle2} label="Selection Cards" active={activeTab === 'radiocards'} onClick={() => setActiveTab('radiocards')} />
          <NavItem icon={PanelRight} label="Modals & Panels" active={activeTab === 'modals'} onClick={() => setActiveTab('modals')} />

          <p className="px-3 py-2 text-[11px] font-[800] uppercase tracking-[0.1em] text-[#676597] mt-6 mb-2">Agentic</p>
          <NavItem icon={Database} label="Data Variables" active={activeTab === 'variables'} onClick={() => setActiveTab('variables')} />
          <NavItem icon={GitMerge} label="Agent Nodes" active={activeTab === 'nodes'} onClick={() => setActiveTab('nodes')} />
          <NavItem icon={MessageSquare} label="Chat Flow" active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} />
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-8 md:p-12 lg:p-16 pb-32 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#E1DBFF] dark:[&::-webkit-scrollbar-thumb]:bg-[#323052] [&::-webkit-scrollbar-thumb]:rounded-full">
        <div className="max-w-5xl mx-auto">

          {/* TYPOGRAPHY */}
          {activeTab === 'typography' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Typography Hierarchy" desc="Plus Jakarta Sans. Mathematically scaled for enterprise interfaces." />
              <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-8 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow">
                <div className="space-y-10">
                  <TypoRow label="H1 (Hero)" specs="60px / Weight 800">
                    <h1 className="text-[60px] font-[800] leading-[1.1] tracking-tight">Agentic Workflows.</h1>
                  </TypoRow>
                  <TypoRow label="H2 (Page Section)" specs="40px / Weight 800">
                    <h2 className="text-[40px] font-[800] leading-[1.2] tracking-tight">Pricing Built for Outcomes</h2>
                  </TypoRow>
                  <TypoRow label="H3 (Card Title)" specs="22px / Weight 600">
                    <h3 className="text-[22px] font-[600] leading-[1.3] tracking-tight">The Product Strategy Engine</h3>
                  </TypoRow>
                  <TypoRow label="H4 (Sub Header)" specs="16px / Weight 600">
                    <h4 className="text-[16px] font-[600] leading-[1.4]">Sales Manager Briefing</h4>
                  </TypoRow>
                  <TypoRow label="Body (p, span)" specs="14px / Weight 500">
                    <p className="text-[14px] font-[500] leading-[1.5] text-[#676597] dark:text-[#C7C7DF] max-w-xl">
                      Validate feature-market fit, centralise customer feedback, and sync technical roadmaps with revenue goals autonomously.
                    </p>
                  </TypoRow>
                  <TypoRow label="System Eyebrow" specs="12px / Weight 700 / Uppercase">
                    <span className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#594CE8]">Discover By Function</span>
                  </TypoRow>
                </div>
              </div>
            </div>
          )}

          {/* COLOURS */}
          {activeTab === 'colors' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Semantic Palettes" desc="Strict tokenization for Light and Dark environments." />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <ColorSection title="Primary Brand & Accents">
                  <ColorSwatch name="Accent" hex="#594CE8" bgClass="bg-[#594CE8]" textClass="text-[#F8F8FF]" />
                  <ColorSwatch name="Violete" hex="#E1DBFF" bgClass="bg-[#E1DBFF]" textClass="text-[#323052]" />
                  <ColorSwatch name="Blu" hex="#0D4BA8" bgClass="bg-[#0D4BA8]" textClass="text-[#F8F8FF]" />
                  <ColorSwatch name="Light Blu" hex="#ECF5FF" bgClass="bg-[#ECF5FF]" textClass="text-[#0D4BA8]" />
                </ColorSection>
                <ColorSection title="Backgrounds & Surfaces">
                  <ColorSwatch name="Black (Dark Base)" hex="#10141A" bgClass="bg-[#10141A]" textClass="text-[#F8F8FF]" border />
                  <ColorSwatch name="Violete Black (Dark Surface)" hex="#323052" bgClass="bg-[#323052]" textClass="text-[#F8F8FF]" border />
                  <ColorSwatch name="Violete White (Light Base)" hex="#F8F8FF" bgClass="bg-[#F8F8FF]" textClass="text-[#10141A]" border />
                  <ColorSwatch name="Violete White 2 (Light Surface)" hex="#F5F3FF" bgClass="bg-[#F5F3FF]" textClass="text-[#10141A]" border />
                </ColorSection>
                <ColorSection title="Typography & Neutrals">
                  <ColorSwatch name="Violete Dark" hex="#46446C" bgClass="bg-[#46446C]" textClass="text-[#F8F8FF]" />
                  <ColorSwatch name="Violete Dark3" hex="#676597" bgClass="bg-[#676597]" textClass="text-[#F8F8FF]" />
                  <ColorSwatch name="Violete Gray 2" hex="#918EB1" bgClass="bg-[#918EB1]" textClass="text-[#F8F8FF]" />
                  <ColorSwatch name="Violete Gray" hex="#C7C7DF" bgClass="bg-[#C7C7DF]" textClass="text-[#10141A]" />
                  <ColorSwatch name="Violete Light" hex="#E1DBFF" bgClass="bg-[#E1DBFF]" textClass="text-[#323052]" />
                </ColorSection>
                <ColorSection title="Semantic Gradients">
                  <div className="h-14 rounded-[8px] bg-gradient-to-r from-[#C91E1C] to-[#F4AA50] flex items-center px-4 font-[600] text-[14px] text-[#F8F8FF] shadow-[var(--card-shadow)]">Critical (0-25)</div>
                  <div className="h-14 rounded-[8px] bg-gradient-to-r from-[#F09C4B] via-[#F2D86E] to-[#8ADE63] flex items-center px-4 font-[600] text-[14px] text-[#10141A] shadow-[var(--card-shadow)]">Warning (25-50)</div>
                  <div className="h-14 rounded-[8px] bg-gradient-to-r from-[#CEDC66] via-[#9FDC66] to-[#53C59D] flex items-center px-4 font-[600] text-[14px] text-[#10141A] shadow-[var(--card-shadow)]">Good (50-75)</div>
                  <div className="h-14 rounded-[8px] bg-gradient-to-r from-[#41E0A1] to-[#73CE86] flex items-center px-4 font-[600] text-[14px] text-[#10141A] shadow-[var(--card-shadow)]">Excellent (75-100)</div>
                </ColorSection>
              </div>
            </div>
          )}

          {/* DESIGN TOKENS */}
          {activeTab === 'tokens' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Design Tokens & Artifacts" desc="Core mathematical scales for shadows, border radiuses, and interactive behaviours to prevent 'vibecoding'." />

              <TokenTable
                title="Elevation & Shadows"
                headers={['Token Name', 'Light Mode', 'Dark Mode', 'Application']}
                rows={[
                  [
                    <code className="text-[#594CE8] font-[800]">--card-shadow</code>,
                    <span className="font-mono text-[11px]">0 1px 3px rgba(0,0,0,0.04)<br/>0 1px 2px -1px rgba(0,0,0,0.04)</span>,
                    <span className="font-mono text-[11px]">0 1px 3px rgba(0,0,0,0.4)<br/>0 1px 2px -1px rgba(0,0,0,0.4)</span>,
                    "Standard cards, secondary buttons, floating inputs, unselected radio cards."
                  ],
                  [
                    <code className="text-[#594CE8] font-[800]">--card-shadow-lg</code>,
                    <span className="font-mono text-[11px]">0 4px 6px -1px rgba(0,0,0,0.05)<br/>0 2px 4px -2px rgba(0,0,0,0.05)</span>,
                    <span className="font-mono text-[11px]">0 4px 6px -1px rgba(0,0,0,0.5)<br/>0 2px 4px -2px rgba(0,0,0,0.5)</span>,
                    "Level 2 surfaces: Modals, popovers, context menus, and floating toasts."
                  ]
                ]}
              />

              <TokenTable
                title="Border Radii"
                headers={['Value (Tailwind)', 'Pixels', 'Application']}
                rows={[
                  [<Code>rounded-full</Code>, "9999px", "Primary action buttons, omnibar chat input, notification badges."],
                  [<Code>rounded-[40px]</Code>, "40px", "Global floating sidebar container."],
                  [<Code>rounded-[24px]</Code>, "24px", "Central prompt modals, large dialogs, logic flow nodes."],
                  [<Code>rounded-[16px]</Code>, "16px", "Standard metrics cards, banners, radio selection cards, inner popovers."],
                  [<Code>rounded-[12px]</Code>, "12px", "Floating toasts, grouped input containers, context menus."],
                  [<Code>rounded-[8px]</Code>, "8px", "Inner dropdown items, small tags, variable injection pills."]
                ]}
              />

              <TokenTable
                title="Interactive Behaviours"
                headers={['State', 'CSS Property', 'Description']}
                rows={[
                  [<span className="font-[700]">Active Focus</span>, <Code>ring-1 ring-[#594CE8]</Code>, "Strict 1px solid ring on active inputs and selection cards. Prevents layout shift. Do not use offset rings."],
                  [<span className="font-[700]">Hover (Primary)</span>, <Code>bg-[#4D41C9]</Code>, "Deepen primary accent button colour slightly. No scaling or bouncing animations."],
                  [<span className="font-[700]">Hover (Ghost)</span>, <Code>bg-[#F5F3FF] / bg-[#323052]</Code>, "Apply soft background fill to list items and ghost buttons to indicate interaction."],
                  [<span className="font-[700]">State Transitions</span>, <Code>duration-300 / 150</Code>, "300ms for global theme shifts (light/dark). 150ms for swift button and input interactions."]
                ]}
              />
            </div>
          )}

          {/* BUTTONS & TOGGLES */}
          {activeTab === 'buttons' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Interactive Elements" desc="Pill radiuses (9999px) for all primary actions. Strict semantic states." />
              <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-8 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow space-y-12">
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Primary Actions</h4>
                  <div className="flex flex-wrap items-center gap-6">
                    <button className="px-6 py-3 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[14px] font-[600] hover:bg-[#4D41C9] transition-colors flex items-center gap-2 shadow-[var(--card-shadow)]">
                      <span>Save Flow</span>
                    </button>
                    <button className="px-6 py-3 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[14px] font-[600] hover:bg-[#4D41C9] transition-colors flex items-center gap-2 shadow-[var(--card-shadow)]">
                      <Play size={16} />
                      <span>Run Agent</span>
                    </button>
                    <button className="w-12 h-12 rounded-full bg-[#594CE8] text-[#F8F8FF] flex items-center justify-center hover:bg-[#4D41C9] transition-colors shadow-[var(--card-shadow)] shadow-[#594CE8]/20">
                      <Plus size={20} />
                    </button>
                  </div>
                </div>
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Secondary & Ghost</h4>
                  <div className="flex flex-wrap items-center gap-6">
                    <button className="px-6 py-3 rounded-full border border-[#E1DBFF] dark:border-[#323052] text-[#594CE8] dark:text-[#E1DBFF] text-[14px] font-[600] hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] transition-colors">
                      Outline Button
                    </button>
                    <button className="px-6 py-3 rounded-full text-[#676597] dark:text-[#C7C7DF] text-[14px] font-[600] hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] hover:text-[#594CE8] dark:hover:text-[#E1DBFF] transition-colors">
                      Ghost Action
                    </button>
                    <button className="w-10 h-10 rounded-full text-[#676597] dark:text-[#C7C7DF] flex items-center justify-center hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] hover:text-[#594CE8] transition-colors">
                      <MoreHorizontal size={20} />
                    </button>
                  </div>
                </div>
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Toggles</h4>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setToggleState(!toggleState)}
                      className={`relative w-12 h-7 rounded-full transition-colors duration-300 focus:outline-none shadow-inner ${toggleState ? 'bg-[#594CE8]' : 'bg-[#C7C7DF] dark:bg-[#46446C]'}`}
                    >
                      <span className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-300 ${toggleState ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                    <span className="text-[14px] font-[500] text-[#10141A] dark:text-[#F8F8FF]">{toggleState ? 'Active' : 'Inactive'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MENUS & SEGMENTS */}
          {activeTab === 'menus' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Menus & Segmented Controls" desc="Standardised structural containers with 12px radiuses. Pill buttons for active inner states." />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">

                {/* Context Menu / Popover */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Action Popovers (Level 2)</h4>
                  <div className="relative">
                    <button className="px-6 py-3 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[14px] font-[600] flex items-center gap-2 shadow-[var(--card-shadow)] shadow-[#594CE8]/20 mb-2">
                      <Box size={16} />
                      <span>New Agent</span>
                    </button>
                    <div className="absolute top-14 left-0 w-64 bg-white dark:bg-[#1A1835] border border-[#E1DBFF] dark:border-[#323052] rounded-[12px] p-2 shadow-[var(--card-shadow-lg)] z-20">
                      <button className="w-full flex items-center space-x-3 px-3 py-3 rounded-[8px] text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF] hover:bg-[#F5F3FF] dark:hover:bg-[#323052] transition-colors text-left">
                        <Zap size={16} className="text-[#594CE8]" />
                        <span>Build with Chat</span>
                      </button>
                      <button className="w-full flex items-center space-x-3 px-3 py-3 rounded-[8px] text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF] hover:bg-[#F5F3FF] dark:hover:bg-[#323052] transition-colors text-left">
                        <GitMerge size={16} className="text-[#594CE8]" />
                        <span>Build on Canvas</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Segmented Control */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Form Selection (Segmented)</h4>
                  <div className="space-y-2 mt-20">
                    <label className="text-[12px] font-[800] uppercase tracking-[0.1em] text-[#676597] ml-2">Placement</label>
                    <div className="flex items-center bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[12px] p-1.5 shadow-inner">
                      <button className="flex-1 py-2.5 rounded-[8px] text-[15px] font-[600] text-[#676597] dark:text-[#918EB1] hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors">
                        Append
                      </button>
                      <button className="flex-1 py-2.5 rounded-[8px] text-[15px] font-[700] text-[#10141A] dark:text-[#594CE8] bg-white dark:bg-[#1A1835] shadow-[var(--card-shadow)] border border-[#E1DBFF] dark:border-[#594CE8] transition-colors">
                        Prepend
                      </button>
                      <button className="flex-1 py-2.5 rounded-[8px] text-[15px] font-[600] text-[#676597] dark:text-[#918EB1] hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors">
                        Overwrite
                      </button>
                    </div>
                  </div>
                </div>

                {/* Node Context Menu */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Node Context Menus</h4>
                  <div className="w-56 bg-white dark:bg-[#1A1835] border border-[#E1DBFF] dark:border-[#323052] rounded-[12px] p-2 shadow-[var(--card-shadow-lg)]">
                    <button className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-[13px] font-[500] text-[#10141A] dark:text-[#F8F8FF] hover:bg-[#F5F3FF] dark:hover:bg-[#323052] transition-colors">
                      <div className="flex items-center gap-2"><CopyPlus size={14} className="text-[#676597] dark:text-[#918EB1]" /> Duplicate</div>
                      <span className="text-[#918EB1] text-[11px] font-[600]">Ctrl+C/V</span>
                    </button>
                    <button className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-[13px] font-[500] text-[#10141A] dark:text-[#F8F8FF] hover:bg-[#F5F3FF] dark:hover:bg-[#323052] transition-colors">
                      <div className="flex items-center gap-2"><Copy size={14} className="text-[#676597] dark:text-[#918EB1]" /> Copy</div>
                      <span className="text-[#918EB1] text-[11px] font-[600]">Ctrl+C</span>
                    </button>
                    <div className="h-px bg-[#E1DBFF] dark:bg-[#323052] my-1 mx-2"></div>
                    <button className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-[13px] font-[500] text-[#C91E1C] hover:bg-[#FFF0F0] dark:hover:bg-[#351A1A] transition-colors">
                      <div className="flex items-center gap-2"><Trash2 size={14} /> Delete</div>
                      <span className="text-[#C91E1C]/60 text-[11px] font-[600]">Del</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SURFACES & CARDS */}
          {activeTab === 'cards' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Surfaces & Elevations" desc="Shadow-defined elevation with hover transitions. No decorative borders. Standard 16px corner radiuses." />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Analytic Card */}
                <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-6 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-[14px] font-[600] text-[#676597] dark:text-[#C7C7DF]">Gross Value (CEO Lens)</h4>
                    <button className="text-[#C7C7DF] hover:text-[#594CE8] transition-colors"><ChevronDown size={16} className="-rotate-90" /></button>
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <span className="text-[36px] font-[800] leading-none text-[#10141A] dark:text-[#F8F8FF]">£312k</span>
                      <div className="flex items-center gap-1 mt-2 text-[12px] font-[600] text-[#53C59D]">
                        <TrendingUp size={14} />
                        <span>~+12%</span>
                      </div>
                    </div>
                    <div className="w-24 h-8 bg-gradient-to-r from-transparent to-[#53C59D]/20 border-b-2 border-[#53C59D]" />
                  </div>
                </div>

                {/* Feature Card */}
                <div className="relative overflow-hidden bg-white dark:bg-[#14171E] rounded-[16px] p-6 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow group cursor-pointer">
                  <div className="absolute top-0 right-0 p-6 opacity-[0.03] dark:opacity-10 group-hover:opacity-20 transition-opacity">
                    <Zap className="w-24 h-24 text-[#594CE8]" />
                  </div>
                  <div className="relative z-10">
                    <span className="inline-block px-3 py-1 bg-[#594CE8] text-[#F8F8FF] rounded-full text-[10px] font-[700] uppercase tracking-widest mb-4">
                      Playbook Stack
                    </span>
                    <h3 className="text-[22px] font-[600] text-[#10141A] dark:text-[#F8F8FF] mb-2">The Launch Control</h3>
                    <p className="text-[14px] font-[500] text-[#676597] dark:text-[#C7C7DF] leading-relaxed">
                      Execute flawless GTM launches. Automate release notes, trigger enablement, and track success metrics.
                    </p>
                  </div>
                </div>

                {/* Agent Library Card */}
                <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-6 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow flex flex-col">
                  <div className="flex items-start justify-between mb-4">
                    <h4 className="text-[16px] font-[600] text-[#10141A] dark:text-[#F8F8FF] leading-tight">HubSpot Bug to Linear Sync</h4>
                    <div className="w-8 h-8 rounded-[8px] bg-[#FFF0F0] dark:bg-[#C91E1C]/20 flex items-center justify-center shrink-0">
                      <span className="w-2 h-2 rounded-full bg-[#C91E1C] animate-pulse" />
                    </div>
                  </div>
                  <p className="text-[14px] font-[500] text-[#676597] dark:text-[#C7C7DF] mb-6 line-clamp-2">
                    Automatically creates Linear issues filtered for bug reports from HubSpot support tickets.
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-4 border-t border-[#F5F3FF] dark:border-[#323052]/50">
                    <div className="relative w-10 h-6 rounded-full bg-[#594CE8]">
                      <span className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full translate-x-4" />
                    </div>
                    <button className="text-[12px] font-[600] text-[#676597] hover:text-[#594CE8] transition-colors flex items-center gap-1">
                      <Settings size={14} /> Detail
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ALERTS & TOASTS */}
          {activeTab === 'alerts' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Alerts & Toasts" desc="Strict semantic gradients overlaying Level 1 surfaces. Standardised 16px corner radiuses for Banners, 12px for Toasts." />

              <div className="space-y-12">
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Premium Banners</h4>
                  <div className="space-y-4">
                    {/* Info Banner */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-[#E6E2FF] to-[#F5F3FF] dark:from-[#24224A] dark:to-[#1A1835] border border-[#E1DBFF] dark:border-[#323052] rounded-[16px] p-6 shadow-[var(--card-shadow)] flex items-center gap-5">
                      <div className="w-16 h-16 rounded-full bg-white dark:bg-[#10141A] shadow-sm flex items-center justify-center shrink-0">
                        <div className="w-12 h-12 rounded-full bg-[#594CE8] text-[#F8F8FF] flex items-center justify-center shadow-md">
                          <Info size={20} />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-[20px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Your agent has been deployed successfully.</h3>
                        <p className="text-[14px] font-[500] text-[#676597] dark:text-[#C7C7DF]">It will begin syncing cross-functional data shortly.</p>
                      </div>
                    </div>

                    {/* Warning Banner */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-[#FFEBD6] to-[#FFF9F0] dark:from-[#3D2C1D] dark:to-[#241B12] border border-[#F2D86E]/30 dark:border-[#F09C4B]/30 rounded-[16px] p-6 shadow-[var(--card-shadow)] flex items-center gap-5">
                      <div className="w-16 h-16 rounded-full bg-white dark:bg-[#10141A] shadow-sm flex items-center justify-center shrink-0">
                        <div className="w-12 h-12 rounded-full bg-[#F09C4B] text-[#F8F8FF] flex items-center justify-center shadow-md">
                          <AlertTriangle size={20} />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-[20px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">HubSpot integration requires re-authentication.</h3>
                        <p className="text-[14px] font-[500] text-[#676597] dark:text-[#C7C7DF]">Please update your credentials to prevent sync interruptions.</p>
                      </div>
                    </div>

                    {/* Error Banner */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-[#FFD6D6] to-[#FFF0F0] dark:from-[#3D1D1D] dark:to-[#241212] border border-[#C91E1C]/30 rounded-[16px] p-6 shadow-[var(--card-shadow)] flex items-center gap-5">
                      <div className="w-16 h-16 rounded-full bg-white dark:bg-[#10141A] shadow-sm flex items-center justify-center shrink-0">
                        <div className="w-12 h-12 rounded-full bg-[#C91E1C] text-[#F8F8FF] flex items-center justify-center shadow-md">
                          <XCircle size={20} />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-[20px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Failed to orchestrate alignment routine.</h3>
                        <p className="text-[14px] font-[500] text-[#676597] dark:text-[#C7C7DF]">Agent encountered a critical error connecting to your workspace.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-6">Floating Toasts</h4>
                  <div className="flex flex-col gap-4 max-w-sm">
                    <div className="relative overflow-hidden bg-gradient-to-br from-[#FFD6D6] to-[#FFF0F0] dark:from-[#3D1D1D] dark:to-[#241212] border border-[#C91E1C]/30 rounded-[12px] p-4 shadow-[var(--card-shadow-lg)] flex items-start gap-4">
                      <div className="text-[#C91E1C] mt-0.5"><XCircle size={18} /></div>
                      <div>
                        <h4 className="text-[14px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Select at least 2 nodes</h4>
                        <p className="text-[13px] font-[500] text-[#676597] dark:text-[#C7C7DF] leading-snug">Select multiple nodes to group into a routine.</p>
                      </div>
                    </div>

                    <div className="relative overflow-hidden bg-gradient-to-br from-[#E6E2FF] to-[#F5F3FF] dark:from-[#24224A] dark:to-[#1A1835] border border-[#E1DBFF] dark:border-[#594CE8]/30 rounded-[12px] p-4 shadow-[var(--card-shadow-lg)] flex items-start gap-4">
                      <div className="text-[#594CE8] mt-0.5"><CheckCircle2 size={18} /></div>
                      <div>
                        <h4 className="text-[14px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Action saved</h4>
                        <p className="text-[13px] font-[500] text-[#676597] dark:text-[#C7C7DF] leading-snug">The HubSpot mapping has been updated.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SELECTION & RADIO CARDS */}
          {activeTab === 'radiocards' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Selection & Radio Cards" desc="Strict codified selection states replacing the 'vibecoded' Intelligence page configurations." />
              <div className="space-y-12">

                {/* Hub Context Grid */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">App Context Selection</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
                    <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-5 cursor-pointer hover:shadow-[var(--card-shadow-lg)] transition-shadow shadow-[var(--card-shadow)]">
                      <Sparkles className="w-6 h-6 text-[#F09C4B] mb-3" />
                      <h4 className="text-[15px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Sales Hub</h4>
                      <p className="text-[13px] font-[500] text-[#676597]">Deals, pipelines & revenue</p>
                    </div>
                    <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-5 cursor-pointer hover:shadow-[var(--card-shadow-lg)] transition-shadow shadow-[var(--card-shadow)]">
                      <Zap className="w-6 h-6 text-[#F09C4B] mb-3" />
                      <h4 className="text-[15px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Marketing Hub</h4>
                      <p className="text-[13px] font-[500] text-[#676597]">Contacts, lists & campaigns</p>
                    </div>
                    <div className="bg-[#FFF9F0] dark:bg-[#3A2A1A] rounded-[16px] p-5 cursor-pointer shadow-[var(--card-shadow)] ring-1 ring-[#F09C4B] transition-shadow">
                      <Heart className="w-6 h-6 text-[#F09C4B] mb-3 fill-[#F09C4B]" />
                      <h4 className="text-[15px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Service Hub</h4>
                      <p className="text-[13px] font-[500] text-[#676597] dark:text-[#C7C7DF]">Tickets, support & CSAT</p>
                    </div>
                  </div>
                </div>

                {/* Primary AI Provider */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">Primary AI Provider</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
                    <div className="relative bg-white dark:bg-[#14171E] rounded-[16px] p-6 cursor-pointer hover:shadow-[var(--card-shadow-lg)] transition-shadow flex flex-col items-center justify-center text-center shadow-[var(--card-shadow)]">
                      <div className="absolute top-4 right-4 text-[#C7C7DF] dark:text-[#46446C]"><Circle size={20} /></div>
                      <Cpu className="w-10 h-10 text-[#10141A] dark:text-[#F8F8FF] mb-3" />
                      <span className="text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">OpenAI</span>
                    </div>
                    <div className="relative bg-[#F5F3FF] dark:bg-[#1A1835] rounded-[16px] p-6 cursor-pointer shadow-[var(--card-shadow)] ring-1 ring-[#594CE8] transition-shadow flex flex-col items-center justify-center text-center">
                      <div className="absolute top-4 right-4 text-[#594CE8]"><CheckCircle2 size={20} className="fill-[#E1DBFF] dark:fill-[#323052]" /></div>
                      <Globe className="w-10 h-10 text-[#594CE8] mb-3" />
                      <span className="text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">Google Gemini</span>
                    </div>
                  </div>
                </div>

                {/* Model Tier Selection */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">Model Tier Selection</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
                    <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-6 cursor-pointer hover:shadow-[var(--card-shadow-lg)] transition-shadow flex flex-col shadow-[var(--card-shadow)]">
                      <div className="w-8 h-8 rounded-full bg-[#ECF5FF] text-[#0D4BA8] flex items-center justify-center mb-4 shrink-0"><Zap size={14} /></div>
                      <h4 className="text-[16px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Fast</h4>
                      <p className="text-[13px] font-[500] text-[#676597] mb-6">High-speed, low-cost extraction and simple formatting tasks.</p>
                      <div className="mt-auto pt-4 border-t border-[#F5F3FF] dark:border-[#323052] flex justify-between items-center text-[12px] font-[600] text-[#10141A] dark:text-[#C7C7DF]">
                        <span>Est. <strong className="text-[#10141A] dark:text-[#F8F8FF]">$15</strong></span><span className="text-[#676597]">per 1k runs</span>
                      </div>
                    </div>
                    <div className="relative bg-[#F5F3FF] dark:bg-[#1A1835] rounded-[16px] p-6 cursor-pointer shadow-[var(--card-shadow)] ring-1 ring-[#594CE8] transition-shadow flex flex-col overflow-hidden">
                      <div className="absolute top-0 right-0 bg-[#594CE8] text-[#F8F8FF] text-[9px] font-[800] uppercase tracking-widest px-3 py-1 rounded-bl-[8px]">Active</div>
                      <div className="w-8 h-8 rounded-full bg-[#E1DBFF] text-[#594CE8] flex items-center justify-center mb-4 shrink-0"><TrendingUp size={14} /></div>
                      <h4 className="text-[16px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Balanced</h4>
                      <p className="text-[13px] font-[500] text-[#676597] dark:text-[#C7C7DF] mb-6">The GTM Standard — reasoning, drafting, logic, and analysis.</p>
                      <div className="mt-auto pt-4 border-t border-[#E1DBFF] dark:border-[#594CE8]/30 flex justify-between items-center text-[12px] font-[600] text-[#10141A] dark:text-[#C7C7DF]">
                        <span>Est. <strong className="text-[#10141A] dark:text-[#F8F8FF]">$50</strong></span><span className="text-[#676597]">per 1k runs</span>
                      </div>
                    </div>
                    <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-6 cursor-pointer hover:shadow-[var(--card-shadow-lg)] transition-shadow flex flex-col shadow-[var(--card-shadow)]">
                      <div className="w-8 h-8 rounded-full bg-[#F5F3FF] dark:bg-[#323052] text-[#594CE8] dark:text-[#E1DBFF] flex items-center justify-center mb-4 shrink-0"><Sparkles size={14} /></div>
                      <h4 className="text-[16px] font-[700] text-[#10141A] dark:text-[#F8F8FF] mb-1">Smart</h4>
                      <p className="text-[13px] font-[500] text-[#676597] mb-6">Complex strategy, creative long-form, and deep synthesis.</p>
                      <div className="mt-auto pt-4 border-t border-[#F5F3FF] dark:border-[#323052] flex justify-between items-center text-[12px] font-[600] text-[#10141A] dark:text-[#C7C7DF]">
                        <span>Est. <strong className="text-[#10141A] dark:text-[#F8F8FF]">$250</strong></span><span className="text-[#676597]">per 1k runs</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODALS & OVERLAYS */}
          {activeTab === 'modals' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Modals & Overlays" desc="Slide-out panels and central modals using heavy drop shadows and backdrop blurs." />

              <div className="relative w-full h-[600px] bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[16px] overflow-hidden flex">
                {/* Mock Background */}
                <div className="absolute inset-0 p-8 opacity-50 flex flex-col gap-4">
                  <div className="h-20 bg-[#E1DBFF] dark:bg-[#323052] rounded-lg w-full"></div>
                  <div className="h-64 bg-[#E1DBFF] dark:bg-[#323052] rounded-lg w-full"></div>
                </div>

                {/* Backdrop */}
                <div className="absolute inset-0 bg-[#10141A]/20 backdrop-blur-sm z-10"></div>

                {/* Slide-out Sidebar */}
                <div className="absolute top-0 left-0 h-full w-[280px] bg-white dark:bg-[#14171E] border-r border-[#E1DBFF] dark:border-[#323052] shadow-[12px_0_48px_rgba(0,0,0,0.1)] z-20 flex flex-col">
                  <div className="p-4 border-b border-[#E1DBFF] dark:border-[#323052]">
                    <div className="relative flex items-center bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#594CE8] rounded-[8px] p-2 ring-1 ring-[#594CE8]/20">
                      <Search className="w-4 h-4 text-[#594CE8] ml-1 mr-2" />
                      <input type="text" placeholder="Search apps..." className="flex-1 bg-transparent border-none outline-none text-[#10141A] dark:text-[#F8F8FF] text-[13px] font-[500]" readOnly />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    <button className="w-full flex items-center space-x-3 px-3 py-2 rounded-[8px] text-[14px] font-[600] text-[#676597] dark:text-[#918EB1] hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] transition-colors">
                      <Zap size={16} /><span>Triggers</span>
                    </button>
                    <button className="w-full flex items-center space-x-3 px-3 py-2 rounded-[8px] text-[14px] font-[600] bg-[#F5F3FF] dark:bg-[#1A1835] text-[#594CE8] dark:text-[#E1DBFF] transition-colors">
                      <Database size={16} /><span>Data</span>
                    </button>
                    <button className="w-full flex items-center space-x-3 px-3 py-2 rounded-[8px] text-[14px] font-[600] text-[#676597] dark:text-[#918EB1] hover:bg-[#F5F3FF] dark:hover:bg-[#1A1835] transition-colors">
                      <Sparkles size={16} /><span>THINK</span>
                    </button>
                  </div>
                </div>

                {/* Integration List Panel */}
                <div className="absolute top-0 left-[280px] h-full w-[360px] bg-white dark:bg-[#1A1835] border-r border-[#E1DBFF] dark:border-[#323052] shadow-[12px_0_48px_rgba(0,0,0,0.1)] z-20 flex flex-col p-6">
                  <div className="flex items-center gap-2 mb-6">
                    <span className="px-2 py-0.5 rounded-[4px] bg-[#0D4BA8] text-[#F8F8FF] text-[10px] font-[700] uppercase">DATA</span>
                    <span className="text-[13px] font-[500] text-[#676597]">Read from systems (GET)</span>
                  </div>
                  <div className="space-y-4">
                    <h4 className="text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]">Sales</h4>
                    <button className="w-full flex items-center gap-3 p-2 hover:bg-[#F5F3FF] dark:hover:bg-[#323052] rounded-[8px] transition-colors">
                      <Database className="text-[#F09C4B] w-8 h-8 p-1.5 bg-white dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[8px]" />
                      <span className="text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">HubSpot</span>
                    </button>
                    <button className="w-full flex items-center gap-3 p-2 hover:bg-[#F5F3FF] dark:hover:bg-[#323052] rounded-[8px] transition-colors">
                      <Box className="text-[#53C59D] w-8 h-8 p-1.5 bg-white dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[8px]" />
                      <span className="text-[15px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">Pipedrive</span>
                    </button>
                  </div>
                </div>

                {/* Central Modal */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] bg-white dark:bg-[#1A1835] border border-[#E1DBFF] dark:border-[#323052] rounded-[24px] shadow-[var(--card-shadow-lg)] z-30 p-8 flex flex-col items-center text-center">
                  <div className="w-full flex items-start justify-between mb-8">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-[#F5F3FF] dark:bg-[#323052] rounded-[8px] flex items-center justify-center">
                        <span className="text-[10px] font-black text-[#594CE8] tracking-widest mt-0.5">&#x25B2;</span>
                      </div>
                      <div className="text-left">
                        <h3 className="text-[15px] font-[700] text-[#10141A] dark:text-[#F8F8FF] leading-tight">Prompt Prep Agent</h3>
                        <p className="text-[12px] text-[#676597]">Describe your goal and Vee writes the prompt</p>
                      </div>
                    </div>
                    <button className="text-[#676597] hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors"><X size={16} /></button>
                  </div>

                  <span className="text-[32px] font-black text-[#E1DBFF] dark:text-[#323052] tracking-widest mb-6">&#x25B2;</span>

                  <p className="text-[14px] font-[500] text-[#46446C] dark:text-[#C7C7DF] mb-8 max-w-[300px]">
                    Describe what this Think node should do in plain English. Vee will generate an optimised system brief and instruction, automatically injecting the right data variables.
                  </p>

                  <div className="relative w-full flex items-center bg-white dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#594CE8]/50 rounded-[12px] p-1.5 shadow-inner focus-within:border-[#594CE8] focus-within:ring-1 focus-within:ring-[#594CE8] transition-all">
                    <input
                      type="text"
                      placeholder="Describe what this Think node should do..."
                      className="flex-1 bg-transparent border-none outline-none text-[#10141A] dark:text-[#F8F8FF] placeholder-[#918EB1] py-2 px-3 text-[14px] font-[500]"
                      readOnly
                    />
                    <button className="w-8 h-8 rounded-[8px] bg-[#F5F3FF] dark:bg-[#323052] text-[#918EB1] flex items-center justify-center shrink-0">
                      <CustomSendIcon className="w-4 h-4 ml-0.5" />
                    </button>
                  </div>

                  <div className="w-full text-left mt-3">
                    <span className="text-[11px] font-[500] text-[#918EB1]">Enter to send · Shift+Enter for new line</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DATA VARIABLES & INPUTS */}
          {activeTab === 'variables' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Data Variables & Inputs" desc="Complex textareas featuring keyboard hints and in-line variable injection." />
              <div className="max-w-4xl space-y-12">

                {/* Action Brief */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">Action Brief (Variable Support)</h4>
                  <div className="flex gap-8 items-start">
                    <div className="flex-1 space-y-2">
                      <div className="relative bg-white dark:bg-[#14171E] border border-[#594CE8] rounded-[12px] min-h-[140px] p-4 shadow-[0_0_0_2px_rgba(89,76,232,0.1)] transition-all">
                        <span className="text-[15px] font-[500] text-[#10141A] dark:text-[#F8F8FF]">@</span>
                      </div>
                      <p className="text-[12px] font-[500] text-[#676597]">Type <kbd className="px-1.5 py-0.5 bg-[#F5F3FF] dark:bg-[#323052] rounded border border-[#E1DBFF] dark:border-[#46446C] shadow-sm">@</kbd> or <kbd className="px-1.5 py-0.5 bg-[#F5F3FF] dark:bg-[#323052] rounded border border-[#E1DBFF] dark:border-[#46446C] shadow-sm">#</kbd> to insert a variable</p>

                      <div className="mt-4 bg-[#ECF5FF] dark:bg-[#0D4BA8]/10 border border-[#0D4BA8]/20 rounded-[12px] p-4 flex items-start gap-3">
                        <Info className="w-5 h-5 text-[#0D4BA8] shrink-0" />
                        <div>
                          <h5 className="text-[11px] font-[800] uppercase tracking-widest text-[#0D4BA8] mb-1">Intent Contract</h5>
                          <p className="text-[13px] font-[500] text-[#0D4BA8] dark:text-[#ECF5FF]">In Linear, I will add a comment to the Issue with the following: @.</p>
                        </div>
                      </div>
                    </div>

                    {/* Available Data Panel */}
                    <div className="w-[280px] bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[16px] p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-6">
                        <Database className="w-4 h-4 text-[#676597]" />
                        <h4 className="text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]">Available Data</h4>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between p-2 rounded-[8px] hover:bg-white dark:hover:bg-[#1A1835] cursor-pointer">
                          <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-[#594CE8]" /><span className="text-[13px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">FLOW</span></div>
                          <ChevronDown className="w-4 h-4 text-[#676597]" />
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-[8px] bg-white dark:bg-[#1A1835] cursor-pointer shadow-sm border border-[#E1DBFF] dark:border-[#323052]">
                          <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-[#F09C4B]" /><span className="text-[13px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">TRIGGER</span></div>
                          <ChevronDown className="w-4 h-4 text-[#676597] rotate-180" />
                        </div>
                        <div className="pl-6 pr-2 py-1 space-y-2">
                          <div className="flex items-center justify-between group cursor-pointer">
                            <span className="text-[13px] font-[500] text-[#676597] group-hover:text-[#10141A] dark:group-hover:text-[#F8F8FF] transition-colors">Trigger Event ID</span>
                            <Plus className="w-3 h-3 text-[#C7C7DF] group-hover:text-[#594CE8]" />
                          </div>
                          <div className="flex items-center justify-between group cursor-pointer">
                            <span className="text-[13px] font-[500] text-[#676597] group-hover:text-[#10141A] dark:group-hover:text-[#F8F8FF] transition-colors">Trigger Source</span>
                            <Plus className="w-3 h-3 text-[#C7C7DF] group-hover:text-[#594CE8]" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-2 rounded-[8px] hover:bg-white dark:hover:bg-[#1A1835] cursor-pointer">
                          <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-[#53C59D]" /><span className="text-[13px] font-[600] text-[#10141A] dark:text-[#F8F8FF]">THINK OUTPUTS</span></div>
                          <ChevronDown className="w-4 h-4 text-[#676597]" />
                        </div>
                      </div>

                      <div className="mt-8 mb-4">
                        <h4 className="text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]">Available Assets</h4>
                      </div>
                      <p className="text-[12px] font-[500] text-[#918EB1] italic leading-relaxed px-2">
                        No upstream assets. Connect an Asset node to inject video, slide deck, or document URLs.
                      </p>
                    </div>
                  </div>
                </div>

                {/* AI Data Request */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">Data Request (AI Powered)</h4>
                  <div className="bg-white dark:bg-[#14171E] rounded-[16px] p-5 shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lg)] transition-shadow">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-4 h-4 text-[#594CE8]" />
                      <h4 className="text-[11px] font-[800] uppercase tracking-[0.15em] text-[#676597]">Data Request</h4>
                    </div>
                    <textarea
                      className="w-full bg-transparent border-none outline-none text-[#10141A] dark:text-[#F8F8FF] placeholder-[#C7C7DF] dark:placeholder-[#676597] text-[15px] font-[500] min-h-[60px] resize-none"
                      placeholder='e.g. "Find deals in EMEA pipeline over £10k closed last month where product is CaseTracker"'
                      readOnly
                    ></textarea>
                    <div className="flex items-center gap-2 text-[12px] font-[500] text-[#676597] mt-4">
                      <kbd className="px-1.5 py-0.5 bg-[#F8F8FF] dark:bg-[#10141A] rounded border border-[#E1DBFF] dark:border-[#323052] shadow-sm">Enter</kbd> to generate
                      <span className="mx-1">·</span>
                      <kbd className="px-1.5 py-0.5 bg-[#F8F8FF] dark:bg-[#10141A] rounded border border-[#E1DBFF] dark:border-[#323052] shadow-sm">Shift+Enter</kbd> for new line
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AGENT NODES */}
          {activeTab === 'nodes' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Agentic Flow Nodes" desc="The core logic builder syntax. Clean connection ports, high-contrast states, and unified Routine nodes." />

              <div className="relative w-full h-[500px] bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[16px] overflow-hidden flex items-center justify-center shadow-inner">
                <div className="absolute inset-0 opacity-20 dark:opacity-10 pointer-events-none"
                  style={{ backgroundImage: 'radial-gradient(#676597 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

                <div className="relative z-10 flex items-center gap-12 w-full max-w-4xl px-8">

                  {/* Trigger Node */}
                  <div className="bg-white dark:bg-[#14171E] border border-[#E1DBFF] dark:border-[#323052] rounded-[24px] w-[220px] shadow-[var(--card-shadow-lg)] shrink-0 relative group">
                    <div className="p-5">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[11px] font-[800] uppercase tracking-[0.15em] text-[#594CE8]">Trigger</span>
                        <div className="w-6 h-6 rounded-full bg-[#594CE8] flex items-center justify-center shadow-md"><Zap size={12} className="text-[#F8F8FF] fill-white" /></div>
                      </div>
                      <h4 className="text-[16px] font-[600] text-[#10141A] dark:text-[#F8F8FF] mb-4">Trigger</h4>
                      <div className="flex gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#594CE8] text-[#F8F8FF] text-[12px] font-[600]">event</span>
                        <span className="px-3 py-1 rounded-full bg-[#53C59D] text-[#F8F8FF] text-[12px] font-[700] flex items-center gap-1"><Play size={10} className="fill-[#F8F8FF]" /> START</span>
                      </div>
                    </div>
                    <div className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#594CE8] border-4 border-white dark:border-[#14171E] z-20"></div>
                  </div>

                  {/* Connection Line */}
                  <div className="flex-1 h-[3px] relative opacity-60" style={{
                    backgroundImage: 'linear-gradient(to right, #594CE8 50%, transparent 50%)',
                    backgroundSize: '12px 2px',
                    backgroundRepeat: 'repeat-x'
                  }}>
                    <div className="absolute top-1/2 left-0 -translate-y-1/2 w-3 h-3 rounded-full bg-[#594CE8] shadow-[0_0_8px_#594CE8] animate-ping" />
                  </div>

                  {/* Routine Node */}
                  <div className="relative shrink-0 flex flex-col items-center">
                    <div className="relative bg-white dark:bg-[#14171E] rounded-[16px] w-[240px] shadow-[var(--card-shadow-lg)] flex flex-col z-10 overflow-hidden ring-1 ring-[#E1DBFF] dark:ring-[#323052]">
                      <div className="h-[6px] w-full bg-gradient-to-r from-[#594CE8] to-[#0D4BA8]"></div>
                      <div className="p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-[10px] bg-[#F5F3FF] dark:bg-[#323052] flex items-center justify-center text-[#594CE8] dark:text-[#E1DBFF]">
                          <Layers size={20} />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-[15px] font-[700] text-[#10141A] dark:text-[#F8F8FF] leading-tight mb-0.5">Untitled Routine</h4>
                          <p className="text-[12px] font-[500] text-[#918EB1]">4 nodes</p>
                        </div>
                        <ChevronRight size={16} className="text-[#C7C7DF] dark:text-[#676597]" />
                      </div>
                      <div className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#594CE8] border-4 border-white dark:border-[#14171E] z-20"></div>
                      <div className="absolute bottom-3 right-0 translate-x-1/2 w-3 h-3 rounded-full bg-[#918EB1] border-[3px] border-white dark:border-[#14171E] z-20"></div>
                      <span className="absolute bottom-2.5 right-4 text-[11px] font-[600] text-[#918EB1]">1 out</span>
                    </div>

                    <button className="flex items-center gap-2 mt-4 px-4 py-2 bg-white dark:bg-[#14171E] border border-[#E1DBFF] dark:border-[#323052] rounded-[8px] shadow-[var(--card-shadow)] text-[#676597] dark:text-[#C7C7DF] text-[13px] font-[600] hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors z-20">
                      <Copy size={14} /> Clone
                    </button>
                  </div>

                  {/* Output Connection */}
                  <div className="w-24 h-[3px] relative opacity-60 self-center -mt-10" style={{
                    backgroundImage: 'linear-gradient(to right, #594CE8 50%, transparent 50%)',
                    backgroundSize: '12px 2px',
                    backgroundRepeat: 'repeat-x'
                  }}></div>
                </div>
              </div>
            </div>
          )}

          {/* CHAT FLOW */}
          {activeTab === 'chat' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <SectionHeader title="Chat Conversation Flow" desc="Conversational UI mapping. User inputs use deep brand tones with sharp anchoring; system responses use elevated cards." />

              <div className="max-w-3xl space-y-12">

                {/* Chat Input */}
                <div>
                  <h4 className="text-[12px] font-[700] uppercase tracking-[0.1em] text-[#676597] mb-4">Prompt Input (Active State)</h4>
                  <div className="relative flex items-center bg-white dark:bg-[#1A1835] border border-[#594CE8] rounded-[24px] p-2 shadow-lg shadow-[#594CE8]/10 transition-all ring-1 ring-[#594CE8]">
                    <Plus className="w-5 h-5 text-[#676597] ml-3 mr-3 shrink-0" />
                    <input
                      type="text"
                      value={chatValue}
                      onChange={(e) => setChatValue(e.target.value)}
                      placeholder="Can we update the HubSpot node to find tickets from the last 24 hours?"
                      className="flex-1 bg-transparent border-none outline-none text-[#10141A] dark:text-[#F8F8FF] placeholder-[#676597] dark:placeholder-[#918EB1] py-3 px-2 text-[15px] font-[500]"
                    />
                    <button className="w-10 h-10 rounded-full bg-[#10141A] dark:bg-white text-[#F8F8FF] dark:text-[#10141A] flex items-center justify-center shrink-0 hover:bg-[#323052] dark:hover:bg-[#E1DBFF] transition-colors shadow-md">
                      <CustomSendIcon className="w-5 h-5 ml-0.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-6 mt-4 px-6 text-[13px] font-[500] text-[#676597]">
                    <button className="flex items-center gap-1.5 hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors">
                      <Sparkles size={14} className="text-[#594CE8]" /> Smart <ChevronDown size={14} />
                    </button>
                    <button className="flex items-center gap-1.5 hover:text-[#10141A] dark:hover:text-[#F8F8FF] transition-colors">
                      <Database size={14} /> 16 apps connected
                    </button>
                  </div>
                </div>

                {/* Conversation History */}
                <div className="bg-[#F8F8FF] dark:bg-[#10141A] border border-[#E1DBFF] dark:border-[#323052] rounded-[24px] p-8 space-y-8 shadow-inner">

                  {/* User Message */}
                  <div className="flex gap-4 items-end justify-end">
                    <div className="bg-[#323052] p-5 rounded-[20px] rounded-tr-[4px] max-w-[80%] shadow-[var(--card-shadow)]">
                      <p className="text-[15px] leading-relaxed font-[500] text-[#F8F8FF]">
                        Build an agent that creates Linear tickets when HubSpot Service tickets are deemed bugs when a Gemini classifies them.
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 shadow-sm border border-[#E1DBFF] dark:border-[#14171E] bg-[#594CE8] flex items-center justify-center text-[#F8F8FF] text-[11px] font-bold">
                      U
                    </div>
                  </div>

                  {/* System Message */}
                  <div className="flex gap-4 items-start">
                    <div className="w-8 h-8 shrink-0 flex items-center justify-center mt-1">
                      <span className="text-[12px] font-black text-[#53C59D] tracking-widest">&#x25B2;</span>
                    </div>
                    <div className="bg-white dark:bg-[#14171E] border border-[#E1DBFF] dark:border-[#323052] p-5 rounded-[20px] rounded-tl-[4px] max-w-[80%] shadow-[var(--card-shadow)]">
                      <p className="text-[15px] leading-relaxed font-[500] text-[#10141A] dark:text-[#F8F8FF]">
                        I've generated the workflow on the canvas. You can click on any node to configure it, or tell me what to change.
                      </p>
                    </div>
                  </div>

                  {/* User Message 2 */}
                  <div className="flex gap-4 items-end justify-end">
                    <div className="bg-[#323052] p-5 rounded-[20px] rounded-tr-[4px] max-w-[80%] shadow-[var(--card-shadow)]">
                      <p className="text-[15px] leading-relaxed font-[500] text-[#F8F8FF]">
                        Can we update the HubSpot Service node to find tickets from the last 24 hours?
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 shadow-sm border border-[#E1DBFF] dark:border-[#14171E] bg-[#594CE8] flex items-center justify-center text-[#F8F8FF] text-[11px] font-bold">
                      U
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
