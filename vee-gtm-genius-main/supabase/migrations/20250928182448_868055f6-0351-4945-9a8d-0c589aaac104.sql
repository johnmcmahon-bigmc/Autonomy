-- Get the first organization ID to use as default for templates
DO $$
DECLARE
    default_org_id uuid;
BEGIN
    -- Get the first organization ID
    SELECT id INTO default_org_id FROM organizations LIMIT 1;
    
    -- If no organization exists, create one
    IF default_org_id IS NULL THEN
        INSERT INTO organizations (name) VALUES ('Default Organization') RETURNING id INTO default_org_id;
    END IF;

    -- Clean up duplicate templates (keep the more specific launch_type ones)
    DELETE FROM launch_templates WHERE launch_type IN ('feature_update', 'module', 'product');

    -- Add Service Launch template
    INSERT INTO launch_templates (
        organization_id,
        name, 
        description, 
        launch_type, 
        timeline_weeks, 
        industry_tags, 
        market_tags,
        template_data
    ) VALUES (
        default_org_id,
        'Service Launch Template',
        'Comprehensive template for launching new service offerings',
        'service',
        6,
        ARRAY['enterprise', 'saas', 'consulting'],
        ARRAY['b2b', 'enterprise'],
        '{
            "stages": [
                {"name": "Service Design", "description": "Define service offerings and operational framework"},
                {"name": "Market Preparation", "description": "Prepare market positioning and sales enablement"},
                {"name": "Service Launch", "description": "Execute service rollout and customer onboarding"},
                {"name": "Optimization", "description": "Monitor performance and optimize delivery"}
            ],
            "tasks": [
                {"title": "Define Service Portfolio", "description": "Document all service offerings, pricing, and delivery models", "stage_index": 0, "order_index": 0, "estimated_days": 5, "status": "pending"},
                {"title": "Create Service Level Agreements", "description": "Define SLAs, support processes, and customer commitments", "stage_index": 0, "order_index": 1, "estimated_days": 3, "status": "pending"},
                {"title": "Develop Operational Playbooks", "description": "Create process documentation for service delivery teams", "stage_index": 0, "order_index": 2, "estimated_days": 7, "status": "pending"},
                {"title": "Build Sales Enablement Materials", "description": "Create service datasheets, demo scripts, and pricing guides", "stage_index": 1, "order_index": 0, "estimated_days": 4, "status": "pending"},
                {"title": "Train Customer Success Team", "description": "Enable CS team on new service delivery and support processes", "stage_index": 1, "order_index": 1, "estimated_days": 3, "status": "pending"},
                {"title": "Launch Service Portal", "description": "Deploy customer-facing service request and tracking portal", "stage_index": 2, "order_index": 0, "estimated_days": 2, "status": "pending"},
                {"title": "Execute Soft Launch", "description": "Launch with select customers to validate delivery processes", "stage_index": 2, "order_index": 1, "estimated_days": 14, "status": "pending"},
                {"title": "Full Market Launch", "description": "Open service availability to all customer segments", "stage_index": 2, "order_index": 2, "estimated_days": 7, "status": "pending"},
                {"title": "Monitor Service Metrics", "description": "Track delivery performance, customer satisfaction, and utilization", "stage_index": 3, "order_index": 0, "estimated_days": 30, "status": "pending"},
                {"title": "Optimize Service Delivery", "description": "Refine processes based on performance data and feedback", "stage_index": 3, "order_index": 1, "estimated_days": 14, "status": "pending"}
            ]
        }'::jsonb
    );

    -- Update existing templates with comprehensive task data
    UPDATE launch_templates 
    SET template_data = '{
        "stages": [
            {"name": "Validation", "description": "Validate product-market fit with core features"},
            {"name": "Rollout", "description": "Execute controlled release to target segments"},
            {"name": "Learn & Iterate", "description": "Gather feedback and optimize for scale"}
        ],
        "tasks": [
            {"title": "Define Core Value Proposition", "description": "Articulate the primary problem solved and key benefits", "stage_index": 0, "order_index": 0, "estimated_days": 2, "status": "pending"},
            {"title": "Identify Early Adopter Segment", "description": "Define and target most receptive customer personas", "stage_index": 0, "order_index": 1, "estimated_days": 3, "status": "pending"},
            {"title": "Create Feedback Collection Framework", "description": "Set up analytics, surveys, and user interview processes", "stage_index": 0, "order_index": 2, "estimated_days": 3, "status": "pending"},
            {"title": "Execute Beta Release", "description": "Launch to selected beta users with tracking in place", "stage_index": 1, "order_index": 0, "estimated_days": 7, "status": "pending"},
            {"title": "Monitor Core Metrics", "description": "Track adoption, engagement, and retention indicators", "stage_index": 1, "order_index": 1, "estimated_days": 14, "status": "pending"},
            {"title": "Gather User Feedback", "description": "Conduct interviews and analyze usage patterns", "stage_index": 1, "order_index": 2, "estimated_days": 10, "status": "pending"},
            {"title": "Analyze Product-Market Fit", "description": "Evaluate metrics against PMF benchmarks and user sentiment", "stage_index": 2, "order_index": 0, "estimated_days": 3, "status": "pending"},
            {"title": "Iterate Product Features", "description": "Implement priority improvements based on feedback", "stage_index": 2, "order_index": 1, "estimated_days": 21, "status": "pending"},
            {"title": "Plan Scale Strategy", "description": "Define roadmap for broader market rollout", "stage_index": 2, "order_index": 2, "estimated_days": 5, "status": "pending"}
        ]
    }'::jsonb, timeline_weeks = 8
    WHERE launch_type = 'mvp_launch';

    UPDATE launch_templates 
    SET template_data = '{
        "stages": [
            {"name": "Planning", "description": "Define integration scope and partnership framework"},
            {"name": "Technical Setup", "description": "Build and test integration infrastructure"},
            {"name": "Partnership Rollout", "description": "Launch integration and enable partner ecosystem"},
            {"name": "Success Measurement", "description": "Monitor performance and optimize partnership value"}
        ],
        "tasks": [
            {"title": "Define Integration Strategy", "description": "Outline integration objectives, success metrics, and partner requirements", "stage_index": 0, "order_index": 0, "estimated_days": 3, "status": "pending"},
            {"title": "Partner Enablement Planning", "description": "Create partner onboarding process and technical documentation", "stage_index": 0, "order_index": 1, "estimated_days": 5, "status": "pending"},
            {"title": "API Development & Testing", "description": "Build integration endpoints and conduct thorough testing", "stage_index": 1, "order_index": 0, "estimated_days": 14, "status": "pending"},
            {"title": "Partner Sandbox Setup", "description": "Create testing environment for partner validation", "stage_index": 1, "order_index": 1, "estimated_days": 3, "status": "pending"},
            {"title": "Security & Compliance Review", "description": "Validate integration meets security and regulatory requirements", "stage_index": 1, "order_index": 2, "estimated_days": 5, "status": "pending"},
            {"title": "Partner Beta Testing", "description": "Conduct integration testing with key partners", "stage_index": 2, "order_index": 0, "estimated_days": 10, "status": "pending"},
            {"title": "Launch Integration Marketplace", "description": "Make integration available in partner ecosystems", "stage_index": 2, "order_index": 1, "estimated_days": 3, "status": "pending"},
            {"title": "Partner Marketing Campaign", "description": "Execute co-marketing activities with key partners", "stage_index": 2, "order_index": 2, "estimated_days": 7, "status": "pending"},
            {"title": "Monitor Integration Health", "description": "Track API usage, error rates, and partner satisfaction", "stage_index": 3, "order_index": 0, "estimated_days": 30, "status": "pending"},
            {"title": "Optimize Partner Experience", "description": "Improve integration based on usage data and partner feedback", "stage_index": 3, "order_index": 1, "estimated_days": 14, "status": "pending"}
        ]
    }'::jsonb, name = 'Integration Launch Template', timeline_weeks = 10
    WHERE launch_type = 'integration';

END $$;