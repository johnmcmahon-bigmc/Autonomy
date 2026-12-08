import React, { useEffect, useMemo, useState } from "react";
import SEO from "@/components/SEO";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { withRLSContext } from "@/lib/supabaseRLS";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RichTextArea } from "@/components/ui/rich-text-area";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ComingSoonTag } from "@/components/ui/coming-soon-tag";
import { useToast } from "@/hooks/use-toast";
import { FileText, Building2, Link as LinkIcon, Target, Megaphone } from "@/components/icons/ds";
import { UploadCloud, NotepadText, Loader2, BriefcaseBusiness, Handshake, User2 } from "lucide-react";
import { VeeCircleCheck, VeeRocket } from '@/components/icons/VeeIcons';
import { useNavigate } from "react-router-dom";
import { getIntegrationIconProps } from "@/lib/integrationIcons";

// Hyper‑slick 3-step onboarding with Review & Launch
// Steps: 1) Company + Role  2) Product + Docs/Notion  3) Connect Tools  4) Review

const roles = [
  { id: "executive", label: "Executive" },
  { id: "product", label: "Product" },
  { id: "marketing", label: "Marketing" },
  { id: "sales", label: "Sales" },
  { id: "other", label: "Other" },
];

const roleIconMap: Record<string, any> = {
  executive: BriefcaseBusiness,
  product: Target,
  marketing: Megaphone,
  sales: Handshake,
  other: User2,
};

const LS_KEYS = {
  step: 'vee-onboarding-step',
  product: 'vee-onboarding-product',
  productId: 'vee-onboarding-product-id',
};

type UploadedFile = {
  file: File;
  previewUrl?: string;
};

interface NotionPage {
  id: string;
  title?: string;
  [key: string]: any;
}

export default function HyperSlickOnboarding() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // ── Onboarding Guard ──────────────────────────────────────────────────────
  // P0 fix: users who have already completed onboarding must never see this
  // wizard again. Check localStorage first (instant), then confirm with the DB.
  const [guardChecking, setGuardChecking] = useState(true);

  useEffect(() => {
    // Fast path: localStorage flag set on completion
    if (localStorage.getItem('vee-onboarding-completed') === 'true') {
      navigate('/star-registry', { replace: true });
      return;
    }

    if (!user?.id) {
      setGuardChecking(false);
      return;
    }

    // Authoritative path: use bootstrap_workspace RPC (no RLS dependency)
    (async () => {
      try {
        const { data, error } = await supabase
          .rpc('bootstrap_workspace', { p_user_id: user.id });
        if (error || !data || data.length === 0) {
          setGuardChecking(false);
          return;
        }
        const row = data[0] as any;
        const isComplete = !!row.onboarding_completed || 
          (row.organization_id && row.team_id && row.current_product_id);
        if (isComplete) {
          localStorage.setItem('vee-onboarding-completed', 'true');
          navigate('/star-registry', { replace: true });
        } else {
          setGuardChecking(false);
        }
      } catch {
        setGuardChecking(false);
      }
    })();
  }, [user?.id]);

  // ── End Guard ─────────────────────────────────────────────────────────────
  // NOTE: no early return here — all hooks below must be called unconditionally.
  // The guardChecking flag gates the rendered output at the bottom of the component.

const [step, setStep] = useState<number>(() => {
  const s = Number(localStorage.getItem(LS_KEYS.step) || 1);
  return Math.min(Math.max(s, 1), 4);
});

useEffect(() => {
  localStorage.setItem(LS_KEYS.step, String(step));
}, [step]);

useEffect(() => {
  const url = new URL(window.location.href);
  const stepParam = Number(url.searchParams.get('step'));
  if (stepParam && stepParam >= 1 && stepParam <= 4) {
    setStep(stepParam);
  }
}, []);


  // Step 1 – company + role
  const inferredCompany = useMemo(() => {
    const email: string | undefined = user?.primaryEmailAddress?.emailAddress ?? user?.emailAddresses?.[0]?.emailAddress;
    if (!email || !email.includes("@")) return "";
    const domain = email.split("@")[1] || "";
    const base = domain.replace(/\..*$/, "");
    if (!base) return "";
    return base.charAt(0).toUpperCase() + base.slice(1);
  }, [user]);

  const [companyName, setCompanyName] = useState<string>("");
  const [role, setRole] = useState<string>(roles[0].id);

  useEffect(() => {
    if (!companyName && inferredCompany) setCompanyName(inferredCompany);
  }, [inferredCompany, companyName]);

// Step 2 – product + docs/Notion
const [productName, setProductName] = useState(() => {
  try { return JSON.parse(localStorage.getItem(LS_KEYS.product) || '{}')?.name || ''; } catch { return ''; }
});
const [productDescription, setProductDescription] = useState(() => {
  try { return JSON.parse(localStorage.getItem(LS_KEYS.product) || '{}')?.description || ''; } catch { return ''; }
});
useEffect(() => {
  localStorage.setItem(LS_KEYS.product, JSON.stringify({ name: productName, description: productDescription }));
}, [productName, productDescription]);
const [queuedFiles, setQueuedFiles] = useState<UploadedFile[]>([]);
const [dragActive, setDragActive] = useState(false);


  const onDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length) handleAddFiles(files);
  };
  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length) handleAddFiles(files);
  };
  const handleAddFiles = (files: File[]) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
    ];
    const filtered = files.filter((f) => allowed.includes(f.type) || f.name.endsWith(".md"));
    if (filtered.length !== files.length) {
      toast({ title: "Some files were skipped", description: "Only PDFs, Docs, Slides, and text/markdown are supported.", variant: "default" });
    }
    const withPreviews = filtered.map((file) => ({ file }));
    setQueuedFiles((prev) => [...prev, ...withPreviews]);
  };
  const removeQueuedFile = (index: number) => {
    setQueuedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Product context created on step 2 submit
const [orgId, setOrgId] = useState<string | null>(null);
const [productId, setProductId] = useState<string | null>(() => localStorage.getItem(LS_KEYS.productId));
useEffect(() => {
  if (productId) localStorage.setItem(LS_KEYS.productId, productId);
}, [productId]);
const [creatingProduct, setCreatingProduct] = useState(false);


  async function ensureOrgTeamAndProduct(): Promise<string | null> {
    if (!user?.id) return null;
    if (productId) return productId; // already created
    setCreatingProduct(true);
    try {
      let createdPid: string | null = null;
      await withRLSContext(user.id, async () => {
        // Reuse existing workspace if it exists, otherwise create it atomically
        const { data: combo, error: rpcError } = await (supabase as any).rpc("ensure_workspace_for_user_clerk", {
          org_name: companyName || inferredCompany || "My Organization",
          product_name: productName || "Primary Product",
          user_id: user.id,
        });
        if (rpcError) throw rpcError;

        const comboAny: any = Array.isArray(combo) ? combo?.[0] : combo;
        const newOrgId = comboAny?.organization_id || null;
        const newProductId = comboAny?.product_id || null;
setOrgId(newOrgId);
setProductId(newProductId);
if (newProductId) { try { localStorage.setItem(LS_KEYS.productId, newProductId); } catch {} }
createdPid = newProductId;
if (!newProductId) throw new Error("Failed to ensure product context");
      });
      toast({ title: "Workspace ready", description: "Your org, team and product are set.", variant: "default" });
      return createdPid;
    } catch (e: any) {
      console.error(e);
      toast({ title: "Setup failed", description: e.message || "Could not prepare workspace.", variant: "destructive" });
      throw e;
    } finally {
      setCreatingProduct(false);
    }
  }

// Notion connect + pages
  const [notionConnected, setNotionConnected] = useState(false);
  const [loadingPages, setLoadingPages] = useState(false);
  const [notionPages, setNotionPages] = useState<NotionPage[]>([]);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [ingesting, setIngesting] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [ingestProgress, setIngestProgress] = useState({ current: 0, total: 0 });
  const [pageIngestStatus, setPageIngestStatus] = useState<Record<string, 'pending' | 'processing' | 'completed' | 'error'>>({});
  const [ingestedPagesSummary, setIngestedPagesSummary] = useState<string[]>([]);
  async function handleConnectNotion() {
    try {
      let pid = productId;
      if (!pid) {
        pid = await ensureOrgTeamAndProduct();
      }
      if (!pid) {
        toast({ title: "Setup incomplete", description: "We couldn't create your product. Please try again.", variant: "destructive" });
        return;
      }
      
      // Create redirect URL to return to onboarding step 2 with auto-import flag
      const currentUrl = new URL(window.location.href);
      const redirectTo = `${currentUrl.origin}${currentUrl.pathname}?step=2&auto_import=true`;

      // Persist current product info before redirect to ensure rehydration
      try {
        localStorage.setItem(LS_KEYS.product, JSON.stringify({ name: productName, description: productDescription }));
      } catch {}
      
      const { data, error } = await supabase.functions.invoke("notion-oauth", {
        body: { product_id: pid, redirect_to: redirectTo },
      });
      if (error) throw error;
      const url = (data as any)?.auth_url;
      if (url) {
        window.location.href = url;
      } else {
        toast({ title: "Unable to initiate Notion OAuth", description: "Please try again.", variant: "destructive" });
      }
    } catch (e: any) {
      console.error(e);
      toast({ title: "Notion connect failed", description: e.message, variant: "destructive" });
    }
  }

  async function detectNotionIntegration() {
    if (!productId) return;
    try {
      const { data, error } = await supabase
        .from("integrations")
        .select("id, integration_type, product_id")
        .eq("product_id", productId)
        .eq("integration_type", "notion")
        .maybeSingle();
      if (!error && data?.id) setNotionConnected(true);
    } catch (e) {
      // ignore
    }
  }

  // Check for Notion connection on page load if returning from OAuth
useEffect(() => {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('notion_connected') === 'true') {
    setNotionConnected(true);
    
    // Auto-import all accessible pages if auto_import flag is set
    const shouldAutoImport = urlParams.get('auto_import') === 'true';
    
    (async () => {
      if (!productId) await ensureOrgTeamAndProduct();
      await detectNotionIntegration();
      
      if (shouldAutoImport) {
        // Auto-import all accessible pages
        await autoImportAllPages();
      }
    })();
    
    const message = shouldAutoImport 
      ? "Notion connected and all accessible pages imported automatically!"
      : "Notion connected! You can now manage your imported pages.";
    
    toast({ title: "Notion connected!", description: message, variant: "default" });
    
    // Clean up URL
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete('notion_connected');
    newUrl.searchParams.delete('auto_import');
    window.history.replaceState({}, '', newUrl.toString());
  }
}, [toast, productId]);

  useEffect(() => {
    detectNotionIntegration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

async function loadNotionPages() {
  setLoadingPages(true);
  try {
    let pid = productId;
    if (!pid) {
      pid = await ensureOrgTeamAndProduct();
      if (!pid) throw new Error('Product not ready. Please try again.');
    }

    // First get the integration_id for this product
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('id')
      .eq('product_id', pid)
      .eq('integration_type', 'notion')
      .maybeSingle();

    if (integrationError || !integration) {
      throw new Error('Notion integration not found. Please connect Notion first.');
    }

    const { data, error } = await supabase.functions.invoke('notion-sync', {
      body: { operation: 'list_pages', integration_id: integration.id },
    });
    if (error) throw error;
    const pages: any[] = (data as any)?.pages || (Array.isArray(data) ? data : []);
    const normalized: NotionPage[] = pages.map((p: any) => ({
      id: p.id,
      title: (() => {
        try {
          const props = p.properties || {};
          for (const key of Object.keys(props)) {
            const prop: any = (props as any)[key];
            if (prop?.type === 'title' && Array.isArray(prop.title) && prop.title.length > 0) {
              return prop.title.map((t: any) => t.plain_text).join('');
            }
          }
        } catch {}
        return p.title || p.id;
      })(),
      raw: p,
    }));
    setNotionPages(normalized);
    
    // Select all pages by default (for opt-out UX)
    setSelectedPageIds(normalized.map(p => p.id));
  } catch (e: any) {
    console.error(e);
    toast({ title: 'Failed to load Notion pages', description: e.message, variant: 'destructive' });
  } finally {
    setLoadingPages(false);
  }
}

// Auto-import function for initial connection
async function autoImportAllPages() {
  try {
    let pid = productId;
    if (!pid) {
      pid = await ensureOrgTeamAndProduct();
      if (!pid) throw new Error('Product not ready. Please try again.');
    }

    // First get the integration_id for this product
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('id')
      .eq('product_id', pid)
      .eq('integration_type', 'notion')
      .maybeSingle();

    if (integrationError || !integration) {
      throw new Error('Notion integration not found.');
    }

    // List all available pages
    const { data: pageData, error: pageError } = await supabase.functions.invoke('notion-sync', {
      body: { operation: 'list_pages', integration_id: integration.id },
    });
    if (pageError) throw pageError;
    
    const pages: any[] = (pageData as any)?.pages || (Array.isArray(pageData) ? pageData : []);
    const pageIds = pages.map((p: any) => p.id);
    
    if (pageIds.length === 0) {
      toast({ title: 'No pages found', description: 'No accessible Notion pages were found to import.', variant: 'default' });
      return;
    }

    // Import all pages
    const { data, error } = await supabase.functions.invoke('notion-sync', {
      body: { operation: 'ingest', integration_id: integration.id, page_ids: pageIds },
    });
    
    if (error) throw error;
    
    const result = data as any;
    if (result.success) {
      toast({ 
        title: 'Auto-import complete', 
        description: `Successfully imported ${pageIds.length} pages from your Notion workspace. You can manage them anytime.`, 
        variant: 'default' 
      });
    } else {
      throw new Error('Auto-import failed');
    }
  } catch (e: any) {
    console.error(e);
    toast({ title: 'Auto-import failed', description: e.message, variant: 'destructive' });
  }
}

async function updatePageSelection() {
  if (selectedPageIds.length === 0) {
    toast({ title: 'No pages selected', description: 'Please select at least one page to keep in your knowledge base.', variant: 'destructive' });
    return;
  }
  
  setIngesting(true);
  setIngestProgress({ current: 0, total: selectedPageIds.length });
  
  // Initialize page statuses
  const initialStatus: Record<string, 'pending' | 'processing' | 'completed' | 'error'> = {};
  selectedPageIds.forEach(id => initialStatus[id] = 'pending');
  setPageIngestStatus(initialStatus);
  
  try {
    let pid = productId;
    if (!pid) {
      pid = await ensureOrgTeamAndProduct();
      if (!pid) throw new Error('Product not ready. Please try again.');
    }

    // First get the integration_id for this product
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('id')
      .eq('product_id', pid)
      .eq('integration_type', 'notion')
      .maybeSingle();

    if (integrationError || !integration) {
      throw new Error('Notion integration not found. Please connect Notion first.');
    }

    const successfulPages: string[] = [];
    
    // For now, we'll re-import selected pages (in a real implementation, you'd want to manage which pages to remove)
    for (let i = 0; i < selectedPageIds.length; i++) {
      const pageId = selectedPageIds[i];
      
      // Update status to processing
      setPageIngestStatus(prev => ({ ...prev, [pageId]: 'processing' }));
      setIngestProgress({ current: i, total: selectedPageIds.length });
      
      try {
        const { data, error } = await supabase.functions.invoke('notion-sync', {
          body: { operation: 'ingest', integration_id: integration.id, page_ids: [pageId] },
        });
        
        if (error) throw error;
        
        const result = data as any;
        if (result.success) {
          setPageIngestStatus(prev => ({ ...prev, [pageId]: 'completed' }));
          const pageName = notionPages.find(p => p.id === pageId)?.title || `Page ${i + 1}`;
          successfulPages.push(pageName);
        } else {
          throw new Error('Processing failed');
        }
      } catch (pageError: any) {
        console.error(`Failed to process page ${pageId}:`, pageError);
        setPageIngestStatus(prev => ({ ...prev, [pageId]: 'error' }));
      }
    }
    
    setIngestProgress({ current: selectedPageIds.length, total: selectedPageIds.length });
    setIngestedPagesSummary(successfulPages);
    
    // Success toast with summary
    toast({ 
      title: 'Selection updated', 
      description: `Successfully processed ${successfulPages.length} of ${selectedPageIds.length} selected pages.`, 
      variant: 'default' 
    });
    
    // Close modal and clear selections after short delay
    setTimeout(() => {
      setImportModalOpen(false);
      setPageIngestStatus({});
    }, 2000);
    
  } catch (e: any) {
    console.error(e);
    toast({ title: 'Update failed', description: e.message, variant: 'destructive' });
  } finally {
    setIngesting(false);
  }
}

  // Step 3 – Connect tools
  const [connecting, setConnecting] = useState<string | null>(null);
  const [connected, setConnected] = useState<Record<string, boolean>>({});

  async function detectConnections() {
    if (!productId) return;
    try {
      const { data, error } = await supabase
        .from("integrations")
        .select("integration_type")
        .eq("product_id", productId);
      if (!error && Array.isArray(data)) {
        const map: Record<string, boolean> = {};
        data.forEach((row) => (map[row.integration_type as string] = true));
        setConnected(map);
      }
    } catch (e) {
      // ignore
    }
  }
  useEffect(() => {
    detectConnections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const oauthFunctions: Record<string, string> = {
    hubspot: "hubspot-oauth",
    linear: "linear-oauth",
    slack: "slack-oauth",
    teams: "teams-oauth",
    notion: "notion-oauth",
  };

  async function connectIntegration(type: keyof typeof oauthFunctions) {
    if (!productId) {
      toast({ title: "Create product first", description: "Click Next to create your workspace, then connect.", variant: "default" });
      return;
    }
    setConnecting(type);
    try {
      const fn = oauthFunctions[type];
      
      // Create redirect URL to return to onboarding step 3
      const currentUrl = new URL(window.location.href);
      const redirectTo = `${currentUrl.origin}${currentUrl.pathname}?step=3`;
      
      const { data, error } = await supabase.functions.invoke(fn, {
        body: { product_id: productId, redirect_to: redirectTo },
      });
      if (error) throw error;
      const url = (data as any)?.auth_url;
      if (url) window.location.href = url;
      else toast({ title: "Unable to start OAuth", description: `Try again for ${type}.`, variant: "destructive" });
    } catch (e: any) {
      console.error(e);
      toast({ title: "Connection failed", description: e.message, variant: "destructive" });
    } finally {
      setConnecting(null);
    }
  }

  // Review & Launch – finalize
  const [launching, setLaunching] = useState(false);

  async function performUploadsForProduct(pid: string) {
    // Upload queued files now that we have a product id
    for (const item of queuedFiles) {
      try {
        const path = `${pid}/${Date.now()}_${item.file.name}`;
        const { error: upErr } = await supabase.storage.from("documents").upload(path, item.file, {
          upsert: false,
        });
        if (upErr) throw upErr;
        // Insert record in documents table if exists
        try {
          await supabase.from("documents").insert({
            product_id: pid,
            file_path: path,
            name: item.file.name,
            file_type: item.file.type || 'application/octet-stream'
          });
        } catch (_) {
          // ignore if table/schema differs
        }
      } catch (e) {
        console.warn("Upload failed", e);
      }
    }
  }

  async function finalizeAndLaunch() {
    if (!user?.id) return;
    setLaunching(true);
    try {
      // Ensure org/team/product exist
      if (!productId) await ensureOrgTeamAndProduct();
      if (!productId) throw new Error("Product not ready");

      await performUploadsForProduct(productId);

      // Mark onboarding progress as completed - use upsert to ensure row exists
      try {
        await withRLSContext(user.id, async () => {
          await supabase
            .from("onboarding_progress")
            .upsert({ 
              user_id: user.id,
              organization_setup: true, 
              document_upload: true, 
              integration_setup: true, 
              completed: true 
            }, { onConflict: 'user_id' });
        });
      } catch (_) {
        // ignore if table/policies differ
      }

      // Set localStorage flag as fallback
      localStorage.setItem('vee-onboarding-completed', 'true');
      
      // Clear temporary onboarding step keys
      localStorage.removeItem('onboarding-step');
      localStorage.removeItem('onboarding-companyName');
      localStorage.removeItem('onboarding-role');
      localStorage.removeItem('onboarding-productName');
      localStorage.removeItem('onboarding-productDescription');

      toast({ title: "Welcome to Vee", description: "Generating your first battlecards, ICPs, and insights…" });
      
      // Navigate to dashboard using useNavigate
      navigate("/star-registry");
    } catch (e: any) {
      console.error(e);
      toast({ title: "Launch failed", description: e.message, variant: "destructive" });
    } finally {
      setLaunching(false);
    }
  }

  // UI helpers
  const brandInitial = (companyName || inferredCompany || "V").charAt(0).toUpperCase();

  const StepHeader = ({ icon: Icon, title, subtitle }: { icon: any; title: string; subtitle: string }) => (
    <div className="mb-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Icon className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      </div>
      <p className="text-muted-foreground mt-1">{subtitle}</p>
    </div>
  );

  const Stepper = () => (
    <div className="flex items-center gap-3 mb-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-2">
          <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
            step >= i ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          }`}>{i}</div>
          {i < 3 && <div className={`h-1 w-10 rounded ${step > i ? "bg-primary" : "bg-muted"}`} />}
        </div>
      ))}
    </div>
  );

  // Guard spinner — show while checking onboarding status, then reveal the wizard
  if (guardChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <main className="container mx-auto max-w-3xl px-4 py-8">
      <SEO
        title="Hyper‑slick Onboarding | Vee"
        description="Set up your company, flagship product, and connect tools. Be ready in minutes with Vee."
        canonicalPath="/onboarding"
      />

      <header className="mb-8">
        <h1 className="sr-only">Vee Onboarding</h1>
        <div className="text-center">
          <p className="text-sm text-muted-foreground">Welcome to Vee – Your AI GTM Co‑Pilot</p>
          <p className="text-base text-muted-foreground">Let’s set up your workspace so Vee can start building your go‑to‑market plan in minutes.</p>
        </div>
      </header>

      <Stepper />

      {step === 1 && (
        <Card className="animate-enter">
          <CardHeader>
            <CardTitle>Company & Role</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <StepHeader icon={Building2} title="Tell us about you" subtitle="We’ll personalize Vee for your role and brand." />

            <div className="grid gap-2">
              <label className="text-sm text-muted-foreground">Company name</label>
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Acme"
              />
            </div>

            <div className="grid gap-2">
              <label className="text-sm text-muted-foreground">Your role</label>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => {
                  const Icon = roleIconMap[r.id] ?? User2;
                  return (
                    <Button
                      key={r.id}
                      type="button"
                      variant={role === r.id ? "default" : "outline"}
                      onClick={() => setRole(r.id)}
                      className="hover-scale"
                    >
                      <Icon className="mr-2 h-4 w-4" />
                      {r.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-ds-16 border bg-card p-4 shadow-sm animate-scale-in">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-ds-12 bg-primary/10 text-primary flex items-center justify-center text-xl font-semibold">
                  {brandInitial}
                </div>
                <div>
                  <p className="font-medium text-foreground">{companyName || inferredCompany || "Your company"}</p>
                  <p className="text-xs text-muted-foreground">Preview of your workspace branding</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button onClick={() => setStep(2)} disabled={!companyName}>
                Next →
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card className="animate-enter">
          <CardHeader>
            <CardTitle>Flagship product / service</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <StepHeader icon={FileText} title="Tell us about your flagship" subtitle="You can add more later. We’ll start with your top priority." />

            <div className="grid gap-4">
              <div className="grid gap-2">
                <label className="text-sm text-muted-foreground">Product name (required)</label>
                <Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="e.g. Vee Platform" />
              </div>
              <div className="grid gap-2">
                <label className="text-sm text-muted-foreground">Short description</label>
                <RichTextArea value={productDescription} onChange={setProductDescription} placeholder="What does it do and for whom?" />
              </div>
            </div>

            <div
              className={`rounded-ds-16 border bg-card p-6 transition ${dragActive ? "border-primary" : ""}`}
              onDragEnter={onDrag}
              onDragOver={onDrag}
              onDragLeave={onDrag}
              onDrop={onDrop}
            >
              <div className="flex flex-col items-center justify-center text-center gap-3">
                <UploadCloud className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Drag & drop PDFs, Word, or Slides. You can also add from Notion.</p>
                <div>
                  <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer">
                    <input type="file" className="hidden" multiple onChange={onFileInput} />
                    <span>Choose files</span>
                  </label>
                </div>
              </div>
              {queuedFiles.length > 0 && (
                <div className="mt-4 grid gap-2">
                  {queuedFiles.map((f, i) => (
                    <div key={i} className="flex items-center justify-between rounded-ds-8 border p-2">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{f.file.name}</span>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeQueuedFile(i)}>Remove</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4">
              <label className="text-sm text-muted-foreground">Link knowledge bases</label>
              
              {/* Notion Integration */}
              <div className="rounded-ds-12 border p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <img {...getIntegrationIconProps('Notion')} className="h-6 w-6" />
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Notion</span>
                      {notionConnected && <div className="h-2 w-2 rounded-full bg-[#52c49d]" />}
                    </div>
                  </div>
                  {notionConnected ? (
                    <div className="text-right">
                      <span className="text-xs text-[#52c49d] font-medium uppercase tracking-wide">CONNECTED</span>
                    </div>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="bg-white text-black hover:bg-[#F8F8FF]"
                    onClick={handleConnectNotion} 
                    disabled={!productName || creatingProduct}
                  >
                    {notionConnected ? "Reconnect" : "Connect"} Notion
                  </Button>
                  {notionConnected && (
                    <Dialog open={importModalOpen} onOpenChange={setImportModalOpen}>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          className="bg-white text-black hover:bg-[#F8F8FF]"
                        >
                          Manage Imported Pages
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col">
                        <DialogHeader>
                          <DialogTitle>Manage Imported Notion Pages</DialogTitle>
                          <p className="text-sm text-muted-foreground">
                            All accessible pages were imported automatically. Uncheck pages you want to remove from your knowledge base.
                          </p>
                        </DialogHeader>
                        
                        <div className="flex-1 grid gap-4 overflow-hidden">
                          <div className="flex justify-between items-center">
                            <div className="flex gap-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={loadNotionPages} 
                                disabled={loadingPages}
                              >
                                {loadingPages ? "Loading…" : "Refresh Pages"}
                              </Button>
                              {selectedPageIds.length > 0 && (
                                <span className="text-sm text-muted-foreground flex items-center">
                                  {selectedPageIds.length} selected
                                </span>
                              )}
                            </div>
                            <Button 
                              size="sm" 
                              onClick={updatePageSelection} 
                              disabled={selectedPageIds.length === 0 || ingesting}
                              className="bg-primary text-primary-foreground"
                            >
                              {ingesting ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Processing {ingestProgress.current}/{ingestProgress.total}
                                </>
                              ) : (
                                `Update Selection (${selectedPageIds.length} pages)`
                              )}
                            </Button>
                          </div>

                          {ingesting && (
                            <div className="rounded-ds-8 border p-3 bg-muted/30">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium">Updating page selection...</span>
                                <span className="text-sm text-muted-foreground">
                                  {ingestProgress.current} of {ingestProgress.total}
                                </span>
                              </div>
                              <Progress value={(ingestProgress.current / Math.max(ingestProgress.total, 1)) * 100} className="h-2" />
                            </div>
                          )}
                          
                          <div className="flex-1 overflow-auto rounded-ds-8 border">
                            {loadingPages ? (
                              <div className="flex items-center justify-center p-8">
                                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                                <span>Loading Notion pages...</span>
                              </div>
                            ) : notionPages.length === 0 ? (
                              <div className="p-8 text-center text-muted-foreground">
                                <p>No pages found. Click "Refresh Pages" to fetch your latest Notion content.</p>
                              </div>
                            ) : (
                              <div className="divide-y">
                                {notionPages.map((page, index) => (
                                  <label 
                                    key={page.id} 
                                    className="flex items-center gap-3 p-3 hover:bg-muted/50 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={selectedPageIds.includes(page.id)}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setSelectedPageIds((prev) =>
                                          checked ? [...prev, page.id] : prev.filter((id) => id !== page.id)
                                        );
                                      }}
                                      className="rounded"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium truncate">
                                          {page.title || `Untitled Page ${index + 1}`}
                                        </span>
                                        {pageIngestStatus[page.id] && (
                                          <Badge 
                                            variant={
                                              pageIngestStatus[page.id] === 'completed' ? 'default' :
                                              pageIngestStatus[page.id] === 'error' ? 'destructive' :
                                              'secondary'
                                            }
                                            className="text-xs"
                                          >
                                            {pageIngestStatus[page.id]}
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>

              {/* Separator */}
              <div className="border-t" />

              {/* Confluence Integration */}
              <div className="rounded-ds-12 border p-4 opacity-60">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <img {...getIntegrationIconProps('Confluence')} className="h-6 w-6" />
                    <span className="font-medium">Confluence</span>
                  </div>
                  <div className="text-right">
                     <ComingSoonTag />
                  </div>
                </div>
                <Button 
                  type="button" 
                  variant="outline" 
                  className="bg-white text-black"
                  disabled
                >
                  Connect Confluence
                </Button>
              </div>
            </div>

            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button
                onClick={async () => {
                  await ensureOrgTeamAndProduct();
                  if (productId) setStep(3);
                  else setStep(3); // proceed; UI will handle connect gating
                }}
                disabled={!productName || creatingProduct}
              >
                {creatingProduct ? "Setting up…" : "Next →"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card className="animate-enter">
          <CardHeader>
            <CardTitle>Connect your tools</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <StepHeader icon={VeeRocket} title="Supercharge Vee" subtitle="Connect CRM, dev tools, and comms to keep your GTM live." />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
              { key: "hubspot", label: "HubSpot", icon: getIntegrationIconProps('HubSpot').src }, 
                { key: "linear", label: "Linear", icon: getIntegrationIconProps('Linear').src }, 
                { key: "slack", label: "Slack", icon: getIntegrationIconProps('Slack').src }, 
                { key: "teams", label: "MS Teams", icon: getIntegrationIconProps('MS Teams').src }
              ].map((it) => (
                <div key={it.key} className="flex items-center justify-between rounded-ds-12 border p-4">
                  <div className="flex items-center gap-3">
                    <img src={it.icon} alt={it.label} className="h-6 w-6" />
                    <span className="font-medium text-foreground">{it.label}</span>
                    {connected[it.key] && <div className="h-2 w-2 rounded-full bg-[#52c49d]" />}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant={connected[it.key] ? "secondary" : "outline"} onClick={() => connectIntegration(it.key as any)} disabled={connecting === it.key}>
                      {connecting === it.key ? "Connecting…" : connected[it.key] ? "Reconnect" : "Connect"}
                    </Button>
                  </div>
                </div>
              ))}
              
              {/* Productboard tile */}
              <div className="flex items-center justify-between rounded-ds-12 border p-4 opacity-60">
                <div className="flex items-center gap-3">
                  <img {...getIntegrationIconProps('Productboard')} className="h-6 w-6" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  <span className="font-medium text-foreground">Productboard</span>
                </div>
                <ComingSoonTag />
              </div>
              {/* Google Drive tile */}
              <div className="flex items-center justify-between rounded-ds-12 border p-4 opacity-60">
                <div className="flex items-center gap-3">
                  <img {...getIntegrationIconProps('Google Drive')} className="h-6 w-6" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  <span className="font-medium text-foreground">Google Drive</span>
                </div>
                <ComingSoonTag />
              </div>
              <div className="flex items-center justify-between rounded-ds-12 border p-4 opacity-60">
                <div className="flex items-center gap-3">
                  <img {...getIntegrationIconProps('Confluence')} className="h-6 w-6" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  <span className="font-medium text-foreground">Confluence</span>
                </div>
                <ComingSoonTag />
              </div>
            </div>

            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => setStep(4)}>Finish Setup →</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 4 && (
        <Card className="animate-enter">
          <CardHeader>
            <CardTitle>Review & Launch</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            <StepHeader icon={VeeCircleCheck} title="You're ready to launch" subtitle="We’ll generate your first battlecards, ICPs, and GTM insights." />

            <div className="grid gap-3">
              <div className="rounded-ds-12 border p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Company & Role</p>
                  <p className="font-medium">{companyName} — {roles.find((r) => r.id === role)?.label}</p>
                </div>
                <Badge>Ready</Badge>
              </div>
              <div className="rounded-ds-12 border p-3">
                <p className="text-sm text-muted-foreground">Primary Product</p>
                <p className="font-medium">{productName}</p>
                {productDescription && <p className="text-sm text-muted-foreground mt-1">{productDescription}</p>}
                <div className="mt-2 flex items-center gap-2">
                  {queuedFiles.length > 0 && <Badge variant="secondary">{queuedFiles.length} files queued</Badge>}
                  {notionConnected && <Badge variant="secondary">Notion linked</Badge>}
                </div>
              </div>
              <div className="rounded-ds-12 border p-3">
                <p className="text-sm text-muted-foreground">Connected Apps</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {Object.keys(connected).filter((k) => connected[k]).length === 0 ? (
                    <Badge variant="outline">None yet</Badge>
                  ) : (
                    Object.keys(connected)
                      .filter((k) => connected[k])
                      .map((k) => <Badge key={k} variant="secondary">{k}</Badge>)
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Progress value={productId ? 100 : creatingProduct ? 60 : 30} />
              <p className="text-xs text-muted-foreground">{launching ? "Launching…" : "All set. Launch when ready."}</p>
            </div>

            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button onClick={finalizeAndLaunch} disabled={launching}>
                {launching ? "Launching…" : "Launch Vee"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
