import { createContext, useContext, ReactNode, useState, useEffect } from 'react';

interface PageTitleContextValue {
  title: string;
  setTitle: (title: string) => void;
  subtitle?: string;
  setSubtitle: (subtitle?: string) => void;
}

const PageTitleContext = createContext<PageTitleContextValue>({
  title: '',
  setTitle: () => {},
  subtitle: '',
  setSubtitle: () => {}
});

interface PageTitleProviderProps {
  children: ReactNode;
}

export function PageTitleProvider({ children }: PageTitleProviderProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState<string | undefined>();

  return (
    <PageTitleContext.Provider value={{ title, setTitle, subtitle, setSubtitle }}>
      {children}
    </PageTitleContext.Provider>
  );
}

export function usePageTitle() {
  const context = useContext(PageTitleContext);
  if (!context) {
    throw new Error('usePageTitle must be used within a PageTitleProvider');
  }
  return context;
}

export function useSetPageTitle(title: string, subtitle?: string) {
  const { setTitle, setSubtitle } = usePageTitle();
  
  // Set title on mount and cleanup on unmount
  useEffect(() => {
    setTitle(title);
    setSubtitle(subtitle);
    
    return () => {
      setTitle('');
      setSubtitle(undefined);
    };
  }, [title, subtitle, setTitle, setSubtitle]);
}