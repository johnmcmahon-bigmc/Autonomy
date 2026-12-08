-- Update remaining templates with comprehensive task structures

-- Update Major Product Launch Template
UPDATE launch_templates
SET template_data = '{
  "stages": [
    {"name": "Foundation", "description": "Establish launch strategy and cross-functional alignment"},
    {"name": "Market Intelligence", "description": "Gather competitive and customer insights"},
    {"name": "Enablement", "description": "Prepare teams and create go-to-market assets"},
    {"name": "Multi-Channel Marketing", "description": "Execute coordinated marketing across all channels"},
    {"name": "Amplification", "description": "Scale successful tactics and optimize performance"}
  ],
  "tasks": [
    {"title": "Define Launch Vision & Goals", "description": "Establish clear objectives, success metrics, and positioning strategy", "stage_index": 0, "order_index": 0, "estimated_days": 3, "status": "pending"},
    {"title": "Create Cross-Functional Launch Team", "description": "Assemble team with clear roles, responsibilities, and communication cadence", "stage_index": 0, "order_index": 1, "estimated_days": 2, "status": "pending"},
    {"title": "Develop Launch Timeline", "description": "Create detailed project plan with milestones and dependencies", "stage_index": 0, "order_index": 2, "estimated_days": 3, "status": "pending"},
    {"title": "Competitive Analysis", "description": "Analyze competitor positioning, pricing, and marketing strategies", "stage_index": 1, "order_index": 0, "estimated_days": 5, "status": "pending"},
    {"title": "Customer Research & Validation", "description": "Conduct interviews and surveys with target customer segments", "stage_index": 1, "order_index": 1, "estimated_days": 7, "status": "pending"},
    {"title": "Market Sizing & Opportunity Assessment", "description": "Quantify addressable market and revenue potential", "stage_index": 1, "order_index": 2, "estimated_days": 4, "status": "pending"},
    {"title": "Create Sales Enablement Kit", "description": "Develop battlecards, demo scripts, objection handling guides", "stage_index": 2, "order_index": 0, "estimated_days": 7, "status": "pending"},
    {"title": "Train Sales & Customer Success Teams", "description": "Conduct comprehensive training on product positioning and use cases", "stage_index": 2, "order_index": 1, "estimated_days": 5, "status": "pending"},
    {"title": "Develop Marketing Asset Library", "description": "Create website copy, case studies, whitepapers, and visual assets", "stage_index": 2, "order_index": 2, "estimated_days": 14, "status": "pending"},
    {"title": "Launch Email Campaign Sequence", "description": "Execute segmented email campaigns to existing and prospect lists", "stage_index": 3, "order_index": 0, "estimated_days": 3, "status": "pending"},
    {"title": "Execute Social Media Campaign", "description": "Coordinate social media content across LinkedIn, Twitter, and other channels", "stage_index": 3, "order_index": 1, "estimated_days": 7, "status": "pending"},
    {"title": "Launch PR & Analyst Relations", "description": "Engage media and industry analysts for coverage and validation", "stage_index": 3, "order_index": 2, "estimated_days": 14, "status": "pending"},
    {"title": "Execute Paid Marketing Campaigns", "description": "Launch targeted ads across Google, LinkedIn, and industry publications", "stage_index": 3, "order_index": 3, "estimated_days": 21, "status": "pending"},
    {"title": "Scale High-Performing Channels", "description": "Increase investment in channels showing strong ROI", "stage_index": 4, "order_index": 0, "estimated_days": 14, "status": "pending"},
    {"title": "Optimize Campaign Performance", "description": "A/B test messaging, creative, and targeting to improve conversion", "stage_index": 4, "order_index": 1, "estimated_days": 21, "status": "pending"},
    {"title": "Customer Success & Expansion", "description": "Ensure successful onboarding and identify expansion opportunities", "stage_index": 4, "order_index": 2, "estimated_days": 30, "status": "pending"}
  ]
}'::jsonb, timeline_weeks = 16
WHERE launch_type = 'major_product_launch';

-- Update Standard Product Launch Template
UPDATE launch_templates
SET template_data = '{
  "stages": [
    {"name": "Pre-Launch", "description": "Strategy development and asset creation"},
    {"name": "Launch", "description": "Go-to-market execution and campaign deployment"},
    {"name": "Post-Launch", "description": "Performance monitoring and optimization"}
  ],
  "tasks": [
    {"title": "Define Target Market & Personas", "description": "Identify and document ideal customer profiles and buyer personas", "stage_index": 0, "order_index": 0, "estimated_days": 4, "status": "pending"},
    {"title": "Develop Positioning & Messaging", "description": "Create compelling value proposition and key messaging framework", "stage_index": 0, "order_index": 1, "estimated_days": 5, "status": "pending"},
    {"title": "Create Marketing Collateral", "description": "Develop datasheets, case studies, demo videos, and website content", "stage_index": 0, "order_index": 2, "estimated_days": 10, "status": "pending"},
    {"title": "Build Sales Enablement Materials", "description": "Create sales decks, ROI calculators, and competitive battlecards", "stage_index": 0, "order_index": 3, "estimated_days": 6, "status": "pending"},
    {"title": "Develop Launch Campaign Strategy", "description": "Plan multi-channel marketing approach and campaign calendar", "stage_index": 0, "order_index": 4, "estimated_days": 3, "status": "pending"},
    {"title": "Train Revenue Teams", "description": "Enable sales and CS teams on product positioning and use cases", "stage_index": 0, "order_index": 5, "estimated_days": 3, "status": "pending"},
    {"title": "Execute Email Marketing Campaign", "description": "Launch targeted email sequences to prospects and customers", "stage_index": 1, "order_index": 0, "estimated_days": 3, "status": "pending"},
    {"title": "Launch Content Marketing", "description": "Publish blog posts, whitepapers, and thought leadership content", "stage_index": 1, "order_index": 1, "estimated_days": 7, "status": "pending"},
    {"title": "Execute Social Media Campaign", "description": "Coordinate social media promotion across all business channels", "stage_index": 1, "order_index": 2, "estimated_days": 14, "status": "pending"},
    {"title": "Launch Paid Advertising", "description": "Deploy targeted ads on Google, LinkedIn, and industry publications", "stage_index": 1, "order_index": 3, "estimated_days": 7, "status": "pending"},
    {"title": "Webinar & Events Program", "description": "Host product demos and participate in industry events", "stage_index": 1, "order_index": 4, "estimated_days": 21, "status": "pending"},
    {"title": "Partner & Channel Enablement", "description": "Enable partners with materials and co-marketing opportunities", "stage_index": 1, "order_index": 5, "estimated_days": 7, "status": "pending"},
    {"title": "Track Launch Metrics", "description": "Monitor website traffic, lead generation, and conversion rates", "stage_index": 2, "order_index": 0, "estimated_days": 30, "status": "pending"},
    {"title": "Analyze Campaign Performance", "description": "Evaluate ROI of different channels and tactics", "stage_index": 2, "order_index": 1, "estimated_days": 7, "status": "pending"},
    {"title": "Optimize High-Performing Campaigns", "description": "Scale successful tactics and pause underperforming ones", "stage_index": 2, "order_index": 2, "estimated_days": 14, "status": "pending"},
    {"title": "Customer Feedback Collection", "description": "Gather product feedback and testimonials from early customers", "stage_index": 2, "order_index": 3, "estimated_days": 21, "status": "pending"},
    {"title": "Sales Performance Review", "description": "Analyze sales results and refine sales process based on learnings", "stage_index": 2, "order_index": 4, "estimated_days": 5, "status": "pending"}
  ]
}'::jsonb, timeline_weeks = 12
WHERE launch_type = 'standard_product_launch';

-- Update Feature Update Template
UPDATE launch_templates
SET template_data = '{
  "stages": [
    {"name": "Pre-Launch", "description": "Prepare feature rollout and user communication"},
    {"name": "Launch", "description": "Deploy feature and notify users"},
    {"name": "Post-Launch", "description": "Monitor adoption and gather feedback"}
  ],
  "tasks": [
    {"title": "Create Feature Announcement", "description": "Draft in-app notifications and email communications about new feature", "stage_index": 0, "order_index": 0, "estimated_days": 2, "status": "pending"},
    {"title": "Update Documentation & Help Center", "description": "Create or update user guides and support documentation", "stage_index": 0, "order_index": 1, "estimated_days": 3, "status": "pending"},
    {"title": "Prepare Customer Success Team", "description": "Brief CS team on feature benefits and common questions", "stage_index": 0, "order_index": 2, "estimated_days": 1, "status": "pending"},
    {"title": "Feature Rollout", "description": "Deploy feature to production and monitor for issues", "stage_index": 1, "order_index": 0, "estimated_days": 1, "status": "pending"},
    {"title": "Send User Communications", "description": "Notify users about new feature availability through multiple channels", "stage_index": 1, "order_index": 1, "estimated_days": 1, "status": "pending"},
    {"title": "Monitor Feature Adoption", "description": "Track usage metrics and user engagement with new feature", "stage_index": 2, "order_index": 0, "estimated_days": 7, "status": "pending"},
    {"title": "Gather User Feedback", "description": "Collect feedback through surveys and support channels", "stage_index": 2, "order_index": 1, "estimated_days": 14, "status": "pending"},
    {"title": "Optimize Based on Usage Data", "description": "Make improvements based on adoption patterns and feedback", "stage_index": 2, "order_index": 2, "estimated_days": 7, "status": "pending"}
  ]
}'::jsonb, timeline_weeks = 4
WHERE launch_type = 'feature_update';