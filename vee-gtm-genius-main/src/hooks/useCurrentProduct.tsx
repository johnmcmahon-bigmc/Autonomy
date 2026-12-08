import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { toast } from 'sonner';

interface ProductDetails {
  id: string;
  name: string;
  description: string | null;
  portfolio: {
    id: string;
    name: string;
    team: {
      id: string;
      name: string;
      organization: {
        id: string;
        name: string;
      };
    };
  };
}

interface CurrentProductContextValue {
  product: ProductDetails | null;
  productId: string | null;
  loading: boolean;
  serverResolved: boolean;
  /** Backwards-compatibility alias for `product`. */
  currentProduct: ProductDetails | null;
  setCurrentProduct: (next: ProductDetails) => void;
}

const PRODUCT_CACHE_KEY = 'vee_last_selected_product';

const CurrentProductContext = createContext<CurrentProductContextValue | null>(null);

export function CurrentProductProvider({ children }: { children: ReactNode }) {
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverResolved, setServerResolved] = useState(false);
  const { user, isLoaded } = useUser();

  // Hydrate from localStorage on mount so the UI flashes the previous
  // selection while bootstrap_workspace runs.
  useEffect(() => {
    try {
      const cached = localStorage.getItem(PRODUCT_CACHE_KEY);
      if (cached) {
        const cachedProduct = JSON.parse(cached);
        console.log('Loaded cached product:', cachedProduct.name);
        setProduct(cachedProduct);
      }
    } catch (error) {
      console.error('Error loading cached product:', error);
      localStorage.removeItem(PRODUCT_CACHE_KEY);
    }
  }, []);

  useEffect(() => {
    const loadProductDetails = async () => {
      if (!isLoaded) return;

      if (!user?.id) {
        setLoading(false);
        setServerResolved(true);
        return;
      }

      console.log('[product] Loading product details for user:', user.id);

      try {
        const rlsSuccess = await ensureRLSContext(user.id);
        if (!rlsSuccess) {
          console.error('[product] Failed to set RLS context');
          setLoading(false);
          setServerResolved(true);
          return;
        }

        console.log('[product] RLS context set, calling bootstrap_workspace');

        const { data: workspaceData, error: workspaceError } = await supabase
          .rpc('bootstrap_workspace', { p_user_id: user.id });

        if (workspaceError) {
          console.error('Error loading workspace:', workspaceError);
          console.log('Bootstrap failed, attempting to ensure workspace...');
          try {
            const { error: fallbackError } = await supabase
              .rpc('ensure_workspace_for_user_clerk', {
                user_id: user.id,
                org_name: user.fullName ? `${user.fullName}'s Organization` : 'My Organization',
                product_name: 'Primary Product',
              });

            if (fallbackError) {
              console.error('Failed to create workspace:', fallbackError);
              toast.error('Failed to set up your workspace. Please try refreshing the page.');
              setLoading(false);
              return;
            }
            console.log('Workspace created successfully, refreshing...');
            window.location.reload();
            return;
          } catch (fallbackErr) {
            console.error('Error creating workspace:', fallbackErr);
            toast.error('Failed to set up your workspace. Please contact support.');
            setLoading(false);
            return;
          }
        }

        if (!workspaceData || workspaceData.length === 0) {
          console.error('No workspace data returned from bootstrap');
          toast.error('Failed to load your workspace. Please try refreshing the page.');
          setLoading(false);
          return;
        }

        const workspace = workspaceData[0];
        console.log('Workspace loaded:', workspace);

        const productDetails: ProductDetails = {
          id: workspace.current_product_id,
          name: workspace.current_product_name,
          description: workspace.current_product_description,
          portfolio: {
            id: workspace.portfolio_id,
            name: workspace.portfolio_name,
            team: {
              id: workspace.team_id,
              name: workspace.team_name,
              organization: {
                id: workspace.organization_id,
                name: workspace.organization_name,
              },
            },
          },
        };

        console.log('[product] Product details set:', productDetails.name);
        setProduct((existing) => {
          // If the user has explicitly switched to a different product since
          // this fetch started, don't clobber their choice with the server's
          // default (which is just the first product on the team).
          if (existing && existing.id !== productDetails.id) return existing;
          return productDetails;
        });
        setServerResolved(true);

        try {
          // Cache whichever selection we just settled on, not necessarily the
          // bootstrap default — keeps the localStorage hydration consistent
          // with what the user actually sees.
          localStorage.setItem(
            PRODUCT_CACHE_KEY,
            JSON.stringify(productDetails),
          );
        } catch (error) {
          console.error('Failed to cache product:', error);
        }
      } catch (error) {
        console.error('[product] Error loading product details:', error);
        toast.error('Failed to load your workspace. Please try refreshing the page.');
      } finally {
        setLoading(false);
        setServerResolved(true);
      }
    };

    loadProductDetails();
  }, [user?.id, isLoaded]);

  const setCurrentProduct = (next: ProductDetails) => {
    setProduct(next);
    try {
      localStorage.setItem(PRODUCT_CACHE_KEY, JSON.stringify(next));
    } catch (error) {
      console.error('Failed to cache product:', error);
    }
  };

  const value: CurrentProductContextValue = {
    product,
    productId: product?.id ?? null,
    loading,
    serverResolved,
    currentProduct: product,
    setCurrentProduct,
  };

  return (
    <CurrentProductContext.Provider value={value}>
      {children}
    </CurrentProductContext.Provider>
  );
}

export function useCurrentProduct(): CurrentProductContextValue {
  const ctx = useContext(CurrentProductContext);
  if (!ctx) {
    throw new Error(
      'useCurrentProduct must be used within a <CurrentProductProvider>',
    );
  }
  return ctx;
}
