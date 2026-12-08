// Utility functions for handling article images and favicons

export const getFaviconUrl = (url: string): string | null => {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
  } catch {
    return null;
  }
};

export const getWebsiteLogo = (url: string): string | null => {
  try {
    const domain = new URL(url).hostname;
    // Try common logo endpoints
    const logoAttempts = [
      `https://${domain}/logo.png`,
      `https://${domain}/assets/logo.png`,
      `https://${domain}/images/logo.png`,
      `https://logo.clearbit.com/${domain}`,
      getFaviconUrl(url)
    ];
    
    // Return the Clearbit logo service as it's most reliable
    return `https://logo.clearbit.com/${domain}`;
  } catch {
    return null;
  }
};

export const getPlaceholderImage = (category?: string): string => {
  const placeholders = {
    'HR Tech': 'photo-1581091226825-a6a2a5aee158', // woman using laptop
    'Compliance': 'photo-1486312338219-ce68d2c6f44d', // person using MacBook Pro
    'Digital Transformation': 'photo-1488590528505-98d2b5aba04b', // laptop computer
    'Technology': 'photo-1518770660439-4636190af475', // circuit board
    'Business': 'photo-1461749280684-dccba630e2f6', // Java programming
    default: 'photo-1488590528505-98d2b5aba04b'
  };
  
  const imageId = placeholders[category as keyof typeof placeholders] || placeholders.default;
  return `https://images.unsplash.com/${imageId}?w=400&h=225&fit=crop&auto=format`;
};