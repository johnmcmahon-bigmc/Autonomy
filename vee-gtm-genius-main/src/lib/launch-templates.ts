// Launch Type and Mode Templates
// Defines what gets created for different types of launches

export interface LaunchTemplate {
  id: string
  name: string
  description: string
  category: 'product' | 'feature' | 'business' | 'technical'
  timeline_weeks: number
  tasks: {
    pre_launch: TaskTemplate[]
    launch: TaskTemplate[]
    post_launch: TaskTemplate[]
  }
  assets?: string[]
  personas?: string[]
  channels?: string[]
}

export interface TaskTemplate {
  title: string
  description?: string
  sub_stage?: 'planning' | 'content_assets' | 'channels_motions' | 'enablement' | 'monitoring' | 'retro'
  due_offset_days: number // Days relative to launch date (negative = before)
  ai_suggested?: boolean
  owner_role?: 'launch_owner' | 'pm' | 'pmm' | 'engineering' | 'design' | 'sales' | 'support'
}

export interface LaunchMode {
  id: string
  name: string
  description: string
  modifiers: {
    scale_factor?: number
    additional_tasks?: TaskTemplate[]
    skip_tasks?: string[]
    timeline_adjustment?: number
  }
}

// Core Launch Types
export const LAUNCH_TYPES: LaunchTemplate[] = [
  {
    id: 'mvp-launch',
    name: 'MVP Launch',
    description: 'Minimal viable product release for validation with select users',
    category: 'product',
    timeline_weeks: 4,
    tasks: {
      pre_launch: [
        {
          title: 'Define MVP scope and success criteria',
          description: 'Document what constitutes MVP and how success will be measured',
          sub_stage: 'planning',
          due_offset_days: -21,
          owner_role: 'pm'
        },
        {
          title: 'Identify target validation segment',
          description: 'Select specific user group for MVP testing',
          sub_stage: 'planning',
          due_offset_days: -18,
          owner_role: 'pmm'
        },
        {
          title: 'Set up basic analytics tracking',
          description: 'Implement core metrics tracking for validation',
          sub_stage: 'planning',
          due_offset_days: -14,
          owner_role: 'engineering'
        },
        {
          title: 'Create simple product demo',
          description: 'Build basic demo for stakeholder alignment',
          sub_stage: 'content_assets',
          due_offset_days: -10,
          owner_role: 'pm'
        },
        {
          title: 'Prepare feedback collection system',
          description: 'Set up channels for gathering user feedback',
          sub_stage: 'enablement',
          due_offset_days: -7,
          owner_role: 'pmm'
        }
      ],
      launch: [
        {
          title: 'Soft launch to validation segment',
          description: 'Release MVP to selected user group',
          due_offset_days: 0,
          owner_role: 'launch_owner'
        },
        {
          title: 'Monitor initial user feedback',
          description: 'Track early user reactions and usage',
          due_offset_days: 1,
          owner_role: 'pm'
        },
        {
          title: 'Basic announcement to key stakeholders',
          description: 'Inform internal teams about MVP launch',
          sub_stage: 'channels_motions',
          due_offset_days: 2,
          owner_role: 'pmm'
        }
      ],
      post_launch: [
        {
          title: 'Collect and analyze validation feedback',
          description: 'Compile user feedback and usage data',
          sub_stage: 'monitoring',
          due_offset_days: 7,
          owner_role: 'pm'
        },
        {
          title: 'Document key learnings',
          description: 'Record insights for future iterations',
          sub_stage: 'retro',
          due_offset_days: 14,
          owner_role: 'launch_owner'
        },
        {
          title: 'Plan iteration roadmap',
          description: 'Define next steps based on feedback',
          sub_stage: 'retro',
          due_offset_days: 21,
          owner_role: 'pm'
        }
      ]
    },
    assets: ['Product Demo', 'Feedback Survey', 'Analytics Dashboard'],
    personas: ['Early Adopters', 'Beta Users']
  },
  
  {
    id: 'integration-launch',
    name: 'Integration Launch', 
    description: 'New integration or partnership release',
    category: 'technical',
    timeline_weeks: 6,
    tasks: {
      pre_launch: [
        {
          title: 'Coordinate with partner team',
          description: 'Establish communication channels with integration partner',
          sub_stage: 'planning',
          due_offset_days: -28,
          owner_role: 'pm'
        },
        {
          title: 'Prepare integration documentation',
          description: 'Create technical docs for integration setup',
          sub_stage: 'content_assets',
          due_offset_days: -21,
          owner_role: 'engineering'
        },
        {
          title: 'Set up marketplace listing',
          description: 'Prepare integration for partner marketplace',
          sub_stage: 'channels_motions',
          due_offset_days: -14,
          owner_role: 'pmm'
        },
        {
          title: 'Create partner co-marketing materials',
          description: 'Develop joint marketing assets with partner',
          sub_stage: 'content_assets',
          due_offset_days: -10,
          owner_role: 'pmm'
        },
        {
          title: 'Test integration thoroughly',
          description: 'Complete end-to-end integration testing',
          sub_stage: 'planning',
          due_offset_days: -3,
          owner_role: 'engineering'
        }
      ],
      launch: [
        {
          title: 'Joint announcement with partner',
          description: 'Coordinate launch announcement timing',
          sub_stage: 'channels_motions',
          due_offset_days: 0,
          owner_role: 'pmm'
        },
        {
          title: 'Publish to marketplace/directory',
          description: 'Make integration available in partner marketplace',
          due_offset_days: 0,
          owner_role: 'pm'
        },
        {
          title: 'Enable integration for users',
          description: 'Activate integration in production environment',
          due_offset_days: 1,
          owner_role: 'engineering'
        }
      ],
      post_launch: [
        {
          title: 'Monitor integration usage',
          description: 'Track adoption and performance metrics',
          sub_stage: 'monitoring',
          due_offset_days: 7,
          owner_role: 'pm'
        },
        {
          title: 'Collect partner feedback',
          description: 'Gather feedback from partner and mutual customers',
          sub_stage: 'monitoring',
          due_offset_days: 14,
          owner_role: 'pmm'
        },
        {
          title: 'Plan integration improvements',
          description: 'Roadmap enhancements based on usage data',
          sub_stage: 'retro',
          due_offset_days: 30,
          owner_role: 'pm'
        }
      ]
    },
    assets: ['Integration Guide', 'API Documentation', 'Partner Case Study'],
    personas: ['Technical Users', 'IT Administrators']
  },

  {
    id: 'major-product-launch',
    name: 'Major Product Launch',
    description: 'Full-scale launch of new product or major version',
    category: 'product', 
    timeline_weeks: 12,
    tasks: {
      pre_launch: [
        {
          title: 'Finalize comprehensive launch strategy',
          description: 'Complete end-to-end launch plan and timeline',
          sub_stage: 'planning',
          due_offset_days: -56,
          owner_role: 'launch_owner'
        },
        {
          title: 'Complete beta testing program',
          description: 'Run comprehensive beta with select customers',
          sub_stage: 'planning',
          due_offset_days: -42,
          owner_role: 'pm'
        },
        {
          title: 'Prepare extensive marketing campaign',
          description: 'Develop full marketing campaign assets and timeline',
          sub_stage: 'content_assets',
          due_offset_days: -35,
          owner_role: 'pmm'
        },
        {
          title: 'Train sales and support teams',
          description: 'Comprehensive enablement for customer-facing teams',
          sub_stage: 'enablement',
          due_offset_days: -21,
          owner_role: 'pmm'
        },
        {
          title: 'Create demo environments and materials',
          description: 'Build demo infrastructure and presentation materials',
          sub_stage: 'content_assets',
          due_offset_days: -14,
          owner_role: 'pm'
        },
        {
          title: 'Set up measurement framework',
          description: 'Implement comprehensive analytics and tracking',
          sub_stage: 'planning',
          due_offset_days: -10,
          owner_role: 'pm'
        },
        {
          title: 'Prepare PR and analyst outreach',
          description: 'Plan media relations and analyst briefings',
          sub_stage: 'channels_motions',
          due_offset_days: -7,
          owner_role: 'pmm'
        }
      ],
      launch: [
        {
          title: 'Execute coordinated launch campaign',
          description: 'Deploy full marketing campaign across all channels',
          sub_stage: 'channels_motions',
          due_offset_days: 0,
          owner_role: 'pmm'
        },
        {
          title: 'Host launch event or webinar',
          description: 'Execute flagship launch event',
          sub_stage: 'channels_motions',
          due_offset_days: 1,
          owner_role: 'launch_owner'
        },
        {
          title: 'Publish press releases and content',
          description: 'Release all prepared marketing content',
          sub_stage: 'channels_motions',
          due_offset_days: 0,
          owner_role: 'pmm'
        },
        {
          title: 'Enable product for all users',
          description: 'Full production rollout to customer base',
          due_offset_days: 2,
          owner_role: 'engineering'
        },
        {
          title: 'Monitor launch metrics in real-time',
          description: 'Track all launch KPIs during launch window',
          sub_stage: 'monitoring',
          due_offset_days: 3,
          owner_role: 'pm'
        }
      ],
      post_launch: [
        {
          title: 'Analyze launch performance',
          description: 'Comprehensive analysis of launch metrics and outcomes',
          sub_stage: 'monitoring',
          due_offset_days: 14,
          owner_role: 'pm'
        },
        {
          title: 'Collect customer feedback',
          description: 'Gather systematic feedback from new users',
          sub_stage: 'monitoring',
          due_offset_days: 21,
          owner_role: 'pmm'
        },
        {
          title: 'Document lessons learned',
          description: 'Create comprehensive launch retrospective',
          sub_stage: 'retro',
          due_offset_days: 30,
          owner_role: 'launch_owner'
        },
        {
          title: 'Plan sustained marketing efforts',
          description: 'Develop ongoing marketing strategy post-launch',
          sub_stage: 'retro',
          due_offset_days: 35,
          owner_role: 'pmm'
        }
      ]
    },
    assets: ['Launch Presentation', 'Press Kit', 'Sales Battlecards', 'Demo Videos', 'Customer Case Studies'],
    personas: ['Enterprise Buyers', 'Technical Evaluators', 'End Users']
  },

  {
    id: 'feature-update',
    name: 'Feature Update',
    description: 'Minor feature or improvement release',
    category: 'feature',
    timeline_weeks: 2,
    tasks: {
      pre_launch: [
        {
          title: 'Document new feature capabilities',
          description: 'Create documentation for new functionality',
          sub_stage: 'content_assets',
          due_offset_days: -10,
          owner_role: 'pm'
        },
        {
          title: 'Update help documentation',
          description: 'Revise user guides and help articles',
          sub_stage: 'content_assets',
          due_offset_days: -7,
          owner_role: 'support'
        },
        {
          title: 'Prepare internal team briefing',
          description: 'Brief customer-facing teams on changes',
          sub_stage: 'enablement',
          due_offset_days: -3,
          owner_role: 'pm'
        },
        {
          title: 'Create feature announcement',
          description: 'Prepare user-facing announcement content',
          sub_stage: 'content_assets',
          due_offset_days: -2,
          owner_role: 'pmm'
        }
      ],
      launch: [
        {
          title: 'Deploy feature to production',
          description: 'Release feature to all users',
          due_offset_days: 0,
          owner_role: 'engineering'
        },
        {
          title: 'Announce to existing users',
          description: 'Notify users about new feature availability',
          sub_stage: 'channels_motions',
          due_offset_days: 1,
          owner_role: 'pmm'
        },
        {
          title: 'Update product tours/onboarding',
          description: 'Integrate feature into user onboarding flow',
          due_offset_days: 2,
          owner_role: 'pm'
        }
      ],
      post_launch: [
        {
          title: 'Monitor feature adoption',
          description: 'Track usage metrics for new feature',
          sub_stage: 'monitoring',
          due_offset_days: 7,
          owner_role: 'pm'
        },
        {
          title: 'Gather user feedback',
          description: 'Collect feedback on feature usability and value',
          sub_stage: 'monitoring',
          due_offset_days: 14,
          owner_role: 'pm'
        },
        {
          title: 'Iterate based on usage data',
          description: 'Plan improvements based on adoption patterns',
          sub_stage: 'retro',
          due_offset_days: 30,
          owner_role: 'pm'
        }
      ]
    },
    assets: ['Feature Guide', 'Release Notes', 'User Announcement'],
    personas: ['Existing Users', 'Power Users']
  }
]

// Launch Modes - modify the base template
export const LAUNCH_MODES: LaunchMode[] = [
  {
    id: 'beta',
    name: 'Beta Launch',
    description: 'Limited release to select users for testing',
    modifiers: {
      scale_factor: 0.7,
      additional_tasks: [
        {
          title: 'Recruit beta participants',
          description: 'Identify and onboard beta testers',
          sub_stage: 'planning',
          due_offset_days: -14,
          owner_role: 'pmm'
        },
        {
          title: 'Set up beta feedback channels',
          description: 'Create dedicated communication channels for beta feedback',
          sub_stage: 'enablement',
          due_offset_days: -7,
          owner_role: 'pm'
        }
      ]
    }
  },
  {
    id: 'pilot',
    name: 'Pilot Launch', 
    description: 'Controlled launch to specific customer segment',
    modifiers: {
      scale_factor: 0.8,
      additional_tasks: [
        {
          title: 'Define pilot success criteria',
          description: 'Establish metrics and goals for pilot program',
          sub_stage: 'planning',
          due_offset_days: -21,
          owner_role: 'pm'
        },
        {
          title: 'Select pilot customers',
          description: 'Choose strategic customers for pilot program',
          sub_stage: 'planning',
          due_offset_days: -14,
          owner_role: 'pmm'
        }
      ]
    }
  },
  {
    id: 'global',
    name: 'Global Launch',
    description: 'Full global rollout across all markets',
    modifiers: {
      scale_factor: 1.3,
      additional_tasks: [
        {
          title: 'Localization and translation',
          description: 'Prepare content for international markets',
          sub_stage: 'content_assets',
          due_offset_days: -28,
          owner_role: 'pmm'
        },
        {
          title: 'Regional team coordination',
          description: 'Align with regional sales and marketing teams',
          sub_stage: 'enablement',
          due_offset_days: -14,
          owner_role: 'pmm'
        },
        {
          title: 'Time zone launch coordination',
          description: 'Coordinate launch timing across time zones',
          sub_stage: 'planning',
          due_offset_days: -7,
          owner_role: 'launch_owner'
        }
      ],
      timeline_adjustment: 2 // Add 2 weeks
    }
  },
  {
    id: 'event-based',
    name: 'Event-Based Launch',
    description: 'Launch coordinated with conference or industry event',
    modifiers: {
      additional_tasks: [
        {
          title: 'Event venue and logistics setup',
          description: 'Arrange physical event space and materials',
          sub_stage: 'planning',
          due_offset_days: -21,
          owner_role: 'pmm'
        },
        {
          title: 'Speaker and presentation prep',
          description: 'Prepare speakers and presentation materials',
          sub_stage: 'content_assets',
          due_offset_days: -14,
          owner_role: 'pmm'
        },
        {
          title: 'Event follow-up sequence',
          description: 'Plan post-event lead nurturing',
          sub_stage: 'channels_motions',
          due_offset_days: 3,
          owner_role: 'pmm'
        }
      ]
    }
  }
]

// Utility function to combine launch type and mode
export function generateLaunchPlan(launchType: LaunchTemplate, launchMode?: LaunchMode, launchDate?: Date) {
  const plan = { ...launchType }
  
  if (launchMode) {
    // Apply scale factor
    if (launchMode.modifiers.scale_factor) {
      plan.timeline_weeks = Math.ceil(plan.timeline_weeks * launchMode.modifiers.scale_factor)
    }
    
    // Add additional tasks
    if (launchMode.modifiers.additional_tasks) {
      launchMode.modifiers.additional_tasks.forEach(task => {
        // Determine which stage this task belongs to based on due_offset_days
        if (task.due_offset_days < 0) {
          plan.tasks.pre_launch.push(task)
        } else if (task.due_offset_days <= 3) {
          plan.tasks.launch.push(task)
        } else {
          plan.tasks.post_launch.push(task)
        }
      })
    }
    
    // Remove skipped tasks
    if (launchMode.modifiers.skip_tasks) {
      Object.keys(plan.tasks).forEach(stage => {
        plan.tasks[stage as keyof typeof plan.tasks] = plan.tasks[stage as keyof typeof plan.tasks]
          .filter(task => !launchMode.modifiers.skip_tasks?.includes(task.title))
      })
    }
    
    // Adjust timeline
    if (launchMode.modifiers.timeline_adjustment) {
      plan.timeline_weeks += launchMode.modifiers.timeline_adjustment
    }
  }
  
  return plan
}

// Get launch type by ID
export function getLaunchType(id: string): LaunchTemplate | undefined {
  return LAUNCH_TYPES.find(type => type.id === id)
}

// Get launch mode by ID  
export function getLaunchMode(id: string): LaunchMode | undefined {
  return LAUNCH_MODES.find(mode => mode.id === id)
}

// Get all launch types grouped by category
export function getLaunchTypesByCategory() {
  return LAUNCH_TYPES.reduce((acc, type) => {
    if (!acc[type.category]) {
      acc[type.category] = []
    }
    acc[type.category].push(type)
    return acc
  }, {} as Record<string, LaunchTemplate[]>)
}