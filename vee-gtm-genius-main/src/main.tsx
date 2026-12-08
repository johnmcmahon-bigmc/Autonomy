import React from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import { HelmetProvider } from 'react-helmet-async'
import App from './App.tsx'
import './index.css'
import './styles/autonomy-elevation.css'
import './styles/autonomy-premium-workspaces.css'
import './styles/service-screen-framework.css'
import './styles/service-builder-consolidation.css'
import './styles/service-builder-surface.css'
import './styles/service-child-qa-overrides.css'
import madeTechLogo from './assets/made-tech-logo.png.asset.json'
import { markServiceBuilderRelease } from './lib/serviceBuilderRelease'

const PUBLISHABLE_KEY = "pk_test_Y3VkZGx5LXBsYXR5cHVzLTkxLmNsZXJrLmFjY291bnRzLmRldiQ";
if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Clerk Publishable Key");
}

markServiceBuilderRelease();

const clerkLocalization = {
  signIn: {
    start: {
      title: 'Sign In',
      subtitle: 'Welcome back! Please sign in to continue',
    },
  },
};

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HelmetProvider>
      <ClerkProvider
        publishableKey={PUBLISHABLE_KEY}
        localization={clerkLocalization}
        appearance={{
          layout: {
            logoImageUrl: madeTechLogo.url,
          },
          elements: {
            modalContent: { alignItems: 'center' },
          },
        }}
      >
        <App />
      </ClerkProvider>
    </HelmetProvider>
  </React.StrictMode>
);