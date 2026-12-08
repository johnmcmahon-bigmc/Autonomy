import React from 'react'
import { UnifiedAgentAssistant } from '@/components/unified-agent'
import willAvatar from '@/assets/will-avatar.png'

interface ProductCopilotProps {
  productId: string
  className?: string
}

const ProductCopilot: React.FC<ProductCopilotProps> = ({ productId, className }) => {
  return (
    <UnifiedAgentAssistant
      agentName="Will • Sales Copilot"
      agentType="sales_copilot"
      avatarUrl={willAvatar}
      edgeFunctionName="copilot-query"
      context={{ product_id: productId }}
      initialGreeting="👋 Hi! I'm Will, your Sales Copilot. Ask me anything about your product, competitors, or target market."
      defaultMode="collapsed"
      className={className}
    />
  )
}

export default ProductCopilot