import React, { useMemo, useEffect } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { hydrateCatalog } from "@/lib/semanticCatalog";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { useUser } from "@clerk/clerk-react";
import { useClerkSupabaseIntegration } from "@/hooks/useClerkSupabaseIntegration";
import { useBillingSummary } from "@/hooks/useBillingSummary";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppBootstrapProvider } from "@/contexts/AppBootstrapContext";
import { WorkspaceModeProvider } from "@/hooks/useWorkspaceMode";
import PublicServicesHome from "@/pages/publicServices/PublicServicesHome";
import DesignKit from "@/pages/publicServices/DesignKit";
import ServiceAreaShell from "@/pages/publicServices/ServiceAreaShell";
import ServiceAreaOverview from "@/pages/publicServices/ServiceAreaOverview";
import ServiceAreaTrain from "@/pages/publicServices/ServiceAreaTrain";
import ServiceAreaCanvas from "@/pages/publicServices/ServiceAreaCanvas";
import ServiceAreaCanvasRoutine from "@/pages/publicServices/ServiceAreaCanvasRoutine";
import ServiceAreaProcedureCanvas from "@/pages/publicServices/ServiceAreaProcedureCanvas";
import ServiceAreaTest from "@/pages/publicServices/ServiceAreaTest";
import ServiceAreaSettings, {
  ServiceAreaConnectorsRedirect,
  ServiceAreaData,
  ServiceAreaAudit,
} from "@/pages/publicServices/ServiceAreaSettings";
import ServiceAreaPublish from "@/pages/publicServices/ServiceAreaPublish";
import ServiceAreaUnderstand from "@/pages/publicServices/ServiceAreaUnderstand";
import ServiceAreaMonitor from "@/pages/publicServices/ServiceAreaMonitor";
import PolicyLibrary from "@/pages/PolicyLibrary";
import ExecutionDetail from "@/pages/publicServices/ExecutionDetail";
import ProcedureStudio from "@/pages/publicServices/ProcedureStudio";
import ServiceAreaPendingReview from "@/pages/publicServices/ServiceAreaPendingReview";

import AssuranceLab from "@/pages/publicServices/AssuranceLab";
import ReleaseManager from "@/pages/publicServices/ReleaseManager";
import OutcomesDashboard from "@/pages/publicServices/OutcomesDashboard";
import OutcomeCatalogue from "@/pages/publicServices/OutcomeCatalogue";
import CasesList from "@/pages/publicServices/CasesList";
import CaseworkerConsole from "@/pages/publicServices/CaseworkerConsole";
import ResidentConversation from "@/pages/autonomy/ResidentConversation";
import ResidentShowcase from "@/pages/autonomy/ResidentShowcase";
import ResidentLiveConversation from "@/pages/autonomy/ResidentLiveConversation";
import XFlowTrace from "@/pages/autonomy/XFlowTrace";
import { PublicServicesSettingsLayout } from "@/pages/publicServices/PublicServicesSettingsLayout";
import ServicesSettings from "@/pages/publicServices/ServicesSettings";
import AppearanceSettings from "@/pages/publicServices/AppearanceSettings";
import IdentitySettings from "@/pages/publicServices/IdentitySettings";
import PublicServicesConnectors from "@/pages/publicServices/PublicServicesConnectors";
import PublicServicesConnectorDetail from "@/pages/publicServices/PublicServicesConnectorDetail";

import CrossSectorRoutine from "@/pages/publicServices/CrossSectorRoutine";
import { RequirePermission } from "@/components/permissions/RequirePermission";
import { useCurrentProduct, CurrentProductProvider } from "@/hooks/useCurrentProduct";
import { LandingPage } from "@/components/LandingPage";
import MadeTechHome from "@/pages/madeTech/MadeTechHome";
import UseCasePage from "@/pages/madeTech/UseCasePage";
import { FEATURES } from "@/lib/features";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { GTMHQLayout } from "@/components/gtm-hq/GTMHQLayout";
import Dashboard from "./pages/Dashboard";
import Workspace from "./pages/Workspace";
import GTMIntelligence from "./pages/GTMIntelligence";
import Vision from "./pages/Vision";
import GTMHQ from "./pages/GTMHQ";
import Personas from "./pages/Personas";
import PersonaDetailTabbed from "./pages/PersonaDetailTabbed";
import ICP from "./pages/ICP";
import ICPFitEngine from "./pages/ICPFitEngine";
import ICPFitEngineCreate from "./pages/ICPFitEngineCreate";
import ICPFitEngineScoring from "./pages/ICPFitEngineScoring";
import ICPFitEngineEvidence from "./pages/ICPFitEngineEvidence";
import ICPFitEngineAccounts from "./pages/ICPFitEngineAccounts";
import ICPFitEngineAgents from "./pages/ICPFitEngineAgents";
import ICPFitEngineActions from "./pages/ICPFitEngineActions";
import ICPFitEngineRefresh from "./pages/ICPFitEngineRefresh";
import ValueProposition from "./pages/ValueProposition";
import Messaging from "./pages/Messaging";
import Battlecards from "./pages/Battlecards";
import YourGTM from "./pages/YourGTM";
import Integrations from "./pages/Integrations";
import SlackIntegration from "./pages/SlackIntegration";
import { IntegrationDetail } from "./pages/IntegrationDetail";
import ProductsServices from "./pages/settings/ProductsServices";
import WorkspaceDefaults from "./pages/settings/WorkspaceDefaults";
import PptxTemplates from "./pages/settings/PptxTemplates";
import PptxTemplateDetail from "./pages/settings/PptxTemplateDetail";
import { SettingsLayout } from "@/components/layout/SettingsLayout";
import { About } from "./pages/About";
import { Contact } from "./pages/Contact";
import Product from "./pages/Product";
import UseCases from "./pages/UseCases";
import StrategicModels from "./pages/StrategicModels";
import BusinessCases from "./pages/BusinessCases";
import WinLoss from "./pages/WinLoss";
import Teams from "./pages/Teams";
import Security from "./pages/Security";
import RoutesToMarket from "./pages/RoutesToMarket";
import LaunchTemplates from "./pages/LaunchTemplates";
import GTMMatrix from "./pages/GTMMatrix";
import LaunchPlan from "./pages/LaunchPlan";
import AgentDataCatalog from "./pages/AgentDataCatalog";
import LaunchDetail from "./pages/LaunchDetail";
import Analytics from "./pages/Analytics";
import MarketOverview from "./pages/MarketOverview";
import Competitors from "./pages/Competitors";
import Segments from "./pages/Segments";
import PositioningCanvas from "./pages/PositioningCanvas";
import PitchPerfect from "./pages/PitchPerfect";
import SalesEnablement from "./pages/SalesEnablement";
import EnablementDashboard from "./pages/enablement/EnablementDashboard";
import ContentLibrary from "./pages/enablement/ContentLibrary";
import AIPacks from "./pages/enablement/AIPacks";
import BuyerRooms from "./pages/enablement/BuyerRooms";
import BuyerRoomDetail from "./pages/enablement/BuyerRoomDetail";
import EnablementInsights from "./pages/enablement/EnablementInsights";
import RoadmapRecommendations from "./pages/RoadmapRecommendations";
import FeedbackIdeas from "./pages/FeedbackIdeas";
import SentimentAnalysis from "./pages/SentimentAnalysis";
import TrendingTopics from "./pages/TrendingTopics";
import Signals from "./pages/Signals";
import Members from "./pages/Members";
import MagicImport from "./pages/MagicImport";
import API from "./pages/API";
import RolesPermissions from "./pages/settings/RolesPermissions";
import Webhooks from "./pages/Webhooks";
import PlansBilling from "./pages/PlansBilling";
import OnboardingChoosePlan from "./pages/OnboardingChoosePlan";
import HelpHub from "./pages/HelpHub";
import OurHub from "./pages/OurHub";
import Masterclasses from "./pages/Masterclasses";
import MagicMakers from "./pages/MagicMakers";
import MeasureYourMission from "./pages/MeasureYourMission";
import StarRegistry from "./pages/StarRegistry";
import Discover from "./pages/Discover";
import AgentStore from "./pages/AgentStore";
import Waitlist from "./pages/Waitlist";
import WaitlistAdmin from "./pages/WaitlistAdmin";
import AgentDetail from "./pages/AgentDetail";
import PlaybookDetail from "./pages/PlaybookDetail";
import Horizons from "./pages/Horizons";
import DNA from "./pages/DNA";
import XFlowObservability from "./pages/XFlowObservability";
import XFlow from "./pages/XFlow";
import Intelligence from "./pages/Intelligence";
import Analyse from "./pages/Analyse";
import DesignSystem from "./pages/DesignSystem";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { JiraOAuthCallback } from "./pages/JiraOAuthCallback";
import TermsAndConditions from "./pages/TermsAndConditions";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Pricing from "./pages/Pricing";
import HowCreditsWork from "./pages/HowCreditsWork";
import CheckoutTrampoline from "./pages/CheckoutTrampoline";
import CheckoutSuccess from "./pages/CheckoutSuccess";
import NotFound from "./pages/NotFound";

import ChangelogMonth from "./pages/ChangelogMonth";
import ChangelogItem from "./pages/ChangelogItem";
import ArticlePage from "./pages/ArticlePage";
import MyChats from "./pages/MyChats";

// Auth protected route component
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoaded } = useUser();
  
  if (!isLoaded) {
    return <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Loading...</p>
    </div>;
  }
  
  if (!user) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
};

// Simplified wrapper that uses the useCurrentProduct hook
const IntegrationDetailWrapper = () => {
  const { productId, loading } = useCurrentProduct();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Loading...</p>
    </div>;
  }

  if (!productId) {
    return <Navigate to="/settings/products" replace />;
  }

  return <IntegrationDetail productId={productId} />;
};

// Main App with Auth Routing

function isPlanGateExempt(pathname: string): boolean {
  const exact = new Set([
    '/', '/about', '/contact', '/product', '/use-cases',
    '/terms-and-conditions', '/privacy-policy', '/waitlist',
  ]);
  if (exact.has(pathname)) return true;
  return [
    '/onboarding', '/pricing', '/settings/billing', '/checkout',
    '/agents', '/horizons', '/dna', '/changelog', '/articles', '/oauth',
  ].some(p => pathname.startsWith(p));
}

// Billing gate temporarily disabled — everyone gets access without a plan.
const PLAN_GATE_ENABLED = false;

const InnerRouteGate = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoaded } = useUser();
  const location = useLocation();
  const { data: summary } = useBillingSummary();

  if (!PLAN_GATE_ENABLED) return <>{children}</>;

  // Don't redirect while Clerk or billing summary is still resolving
  if (!isLoaded || !user || summary === undefined) return <>{children}</>;
  if (isPlanGateExempt(location.pathname)) return <>{children}</>;

  const hasActivePlan =
    !!summary?.plan_key &&
    ['active', 'trialing', 'past_due', 'unpaid'].includes(summary.subscription_status ?? '');

  if (!hasActivePlan) return <Navigate to="/onboarding/choose-plan" replace />;
  return <>{children}</>;
};

const AppRoutes = () => {
  const { isLoaded } = useUser();

  // Initialize Clerk-Supabase integration
  useClerkSupabaseIntegration();

  // Show home page to all users (signed in or out)
  // Home page — Made Tech Autonomy public-sector marketing site by default.
  // Legacy GTM landing is preserved at /gtm-home for internal/direct access.
  const renderHomePage = () => {
    if (!isLoaded) return <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Loading...</p>
    </div>;

    return FEATURES.PUBLIC_SECTOR_MARKETING_SITE ? <MadeTechHome /> : <LandingPage />;
  };

  return (
    <BrowserRouter>
      <InnerRouteGate>
      <Routes>
        <Route path="/" element={renderHomePage()} />
        <Route path="/use-cases/:sector" element={<UseCasePage />} />
        <Route path="/gtm-home" element={<LandingPage />} />
        <Route path="/onboarding" element={
          <ProtectedRoute>
            <OnboardingWizard />
          </ProtectedRoute>
        } />
        <Route path="/onboarding/choose-plan" element={
          <ProtectedRoute>
            <OnboardingChoosePlan />
          </ProtectedRoute>
        } />
        <Route path="/workspace" element={
          <ProtectedRoute>
            <Workspace />
          </ProtectedRoute>
        } />
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Navigate to="/workspace" replace />
          </ProtectedRoute>
        } />
        <Route path="/gtm-intelligence" element={
          <ProtectedRoute>
            <DashboardLayout>
              <GTMIntelligence />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/measure-your-mission" element={
          <ProtectedRoute>
            <DashboardLayout>
              <MeasureYourMission />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/vision" element={
          <ProtectedRoute>
            <DashboardLayout>
              <Vision />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        {/* GTM HQ — eight pillar pages share a single layout shell so the
            tab strip stays mounted and the outer page-enter animation
            doesn't replay when the user moves between Overview, ICP,
            Personas, Positioning, Value Proposition, Messaging,
            Battlecards and Launch Plans. */}
        <Route element={
          <ProtectedRoute>
            <DashboardLayout pathKey="gtm-hq">
              <GTMHQLayout />
            </DashboardLayout>
          </ProtectedRoute>
        }>
          <Route path="/gtm-hq" element={<GTMHQ />} />
          <Route path="/icp" element={<ICP />} />
          <Route path="/personas" element={<Personas />} />
          <Route path="/positioning-canvas" element={<PositioningCanvas />} />
          <Route path="/value-proposition" element={<ValueProposition />} />
          <Route path="/messaging" element={<Messaging />} />
          <Route path="/battlecards" element={<Battlecards />} />
          <Route path="/launch-plan" element={<LaunchPlan />} />
          <Route path="/agent-data-catalog" element={<AgentDataCatalog />} />
        </Route>
        <Route path="/personas/:id" element={
          <ProtectedRoute>
            <DashboardLayout>
              <PersonaDetailTabbed />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        {/* ICP Fit Engine — the new agent-first, evidence-led ICP experience. Lives
            outside the GTM HQ tabbed layout because each sub-page is a full screen
            with its own header and actions. */}
        <Route path="/icp-fit-engine" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngine />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/create" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineCreate />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/scoring" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineScoring />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/evidence" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineEvidence />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/accounts" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineAccounts />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/agents" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineAgents />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/actions" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineActions />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/icp-fit-engine/refresh" element={
          <ProtectedRoute>
            <DashboardLayout>
              <ICPFitEngineRefresh />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/gtm" element={
          <ProtectedRoute>
            <DashboardLayout>
              <YourGTM />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/your-gtm" element={
          <ProtectedRoute>
            <DashboardLayout>
              <YourGTM />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        {/* Legacy /setup → new Settings */}
        <Route path="/setup" element={<Navigate to="/settings/products" replace />} />
        <Route path="/launch-templates" element={
          <ProtectedRoute>
            <DashboardLayout><LaunchTemplates /></DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/integrations" element={
          <ProtectedRoute>
            <Integrations />
          </ProtectedRoute>
        } />
        <Route path="/integrations/slack" element={
          <ProtectedRoute>
            <SlackIntegration />
          </ProtectedRoute>
        } />
        <Route path="/integrations/:integrationName" element={
          <ProtectedRoute>
            <IntegrationDetailWrapper />
          </ProtectedRoute>
        } />
        <Route path="/oauth/jira/callback" element={<JiraOAuthCallback />} />
        <Route path="/strategic-models" element={
          <ProtectedRoute>
            <DashboardLayout>
              <StrategicModels />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/business-cases" element={
          <ProtectedRoute>
            <DashboardLayout>
              <BusinessCases />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/win-loss" element={
          <ProtectedRoute>
            <DashboardLayout>
              <WinLoss />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/teams" element={
          <ProtectedRoute>
            <DashboardLayout>
              <Teams />
            </DashboardLayout>
          </ProtectedRoute>
        } />
        <Route path="/security" element={
          <ProtectedRoute>
            <DashboardLayout>
              <RequirePermission perm="settings:security:manage" redirectTo="/workspace">
                <Security />
              </RequirePermission>
            </DashboardLayout>
          </ProtectedRoute>
        } />
        
        {/* Discover, Horizons & DNA — public routes, no auth required */}
        <Route path="/agents" element={<Discover />} />
        <Route path="/agents/playbook/:playbookId" element={<PlaybookDetail />} />
        <Route path="/agents/:agentId" element={<AgentDetail />} />
        <Route path="/horizons" element={<Horizons />} />
        <Route path="/dna" element={<DNA />} />
        <Route path="/waitlist" element={<Waitlist />} />

        {/* Horizon — public routes */}
        <Route path="/changelog/:month" element={<ChangelogMonth />} />
        <Route path="/changelog/:month/:slug" element={<ChangelogItem />} />
        <Route path="/articles/:category/:slug" element={<ArticlePage />} />

        {/* STAR Registry — primary "My Agents" surface.
            QA round 11: /star-registry/:id deep-links directly to an agent
            so cards have shareable URLs. The page component reads the id
            out of useParams and opens that agent's canvas. */}
        <Route path="/star-registry" element={<ProtectedRoute><DashboardLayout><ErrorBoundary fallbackMessage="Agents failed to load"><StarRegistry /></ErrorBoundary></DashboardLayout></ProtectedRoute>} />
        <Route path="/star-registry/:id" element={<ProtectedRoute><DashboardLayout><ErrorBoundary fallbackMessage="Agents failed to load"><StarRegistry /></ErrorBoundary></DashboardLayout></ProtectedRoute>} />
        <Route path="/my-agents" element={<Navigate to="/star-registry" replace />} />

        {/* My Chats — top-level chat hub. The detail route deep-links into
            an individual session and forwards through the workspace shell
            so the user lands directly in the active chat. */}
        <Route path="/chats" element={<ProtectedRoute><DashboardLayout><MyChats /></DashboardLayout></ProtectedRoute>} />
        <Route path="/chats/:sessionId" element={<ProtectedRoute><Workspace /></ProtectedRoute>} />

        {/* AgentStore (authenticated) — premium marketplace surface for
            ready-made Vee agents. /discover redirects here for back-compat. */}
        <Route path="/agentstore" element={<ProtectedRoute><DashboardLayout><AgentStore /></DashboardLayout></ProtectedRoute>} />
        <Route path="/discover" element={<Navigate to="/agentstore" replace />} />

        {/* Human in the Loop — merged into XFlow */}
        <Route path="/hitl" element={<Navigate to="/xflow" replace />} />

        {/* Analyse */}
        <Route path="/analyse" element={<ProtectedRoute><DashboardLayout><Analyse /></DashboardLayout></ProtectedRoute>} />

        {/* Train — removed; redirect for backward compat */}
        <Route path="/train" element={<Navigate to="/workspace" replace />} />
        <Route path="/train/:productId" element={<Navigate to="/workspace" replace />} />

        {/* XFlow — global agent flow observability (own page) */}
        <Route path="/xflow" element={<ProtectedRoute><DashboardLayout><XFlow /></DashboardLayout></ProtectedRoute>} />

        {/* Intelligence Settings */}
        <Route path="/intelligence" element={<ProtectedRoute><DashboardLayout><RequirePermission perm="settings:team:manage" redirectTo="/workspace"><Intelligence /></RequirePermission></DashboardLayout></ProtectedRoute>} />
        
        {/* New GTM Pages */}
        <Route path="/routes-to-market" element={<ProtectedRoute><DashboardLayout><RoutesToMarket /></DashboardLayout></ProtectedRoute>} />
        <Route path="/gtm-matrix" element={<ProtectedRoute><DashboardLayout><GTMMatrix /></DashboardLayout></ProtectedRoute>} />
        <Route path="/launch/:id" element={<ProtectedRoute><DashboardLayout><LaunchDetail /></DashboardLayout></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><DashboardLayout><Analytics /></DashboardLayout></ProtectedRoute>} />
        <Route path="/market-overview" element={<ProtectedRoute><DashboardLayout><MarketOverview /></DashboardLayout></ProtectedRoute>} />
        <Route path="/competitors" element={<ProtectedRoute><DashboardLayout><Competitors /></DashboardLayout></ProtectedRoute>} />
        <Route path="/segments" element={<ProtectedRoute><DashboardLayout><Segments /></DashboardLayout></ProtectedRoute>} />
        <Route path="/pitch-perfect" element={<ProtectedRoute><DashboardLayout><PitchPerfect /></DashboardLayout></ProtectedRoute>} />
        <Route path="/sales-enablement" element={<ProtectedRoute><DashboardLayout><SalesEnablement /></DashboardLayout></ProtectedRoute>} />
        
        {/* Enablement Hub Pages */}
        <Route path="/enablement" element={<ProtectedRoute><DashboardLayout><EnablementDashboard /></DashboardLayout></ProtectedRoute>} />
        <Route path="/enablement/content-library" element={<ProtectedRoute><DashboardLayout><ContentLibrary /></DashboardLayout></ProtectedRoute>} />
        <Route path="/enablement/ai-packs" element={<ProtectedRoute><DashboardLayout><AIPacks /></DashboardLayout></ProtectedRoute>} />
        <Route path="/enablement/buyer-rooms" element={<ProtectedRoute><DashboardLayout><BuyerRooms /></DashboardLayout></ProtectedRoute>} />
        <Route path="/enablement/buyer-rooms/:id" element={<ProtectedRoute><DashboardLayout><BuyerRoomDetail /></DashboardLayout></ProtectedRoute>} />
        <Route path="/enablement/insights" element={<ProtectedRoute><DashboardLayout><EnablementInsights /></DashboardLayout></ProtectedRoute>} />
        
        {/* Product Pages */}
        <Route path="/roadmap-recommendations" element={<ProtectedRoute><DashboardLayout><RoadmapRecommendations /></DashboardLayout></ProtectedRoute>} />
        <Route path="/feedback-ideas" element={<ProtectedRoute><DashboardLayout><FeedbackIdeas /></DashboardLayout></ProtectedRoute>} />
        <Route path="/sentiment-analysis" element={<ProtectedRoute><DashboardLayout><SentimentAnalysis /></DashboardLayout></ProtectedRoute>} />
        <Route path="/trending-topics" element={<ProtectedRoute><DashboardLayout><TrendingTopics /></DashboardLayout></ProtectedRoute>} />
        <Route path="/signals" element={<ProtectedRoute><DashboardLayout><Signals /></DashboardLayout></ProtectedRoute>} />
        
        {/* Settings (Linear-style nested area) */}
        <Route path="/settings" element={<ProtectedRoute><DashboardLayout><SettingsLayout><ProductsServices /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/products" element={<ProtectedRoute><DashboardLayout><SettingsLayout><ProductsServices /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/workspace-defaults" element={<ProtectedRoute><DashboardLayout><SettingsLayout><WorkspaceDefaults /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/intelligence" element={<ProtectedRoute><DashboardLayout><SettingsLayout><RequirePermission perm="settings:team:manage" redirectTo="/workspace"><Intelligence /></RequirePermission></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/templates/powerpoint" element={<ProtectedRoute><DashboardLayout><SettingsLayout><PptxTemplates /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/templates/powerpoint/:templateId" element={<ProtectedRoute><DashboardLayout><SettingsLayout><PptxTemplateDetail /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/teams" element={<ProtectedRoute><DashboardLayout><SettingsLayout><Teams /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/members" element={<ProtectedRoute><DashboardLayout><SettingsLayout><Members /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/roles-permissions" element={<ProtectedRoute><DashboardLayout><SettingsLayout><RolesPermissions /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/magic-import" element={<ProtectedRoute><DashboardLayout><SettingsLayout><MagicImport /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/api" element={<ProtectedRoute><DashboardLayout><SettingsLayout><API /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/billing" element={<ProtectedRoute><DashboardLayout><SettingsLayout><RequirePermission perm="workspace:billing:manage" redirectTo="/workspace"><PlansBilling /></RequirePermission></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/waitlist" element={<ProtectedRoute><DashboardLayout><SettingsLayout><WaitlistAdmin /></SettingsLayout></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings/design-system" element={<ProtectedRoute><DashboardLayout><SettingsLayout><DesignSystem /></SettingsLayout></DashboardLayout></ProtectedRoute>} />

        {/* Legacy redirects → Settings */}
        <Route path="/members" element={<Navigate to="/settings/members" replace />} />
        <Route path="/teams" element={<Navigate to="/settings/teams" replace />} />
        <Route path="/intelligence" element={<Navigate to="/settings/intelligence" replace />} />
        <Route path="/magic-import" element={<Navigate to="/settings/magic-import" replace />} />
        <Route path="/api" element={<Navigate to="/settings/api" replace />} />
        <Route path="/plans-billing" element={<Navigate to="/settings/billing" replace />} />

        <Route path="/webhooks" element={<ProtectedRoute><DashboardLayout><Webhooks /></DashboardLayout></ProtectedRoute>} />
        <Route path="/waitlist-admin" element={<Navigate to="/settings/waitlist" replace />} />
        <Route path="/help-hub" element={<ProtectedRoute><DashboardLayout><HelpHub /></DashboardLayout></ProtectedRoute>} />

        {/* Design System → Settings */}
        <Route path="/design-system" element={<Navigate to="/settings/design-system" replace />} />

        {/* Footer Pages */}
        <Route path="/our-hub" element={<ProtectedRoute><DashboardLayout><OurHub /></DashboardLayout></ProtectedRoute>} />
        <Route path="/masterclasses" element={<ProtectedRoute><DashboardLayout><Masterclasses /></DashboardLayout></ProtectedRoute>} />
        <Route path="/magic-makers" element={<ProtectedRoute><DashboardLayout><MagicMakers /></DashboardLayout></ProtectedRoute>} />
        
        <Route path="/pricing/how-credits-work" element={<HowCreditsWork />} />
        <Route path="/pricing" element={<Pricing />} />
        {/* Checkout trampoline — receives ?plan=&cadence= from public pricing CTAs
            after Clerk sign-in, then triggers Stripe checkout once bootstrap settles. */}
        <Route path="/checkout" element={<ProtectedRoute><CheckoutTrampoline /></ProtectedRoute>} />
        <Route path="/checkout/success" element={<ProtectedRoute><CheckoutSuccess /></ProtectedRoute>} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/product" element={<Product />} />
        <Route path="/use-cases" element={<UseCases />} />
        <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        {/* ── Public Sector demo mode — consolidated into the Public Services
             workspace. Legacy routes redirect so old links keep working. ── */}
        <Route path="/public-sector" element={<Navigate to="/public-services" replace />} />
        <Route path="/public-sector/routines/:templateId" element={<Navigate to="/public-services" replace />} />
        {/* ── Public Services workspace (PRD 0) — own chrome, no global sidebar ── */}
        {/* Design kit reference (Design PRD V2/V12) */}
        <Route path="/design/kit" element={<ProtectedRoute><DesignKit /></ProtectedRoute>} />
        <Route path="/public-services" element={<ProtectedRoute><PublicServicesHome /></ProtectedRoute>} />
        {/* Cross-sector routines (FOI, general enquiry, human escalation) — canvas viewer without a service area */}
        <Route path="/public-services/routine/:templateId" element={<ProtectedRoute><CrossSectorRoutine /></ProtectedRoute>} />
        {/* Org-wide Connectors gallery — separate from a single service area's own Connectors tab */}
        <Route path="/public-services/connectors" element={<ProtectedRoute><PublicServicesConnectors /></ProtectedRoute>} />
        <Route path="/public-services/connectors/:connectorId" element={<ProtectedRoute><PublicServicesConnectorDetail /></ProtectedRoute>} />
        {/* Org-wide Settings — separate from a single service area's own Settings */}
        <Route path="/public-services/settings" element={<Navigate to="/public-services/settings/services" replace />} />
        <Route path="/public-services/settings/services" element={<ProtectedRoute><PublicServicesSettingsLayout><ServicesSettings /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/workspace-defaults" element={<ProtectedRoute><PublicServicesSettingsLayout><WorkspaceDefaults /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/intelligence" element={<ProtectedRoute><PublicServicesSettingsLayout><Intelligence /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/appearance" element={<ProtectedRoute><PublicServicesSettingsLayout><AppearanceSettings /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/identity" element={<ProtectedRoute><PublicServicesSettingsLayout><IdentitySettings /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/teams" element={<ProtectedRoute><PublicServicesSettingsLayout><Teams /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/members" element={<ProtectedRoute><PublicServicesSettingsLayout><Members /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/settings/roles-permissions" element={<ProtectedRoute><PublicServicesSettingsLayout><RolesPermissions /></PublicServicesSettingsLayout></ProtectedRoute>} />
        <Route path="/public-services/:areaId/canvas/:templateId" element={<ProtectedRoute><ServiceAreaCanvasRoutine /></ProtectedRoute>} />
        <Route path="/public-services/:areaId/procedures/:procedureId/canvas" element={<ProtectedRoute><ServiceAreaProcedureCanvas /></ProtectedRoute>} />
        <Route path="/resident/:conversationId" element={<ResidentConversation />} />
        <Route path="/resident-showcase" element={<ResidentShowcase />} />
        <Route path="/public-services/:areaId/resident" element={<ProtectedRoute><ResidentLiveConversation /></ProtectedRoute>} />
        <Route path="/xflow/:executionId" element={<ProtectedRoute><XFlowTrace /></ProtectedRoute>} />
        <Route path="/public-services/:areaId" element={<ProtectedRoute><ServiceAreaShell /></ProtectedRoute>}>
          <Route index element={<ServiceAreaOverview />} />
          <Route path="executions/:executionId" element={<ExecutionDetail />} />
          <Route path="cases" element={<CasesList />} />
          <Route path="cases/:caseId" element={<CaseworkerConsole />} />
          <Route path="catalogue" element={<OutcomeCatalogue />} />
          <Route path="procedures" element={<ProcedureStudio />} />
          <Route path="pending-review" element={<ServiceAreaPendingReview />} />

          <Route path="assurance" element={<AssuranceLab />} />
          <Route path="releases" element={<ReleaseManager />} />
          <Route path="outcomes" element={<OutcomesDashboard />} />
          {/* Legacy pages retained for links from other parts of the app */}
          <Route path="train" element={<ServiceAreaTrain />} />
          <Route path="canvas" element={<ServiceAreaCanvas />} />
          <Route path="test" element={<ServiceAreaTest />} />
          <Route path="deploy" element={<ServiceAreaPublish />} />
          <Route path="analyze" element={<ServiceAreaUnderstand />} />
          <Route path="operator" element={<ServiceAreaMonitor />} />
          <Route path="settings" element={<ServiceAreaSettings />} />
          {/* Connectors moved to the org-wide gallery (GlobalRail → Connectors);
              redirect legacy per-area links there, keeping any connector id. */}
          <Route path="connectors" element={<ServiceAreaConnectorsRedirect />} />
          <Route path="connectors/:connectorId" element={<ServiceAreaConnectorsRedirect />} />
          {/* Identity & SSO moved to org-wide Settings — see /public-services/settings/identity */}
          <Route path="identity" element={<Navigate to="/public-services/settings/identity" replace />} />
          {/* Roles moved to org-wide Settings → Roles & Permissions */}
          <Route path="roles" element={<Navigate to="/public-services/settings/roles-permissions" replace />} />
          <Route path="data" element={<ServiceAreaData />} />
          <Route path="audit" element={<ServiceAreaAudit />} />
          {/* Legacy segment redirects */}
          <Route path="publish" element={<Navigate to="../deploy" replace />} />
          <Route path="understand" element={<Navigate to="../analyze" replace />} />
          <Route path="monitor" element={<Navigate to="../operator" replace />} />
        </Route>
        <Route path="/policies" element={<ProtectedRoute><DashboardLayout><PolicyLibrary /></DashboardLayout></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </InnerRouteGate>
    </BrowserRouter>
  );
};

const ONTOLOGY_CACHE_KEY = 'vee_ontology_v1';
const ONTOLOGY_TTL_MS = 60 * 60 * 1000; // 1 hour

const App = () => {
  const queryClient = useMemo(() => new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  }), []);

  // Boot-time catalog hydration — fetch from edge function, cache in localStorage.
  // Falls back to the bundled catalog silently if the fetch fails.
  useEffect(() => {
    const ONTOLOGY_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-ontology`;
    const cached = localStorage.getItem(ONTOLOGY_CACHE_KEY);
    if (cached) {
      try {
        const { catalog, ts } = JSON.parse(cached);
        if (Date.now() - ts < ONTOLOGY_TTL_MS) {
          hydrateCatalog(catalog);
          return;
        }
      } catch { /* stale / corrupt — fall through to re-fetch */ }
    }
    fetch(ONTOLOGY_URL, {
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.catalog) {
          hydrateCatalog(data.catalog);
          localStorage.setItem(ONTOLOGY_CACHE_KEY, JSON.stringify({ catalog: data.catalog, ts: Date.now() }));
        }
      })
      .catch(() => { /* silent fallback to bundled catalog */ });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* DS §27.3 — framer-motion honours the user's OS reduced-motion
          preference globally. `reducedMotion="user"` means every
          `useReducedMotion()` call returns true when the OS asks,
          so components don't need per-call logic. */}
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <AuthProvider>
            <AppBootstrapProvider>
              <CurrentProductProvider>
                <WorkspaceModeProvider>
                  <Toaster />
                  <Sonner />
                  <AppRoutes />
                </WorkspaceModeProvider>
              </CurrentProductProvider>
            </AppBootstrapProvider>
          </AuthProvider>
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
};

export default App;
