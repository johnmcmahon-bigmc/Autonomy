import { useState, useEffect } from "react";
import { getFaviconUrl, getWebsiteLogo, getPlaceholderImage } from "@/lib/imageUtils";

interface ArticleImageProps {
  imageUrl?: string | null;
  articleUrl?: string | null;
  title: string;
  category?: string;
  className?: string;
}

export const ArticleImage = ({ imageUrl, articleUrl, title, category, className = "" }: ArticleImageProps) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Create a hierarchy of image sources to try  
  const getImageSources = () => {
    const sources = [];
    
    // Only add sources if they're valid HTTP URLs
    if (imageUrl && imageUrl.startsWith('http') && !imageUrl.includes('undefined') && !imageUrl.includes('null')) {
      sources.push(imageUrl);
    }
    
    // Only try website sources if we have a real URL (not "#")
    if (articleUrl && articleUrl !== "#" && articleUrl.startsWith('http')) {
      try {
        const websiteLogo = getWebsiteLogo(articleUrl);
        if (websiteLogo) {
          sources.push(websiteLogo);
        }
        
        const favicon = getFaviconUrl(articleUrl);
        if (favicon) {
          sources.push(favicon);
        }
      } catch (e) {
        console.log('Error getting website images:', e);
      }
    }
    
    // 4. Always fallback to Vee logo on white background
    sources.push("/lovable-uploads/e4b84c16-2168-478c-baec-8ce477f0e4db.png");
    
    return sources;
  };

  const imageSources = getImageSources();
  const currentImageUrl = imageSources[currentImageIndex];

  console.log('ArticleImage Debug:', {
    title: title.substring(0, 50),
    imageUrl,
    articleUrl,
    currentImageIndex,
    currentImageUrl,
    totalSources: imageSources.length,
    hasError,
    isLoading
  });

  const handleImageError = () => {
    console.log('Image error for:', currentImageUrl);
    setIsLoading(false);
    if (currentImageIndex < imageSources.length - 1) {
      setCurrentImageIndex(currentImageIndex + 1);
      setIsLoading(true);
    } else {
      setHasError(true);
    }
  };

  const handleImageLoad = () => {
    console.log('Image loaded successfully:', currentImageUrl);
    setHasError(false);
    setIsLoading(false);
  };

  // Reset when sources change
  useEffect(() => {
    setCurrentImageIndex(0);
    setHasError(false);
    setIsLoading(true);
  }, [imageUrl, articleUrl]);

  // If we have no valid image sources or we're showing the Vee logo, show white background
  const shouldShowVeeLogo = hasError || 
                           imageSources.length === 1 || 
                           currentImageIndex === imageSources.length - 1 || 
                           !currentImageUrl ||
                           currentImageUrl.includes('e4b84c16-2168-478c-baec-8ce477f0e4db.png');

  if (shouldShowVeeLogo) {
    return (
      <div className={`bg-white flex items-center justify-center border border-[#F5F3FF] ${className}`}>
        <img
          src="/lovable-uploads/e4b84c16-2168-478c-baec-8ce477f0e4db.png"
          alt="Vee Logo"
          className="w-16 h-16 object-contain opacity-80"
          onLoad={() => console.log('Vee logo loaded')}
          onError={() => console.log('Vee logo failed to load')}
        />
      </div>
    );
  }

  // For website logos and favicons (not first image), use white background
  const isLogoOrFavicon = currentImageIndex > 0;

  return (
    <div className={`relative overflow-hidden ${isLogoOrFavicon ? 'bg-white border border-[#F5F3FF]' : 'bg-gradient-to-br from-primary/10 to-accent/10'} ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 bg-white flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
      <img
        src={currentImageUrl}
        alt={title}
        className={`w-full h-full ${
          isLogoOrFavicon 
            ? 'object-contain p-4' 
            : 'object-cover'
        } ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        onError={handleImageError}
        onLoad={handleImageLoad}
      />
    </div>
  );
};