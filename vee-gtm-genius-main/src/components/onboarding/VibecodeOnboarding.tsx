import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { withRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";
import { getIntegrationIcon } from "@/lib/integrationIcons";
import { X, ArrowRight, ChevronLeft, Globe, FileText } from "@/components/icons/ds";
import { Loader2, UploadCloud } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import SEO from "@/components/SEO";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const roles = [
  { id: "executive", label: "Executive" },
  { id: "product", label: "Product" },
  { id: "marketing", label: "Marketing" },
  { id: "sales", label: "Sales" },
  { id: "other", label: "Other" },
];

const LS_KEYS = {
  step: "vee-onboarding-step",
  product: "vee-onboarding-product",
  productId: "vee-onboarding-product-id",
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

const LAUNCH_MESSAGES = [
  "Mapping your ICP...",
  "Generating personas...",
  "Analysing competitors...",
  "Building battlecards...",
  "Calibrating GTM engine...",
];

const integrations = [
  { id: "hubspot", label: "HubSpot", hasOAuth: true },
  { id: "linear", label: "Linear", hasOAuth: true },
  { id: "slack", label: "Slack", hasOAuth: true },
  { id: "teams", label: "MS Teams", hasOAuth: true },
  { id: "notion", label: "Notion", hasOAuth: true },
  { id: "jira", label: "Jira", hasOAuth: false },
  { id: "github", label: "GitHub", hasOAuth: false },
  { id: "salesforce", label: "Salesforce", hasOAuth: false },
  { id: "zendesk", label: "Zendesk", hasOAuth: false },
  { id: "intercom", label: "Intercom", hasOAuth: false },
  { id: "productboard", label: "Productboard", hasOAuth: false },
  { id: "amplitude", label: "Amplitude", hasOAuth: false },
];

export default function VibecodeOnboarding() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // ── Onboarding Guard ──────────────────────────────────────────────────────
  const [guardChecking, setGuardChecking] = useState(true);

  useEffect(() => {
    if (localStorage.getItem("vee-onboarding-completed") === "true") {
      navigate("/star-registry", { replace: true });
      return;
    }
    if (!user?.id) {
      setGuardChecking(false);
      return;
    }
    withRLSContext(user.id, async () => {
      const { data } = await supabase
        .from("onboarding_progress")
        .select("completed")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data?.completed) {
        localStorage.setItem("vee-onboarding-completed", "true");
        navigate("/star-registry", { replace: true });
      } else {
        setGuardChecking(false);
      }
    }).catch(() => {
      setGuardChecking(false);
    });
  }, [user?.id]);
  // ── End Guard ─────────────────────────────────────────────────────────────

  const [step, setStep] = useState<number>(() => {
    const s = Number(localStorage.getItem(LS_KEYS.step) || 1);
    return Math.min(Math.max(s, 1), 4);
  });

  useEffect(() => {
    localStorage.setItem(LS_KEYS.step, String(step));
  }, [step]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const stepParam = Number(url.searchParams.get("step"));
    if (stepParam && stepParam >= 1 && stepParam <= 4) {
      setStep(stepParam);
    }
  }, []);

  // Step 1
  const inferredCompany = useMemo(() => {
    const email: string | undefined =
      user?.primaryEmailAddress?.emailAddress ??
      user?.emailAddresses?.[0]?.emailAddress;
    if (!email || !email.includes("@")) return "";
    const domain = email.split("@")[1] || "";
    const base = domain.replace(/\..*$/, "");
    if (!base) return "";
    return base.charAt(0).toUpperCase() + base.slice(1);
  }, [user]);

  const [siteUrl, setSiteUrl] = useState("");
  const [companyName, setCompanyName] = useState<string>("");
  const [role, setRole] = useState<string>(roles[0].id);

  useEffect(() => {
    if (!companyName && inferredCompany) setCompanyName(inferredCompany);
  }, [inferredCompany, companyName]);

  // Step 2
  const [productName, setProductName] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEYS.product) || "{}")?.name || "";
    } catch {
      return "";
    }
  });
  const [productDescription, setProductDescription] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEYS.product) || "{}")?.description || "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    localStorage.setItem(
      LS_KEYS.product,
      JSON.stringify({ name: productName, description: productDescription })
    );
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
    const filtered = files.filter(
      (f) => allowed.includes(f.type) || f.name.endsWith(".md")
    );
    if (filtered.length !== files.length) {
      toast({
        title: "Some files were skipped",
        description: "Only PDFs, Docs, Slides, and text/markdown are supported.",
        variant: "default",
      });
    }
    setQueuedFiles((prev) => [...prev, ...filtered.map((file) => ({ file }))]);
  };
  const removeQueuedFile = (index: number) => {
    setQueuedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const [orgId, setOrgId] = useState<string | null>(null);
  const [productId, setProductId] = useState<string | null>(
    () => localStorage.getItem(LS_KEYS.productId)
  );
  useEffect(() => {
    if (productId) localStorage.setItem(LS_KEYS.productId, productId);
  }, [productId]);
  const [creatingProduct, setCreatingProduct] = useState(false);

  async function ensureOrgTeamAndProduct(): Promise<string | null> {
    if (!user?.id) return null;
    if (productId) return productId;
    setCreatingProduct(true);
    try {
      let createdPid: string | null = null;
      await withRLSContext(user.id, async () => {
        const { data: combo, error: rpcError } = await (supabase as any).rpc(
          "ensure_workspace_for_user_clerk",
          {
            org_name: companyName || inferredCompany || "My Organization",
            product_name: productName || "Primary Product",
            user_id: user.id,
          }
        );
        if (rpcError) throw rpcError;
        const comboAny: any = Array.isArray(combo) ? combo?.[0] : combo;
        const newOrgId = comboAny?.organization_id || null;
        const newProductId = comboAny?.product_id || null;
        setOrgId(newOrgId);
        setProductId(newProductId);
        if (newProductId) {
          try {
            localStorage.setItem(LS_KEYS.productId, newProductId);
          } catch {}
        }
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

  // Notion
  const [notionConnected, setNotionConnected] = useState(false);
  const [loadingPages, setLoadingPages] = useState(false);
  const [notionPages, setNotionPages] = useState<NotionPage[]>([]);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [ingesting, setIngesting] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [ingestProgress, setIngestProgress] = useState({ current: 0, total: 0 });
  const [pageIngestStatus, setPageIngestStatus] = useState<
    Record<string, "pending" | "processing" | "completed" | "error">
  >({});
  const [ingestedPagesSummary, setIngestedPagesSummary] = useState<string[]>([]);

  async function handleConnectNotion() {
    try {
      let pid = productId;
      if (!pid) pid = await ensureOrgTeamAndProduct();
      if (!pid) {
        toast({ title: "Setup incomplete", description: "We couldn't create your product. Please try again.", variant: "destructive" });
        return;
      }
      const currentUrl = new URL(window.location.href);
      const redirectTo = `${currentUrl.origin}${currentUrl.pathname}?step=2&auto_import=true`;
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

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("notion_connected") === "true") {
      setNotionConnected(true);
      const shouldAutoImport = urlParams.get("auto_import") === "true";
      (async () => {
        if (!productId) await ensureOrgTeamAndProduct();
        await detectNotionIntegration();
        if (shouldAutoImport) await autoImportAllPages();
      })();
      const message = shouldAutoImport
        ? "Notion connected and all accessible pages imported automatically!"
        : "Notion connected! You can now manage your imported pages.";
      toast({ title: "Notion connected!", description: message, variant: "default" });
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete("notion_connected");
      newUrl.searchParams.delete("auto_import");
      window.history.replaceState({}, "", newUrl.toString());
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
        if (!pid) throw new Error("Product not ready. Please try again.");
      }
      const { data: integration, error: integrationError } = await supabase
        .from("integrations")
        .select("id")
        .eq("product_id", pid)
        .eq("integration_type", "notion")
        .maybeSingle();
      if (integrationError || !integration) {
        throw new Error("Notion integration not found. Please connect Notion first.");
      }
      const { data, error } = await supabase.functions.invoke("notion-sync", {
        body: { operation: "list_pages", integration_id: integration.id },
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
              if (prop?.type === "title" && Array.isArray(prop.title) && prop.title.length > 0) {
                return prop.title.map((t: any) => t.plain_text).join("");
              }
            }
          } catch {}
          return p.title || p.id;
        })(),
        raw: p,
      }));
      setNotionPages(normalized);
      setSelectedPageIds(normalized.map((p) => p.id));
    } catch (e: any) {
      console.error(e);
      toast({ title: "Failed to load Notion pages", description: e.message, variant: "destructive" });
    } finally {
      setLoadingPages(false);
    }
  }

  async function autoImportAllPages() {
    try {
      let pid = productId;
      if (!pid) {
        pid = await ensureOrgTeamAndProduct();
        if (!pid) throw new Error("Product not ready. Please try again.");
      }
      const { data: integration, error: integrationError } = await supabase
        .from("integrations")
        .select("id")
        .eq("product_id", pid)
        .eq("integration_type", "notion")
        .maybeSingle();
      if (integrationError || !integration) throw new Error("Notion integration not found.");
      const { data: pageData, error: pageError } = await supabase.functions.invoke("notion-sync", {
        body: { operation: "list_pages", integration_id: integration.id },
      });
      if (pageError) throw pageError;
      const pages: any[] = (pageData as any)?.pages || (Array.isArray(pageData) ? pageData : []);
      const pageIds = pages.map((p: any) => p.id);
      if (pageIds.length === 0) {
        toast({ title: "No pages found", description: "No accessible Notion pages were found to import.", variant: "default" });
        return;
      }
      const { data, error } = await supabase.functions.invoke("notion-sync", {
        body: { operation: "ingest", integration_id: integration.id, page_ids: pageIds },
      });
      if (error) throw error;
      const result = data as any;
      if (result.success) {
        toast({ title: "Auto-import complete", description: `Successfully imported ${pageIds.length} pages from your Notion workspace. You can manage them anytime.`, variant: "default" });
      } else {
        throw new Error("Auto-import failed");
      }
    } catch (e: any) {
      console.error(e);
      toast({ title: "Auto-import failed", description: e.message, variant: "destructive" });
    }
  }

  async function updatePageSelection() {
    if (selectedPageIds.length === 0) {
      toast({ title: "No pages selected", description: "Please select at least one page to keep in your knowledge base.", variant: "destructive" });
      return;
    }
    setIngesting(true);
    setIngestProgress({ current: 0, total: selectedPageIds.length });
    const initialStatus: Record<string, "pending" | "processing" | "completed" | "error"> = {};
    selectedPageIds.forEach((id) => (initialStatus[id] = "pending"));
    setPageIngestStatus(initialStatus);
    try {
      let pid = productId;
      if (!pid) {
        pid = await ensureOrgTeamAndProduct();
        if (!pid) throw new Error("Product not ready. Please try again.");
      }
      const { data: integration, error: integrationError } = await supabase
        .from("integrations")
        .select("id")
        .eq("product_id", pid)
        .eq("integration_type", "notion")
        .maybeSingle();
      if (integrationError || !integration) {
        throw new Error("Notion integration not found. Please connect Notion first.");
      }
      const successfulPages: string[] = [];
      for (let i = 0; i < selectedPageIds.length; i++) {
        const pageId = selectedPageIds[i];
        setPageIngestStatus((prev) => ({ ...prev, [pageId]: "processing" }));
        setIngestProgress({ current: i, total: selectedPageIds.length });
        try {
          const { data, error } = await supabase.functions.invoke("notion-sync", {
            body: { operation: "ingest", integration_id: integration.id, page_ids: [pageId] },
          });
          if (error) throw error;
          const result = data as any;
          if (result.success) {
            setPageIngestStatus((prev) => ({ ...prev, [pageId]: "completed" }));
            const pageName = notionPages.find((p) => p.id === pageId)?.title || `Page ${i + 1}`;
            successfulPages.push(pageName);
          } else {
            throw new Error("Processing failed");
          }
        } catch (pageError: any) {
          console.error(`Failed to process page ${pageId}:`, pageError);
          setPageIngestStatus((prev) => ({ ...prev, [pageId]: "error" }));
        }
      }
      setIngestProgress({ current: selectedPageIds.length, total: selectedPageIds.length });
      setIngestedPagesSummary(successfulPages);
      toast({ title: "Selection updated", description: `Successfully processed ${successfulPages.length} of ${selectedPageIds.length} selected pages.`, variant: "default" });
      setTimeout(() => {
        setImportModalOpen(false);
        setPageIngestStatus({});
      }, 2000);
    } catch (e: any) {
      console.error(e);
      toast({ title: "Update failed", description: e.message, variant: "destructive" });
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

  // Review & Launch
  const [launching, setLaunching] = useState(false);
  const [launchMsgIdx, setLaunchMsgIdx] = useState(0);

  useEffect(() => {
    if (!launching) return;
    const interval = setInterval(() => {
      setLaunchMsgIdx((i) => (i + 1) % LAUNCH_MESSAGES.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [launching]);

  async function performUploadsForProduct(pid: string) {
    for (const item of queuedFiles) {
      try {
        const path = `${pid}/${Date.now()}_${item.file.name}`;
        const { error: upErr } = await supabase.storage
          .from("documents")
          .upload(path, item.file, { upsert: false });
        if (upErr) throw upErr;
        try {
          await supabase.from("documents").insert({
            product_id: pid,
            file_path: path,
            name: item.file.name,
            file_type: item.file.type || "application/octet-stream",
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
      if (!productId) await ensureOrgTeamAndProduct();
      if (!productId) throw new Error("Product not ready");
      await performUploadsForProduct(productId);
      try {
        await withRLSContext(user.id, async () => {
          await supabase
            .from("onboarding_progress")
            .upsert(
              {
                user_id: user.id,
                organization_setup: true,
                document_upload: true,
                integration_setup: true,
                completed: true,
              },
              { onConflict: "user_id" }
            );
        });
      } catch (_) {
        // ignore if table/policies differ
      }
      localStorage.setItem("vee-onboarding-completed", "true");
      localStorage.removeItem("onboarding-step");
      localStorage.removeItem("onboarding-companyName");
      localStorage.removeItem("onboarding-role");
      localStorage.removeItem("onboarding-productName");
      localStorage.removeItem("onboarding-productDescription");
      toast({ title: "Welcome to Vee", description: "Generating your first battlecards, ICPs, and insights…" });
      navigate("/star-registry");
    } catch (e: any) {
      console.error(e);
      toast({ title: "Launch failed", description: e.message, variant: "destructive" });
    } finally {
      setLaunching(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (guardChecking) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-[#0c0c1d] via-[#323052] to-[#0c0c1d] flex items-center justify-center">
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-2 border-[#594CE8]/30 border-t-[#594CE8] animate-spin" />
          <div className="absolute inset-0 rounded-full shadow-[0_0_20px_rgba(139,92,246,0.4)] animate-pulse" />
        </div>
      </div>
    );
  }

  if (launching) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0c0c1d] via-[#323052] to-[#0c0c1d] flex items-center justify-center">
        <SEO title="Launching Vee" />
        <div className="flex flex-col items-center gap-6 text-center px-4">
          <div className="relative">
            <VeeCircleCheck className="w-16 h-16 text-[#52c49d]" />
            <div className="absolute inset-0 rounded-full shadow-[0_0_30px_rgba(74,222,128,0.4)] animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold text-corp-violet-white">Building your GTM Brain...</h2>
          <div className="w-64 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-[#594CE8] rounded-full animate-[pulse_1.5s_ease-in-out_infinite] w-3/4" />
          </div>
          <p className="text-corp-violet-white/60 text-sm min-h-[1.5rem] transition-all">{LAUNCH_MESSAGES[launchMsgIdx]}</p>
        </div>
      </div>
    );
  }

  // Step dots (steps 1–3)
  const StepDots = () => (
    <div className="flex items-center justify-center gap-2 mb-8">
      {[1, 2, 3].map((i) => (
        <React.Fragment key={i}>
          {i > 1 && <div className="h-px bg-white/10 w-6" />}
          <div
            className={`rounded-full transition-all duration-300 ${
              step === i
                ? "bg-[#594CE8] w-6 h-2"
                : step > i
                ? "bg-[#594CE8]/60 w-2 h-2"
                : "bg-white/20 w-2 h-2"
            }`}
          />
        </React.Fragment>
      ))}
    </div>
  );

  // ── Step 1 ─────────────────────────────────────────────────────────────────
  if (step === 1) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0c0c1d] via-[#323052] to-[#0c0c1d] flex flex-col items-center justify-center px-4 py-16">
        <SEO title="Welcome to Vee" />
        {/* Wordmark */}
        <div className="mb-10 flex flex-col items-center gap-2">
          <img
            src="/lovable-uploads/Vee_symbol-color.svg"
            alt="Vee"
            className="h-10 w-10 brightness-0 invert"
          />
        </div>

        <StepDots />

        <div className="w-full max-w-lg flex flex-col items-center text-center gap-3 mb-10">
          <h1 className="text-4xl font-bold text-corp-violet-white leading-tight">
            I'm ready to build your<br />GTM engine.
          </h1>
          <p className="text-corp-violet-white/60 text-lg">
            Give me the URL of the website for your product/service and I'll start learning.
          </p>
        </div>

        {/* Input panel */}
        <div className="w-full max-w-lg bg-white/5 backdrop-blur-2xl border border-white/10 rounded-ds-16 shadow-card-lg p-6 flex flex-col gap-4">
          {/* URL input */}
          <div className="relative flex items-center">
            <Globe className="absolute left-3 w-4 h-4 text-corp-violet-white/30" />
            {siteUrl && (
              <span className="absolute left-9 w-2 h-2 rounded-full bg-[#594CE8] animate-pulse" />
            )}
            <input
              type="url"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              placeholder="https://yourcompany.com"
              className={`bg-white/5 border border-white/20 rounded-ds-12 py-3 text-corp-violet-white placeholder-white/30 focus:border-[#594CE8] focus:ring-1 focus:ring-[#594CE8]/50 outline-none transition-all w-full ${siteUrl ? "pl-12" : "pl-10"}`}
            />
          </div>

          <button
            onClick={() => setStep(2)}
            className="bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white rounded-ds-12 px-8 py-3 font-medium transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(139,92,246,0.5)] flex items-center justify-center gap-2 mt-1"
          >
            Start building <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-corp-violet-white/30 text-xs">
          Vee will start learning from your site immediately.
        </p>
      </div>
    );
  }

  // ── Step 2 ─────────────────────────────────────────────────────────────────
  if (step === 2) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0c0c1d] via-[#323052] to-[#0c0c1d] flex flex-col items-center justify-center px-4 py-16">
        <SEO title="Your Knowledge — Vee" />
        <StepDots />

        <div className="w-full max-w-xl flex flex-col items-center text-center gap-2 mb-8">
          <h1 className="text-3xl font-bold text-corp-violet-white leading-tight">Tell me about your product.</h1>
          <p className="text-corp-violet-white/60 text-base max-w-sm">
            Give Vee a name, a description, and any documents or knowledge sources it should learn from. The more context you share, the smarter your GTM engine will be.
          </p>
        </div>

        <div className="w-full max-w-xl bg-white/5 backdrop-blur-2xl border border-white/10 rounded-ds-16 shadow-card-lg p-8 flex flex-col gap-6">

          {/* Product name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-corp-violet-white/40 uppercase tracking-widest">Product name</label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Vee"
              className="bg-white/5 border border-white/20 rounded-ds-12 px-4 py-3 text-corp-violet-white placeholder-white/30 focus:border-[#594CE8] focus:ring-1 focus:ring-[#594CE8]/50 outline-none transition-all w-full"
            />
          </div>

          {/* Product description */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-corp-violet-white/40 uppercase tracking-widest">What does it do and for whom?</label>
            <textarea
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              placeholder="e.g. An AI-powered GTM platform for B2B product and marketing teams."
              rows={4}
              className="bg-white/5 border border-white/20 rounded-ds-12 px-4 py-3 text-corp-violet-white placeholder-white/30 focus:border-[#594CE8] focus:ring-1 focus:ring-[#594CE8]/50 outline-none transition-all w-full resize-none"
            />
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-corp-violet-white/30 text-xs uppercase tracking-widest">Add knowledge sources</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {/* Dropzone */}
          <div
            onDragEnter={onDrag}
            onDragOver={onDrag}
            onDragLeave={onDrag}
            onDrop={onDrop}
            className={`relative border-2 border-dashed rounded-ds-12 p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
              dragActive
                ? "border-[#594CE8] bg-[#594CE8]/5"
                : "border-white/20 hover:border-white/30 bg-white/[0.02]"
            }`}
            onClick={() => document.getElementById("vibe-file-input")?.click()}
          >
            <UploadCloud className="w-7 h-7 text-corp-violet-white/40" />
            <p className="text-corp-violet-white/60 text-sm font-medium">Drop files here or click to upload</p>
            <p className="text-corp-violet-white/30 text-xs">PDFs, Docs, Slides, Markdown</p>
            <input
              id="vibe-file-input"
              type="file"
              multiple
              className="hidden"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
              onChange={onFileInput}
            />
          </div>

          {/* Queued files */}
          {queuedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {queuedFiles.map((f, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 bg-white/10 text-corp-violet-white/80 text-xs rounded-full px-3 py-1"
                >
                  <FileText className="w-3 h-3" />
                  {f.file.name.length > 22 ? f.file.name.slice(0, 20) + "…" : f.file.name}
                  <button
                    onClick={() => removeQueuedFile(i)}
                    className="ml-1 text-corp-violet-white/40 hover:text-corp-violet-white transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Notion connect */}
          <button
            onClick={handleConnectNotion}
            className={`flex items-center gap-3 border rounded-ds-12 px-4 py-3 text-sm transition-all ${
              notionConnected
                ? "bg-[#52c49d]/10 border-[#52c49d]/40 text-[#52c49d]"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-corp-violet-white/70 hover:text-corp-violet-white"
            }`}
          >
            {/* Notion logo — white SVG */}
            <svg width="18" height="18" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="flex-shrink-0">
              <path d="M6.5 7.5C10.5 10.8 12 10.5 19.7 10L77.2 6.2C78.7 6.2 77.5 7.7 76.7 8L67.2 14.7C65.7 15.7 63.7 16.7 60.2 17.2L8.7 20.7C7 20.7 6.2 19.7 6.5 17.5V7.5Z" fill="white"/>
              <path d="M13 26.5V86.5C13 90 14.8 91.2 18.8 91L80.3 87.5C84.3 87.2 85.3 84.7 85.3 81.5V22C85.3 18.7 83.5 17 80.5 17.2L16.5 21C13.5 21.2 13 22.7 13 26.5Z" fill="white" fillOpacity="0.1"/>
              <path d="M13 26.5V86.5C13 90 14.8 91.2 18.8 91L80.3 87.5C84.3 87.2 85.3 84.7 85.3 81.5V22C85.3 18.7 83.5 17 80.5 17.2L16.5 21C13.5 21.2 13 22.7 13 26.5Z" stroke="white" strokeWidth="2"/>
              <path d="M36 32.5L36 72.5M36 32.5L62.5 68V32.5M36 32.5H62.5" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            {notionConnected ? (
              <><VeeCircleCheck className="w-4 h-4 text-[#52c49d]" /> Notion connected</>
            ) : (
              "Connect Notion"
            )}
          </button>

          {/* Confluence coming soon */}
          <button
            disabled
            className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-ds-12 px-4 py-3 text-corp-violet-white/25 text-sm cursor-not-allowed"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="flex-shrink-0 opacity-40">
              <path d="M2.2 16.4c-.3.5-.1 1.1.4 1.4l6.6 3.8c.5.3 1.1.1 1.4-.4l2.4-4.1-8-4.6-2.8 3.9zm19.6-8.8c.3-.5.1-1.1-.4-1.4L14.8.4c-.5-.3-1.1-.1-1.4.4l-2.4 4.1 8 4.6 2.8-3.9zM12 7.8L4 12l8 4.2 8-4.2-8-4.2z" fill="currentColor"/>
            </svg>
            Confluence
            <span className="ml-auto text-[10px] bg-white/10 text-corp-violet-white/30 rounded-full px-2 py-0.5">soon</span>
          </button>

          {/* Node viz strip */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center gap-1.5">
              <div className="relative w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                <FileText className="w-3.5 h-3.5 text-corp-violet-white/50" />
                {queuedFiles.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#594CE8] animate-pulse" />
                )}
              </div>
              {notionConnected && (
                <div className="relative w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="text-[10px] text-corp-violet-white font-bold">N</span>
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#52c49d] animate-pulse" />
                </div>
              )}
            </div>
            <div className="flex-1 border-t-2 border-dashed border-[#594CE8]/50 animate-pulse" />
            <div className="w-8 h-8 rounded-full bg-[#594CE8] shadow-[0_0_20px_rgba(139,92,246,0.5)] flex items-center justify-center">
              <CustomBoltIcon className="w-4 h-4" color="#FFFFFF" />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setStep(1)}
              className="bg-white/5 hover:bg-white/10 text-corp-violet-white/60 hover:text-corp-violet-white rounded-ds-12 px-6 py-3 transition-all border border-white/10 flex items-center gap-2 text-sm"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={async () => {
                await ensureOrgTeamAndProduct();
                setStep(3);
              }}
              disabled={creatingProduct}
              className="bg-[#594CE8] hover:bg-[#594CE8] disabled:opacity-60 text-corp-violet-white rounded-ds-12 px-8 py-3 font-medium transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(139,92,246,0.5)] flex items-center gap-2"
            >
              {creatingProduct ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Creating…</>
              ) : (
                <>Continue <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 3 ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0c0c1d] via-[#323052] to-[#0c0c1d] flex flex-col items-center justify-center px-4 py-16">
      <SEO title="Connect your stack — Vee" />
      <StepDots />

      <div className="w-full max-w-2xl flex flex-col items-center text-center gap-2 mb-8">
        <h1 className="text-3xl font-bold text-corp-violet-white leading-tight">
          I need to see your live data to stay aligned.
        </h1>
        <p className="text-corp-violet-white/60">Which of these do you use?</p>
      </div>

      <div className="w-full max-w-2xl bg-white/5 backdrop-blur-2xl border border-white/10 rounded-ds-16 shadow-card-lg p-6">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {integrations.map((intg) => {
            const isConnected = connected[intg.id];
            const isConnecting = connecting === intg.id;
            const IconEl = getIntegrationIcon(intg.label);
            return (
              <button
                key={intg.id}
                onClick={() => {
                  if (intg.hasOAuth) {
                    connectIntegration(intg.id as keyof typeof oauthFunctions);
                  } else {
                    setConnected((prev) => ({ ...prev, [intg.id]: !prev[intg.id] }));
                  }
                }}
                disabled={isConnecting}
                className={`flex flex-col items-center gap-2 rounded-ds-12 p-4 cursor-pointer transition-all border text-center ${
                  isConnected
                    ? "border-[#594CE8]/60 bg-[#594CE8]/10 shadow-[0_0_15px_rgba(139,92,246,0.25)]"
                    : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"
                }`}
              >
                {IconEl ? (
                  <img src={IconEl} alt={intg.label} className="w-8 h-8 object-contain" />
                ) : (
                  <div className="w-8 h-8 rounded-ds-8 bg-white/10 flex items-center justify-center text-corp-violet-white/50 text-xs font-bold">
                    {intg.label.slice(0, 2)}
                  </div>
                )}
                <span className="text-corp-violet-white text-sm font-medium">{intg.label}</span>
                {isConnecting ? (
                  <span className="flex items-center gap-1 text-[#594CE8] text-xs">
                    <Loader2 className="w-3 h-3 animate-spin" /> Connecting
                  </span>
                ) : isConnected ? (
                  <span className="flex items-center gap-1 text-[#52c49d] text-xs">
                    <VeeCircleCheck className="w-3 h-3" /> Connected
                  </span>
                ) : (
                  <span className="text-corp-violet-white/30 text-xs">Connect</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            onClick={finalizeAndLaunch}
            disabled={launching}
            className="bg-[#594CE8] hover:bg-[#594CE8] disabled:opacity-60 text-corp-violet-white rounded-ds-12 px-8 py-3 font-medium transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] hover:shadow-[0_0_30px_rgba(139,92,246,0.5)] flex items-center gap-2"
          >
            {launching ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Launching…</>
            ) : (
              <>Launch Vee <ArrowRight className="w-4 h-4" /></>
            )}
          </button>
          <button
            onClick={finalizeAndLaunch}
            disabled={launching}
            className="bg-white/5 hover:bg-white/10 text-corp-violet-white/60 hover:text-corp-violet-white rounded-ds-12 px-6 py-3 transition-all border border-white/10 text-sm disabled:opacity-50"
          >
            Skip for now →
          </button>
        </div>
      </div>

      <button
        onClick={() => setStep(2)}
        className="mt-6 text-corp-violet-white/40 hover:text-corp-violet-white/70 text-sm transition-colors flex items-center gap-1"
      >
        <ChevronLeft className="w-4 h-4" /> Back
      </button>
    </div>
  );
}
