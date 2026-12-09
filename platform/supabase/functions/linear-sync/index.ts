import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {
    const { integration_id, sync_source = 'manual' } = await req.json();

    if (!integration_id) {
      return new Response('Integration ID is required', { status: 400 });
    }

    console.log('Starting Linear sync for integration:', integration_id);

    // Get integration details
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', integration_id)
      .eq('integration_type', 'linear')
      .single();

    if (integrationError || !integration) {
      console.error('Integration not found:', integrationError);
      return new Response('Integration not found', { status: 404 });
    }

    // Fetch token from secure store and decrypt
    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
      .maybeSingle();

    const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
      const keyB64 = Deno.env.get('ENCRYPTION_KEY');
      if (!keyB64) return null;
      const raw = b64ToBytes(keyB64);
      return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    }
    async function decryptToken(data?: string | null): Promise<string | null> {
      if (!data) return null;
      if (!data.includes(':')) return data;
      const key = await getCryptoKeyOptional();
      if (!key) throw new Error('ENCRYPTION_KEY not configured');
      const [ivB64, ctB64] = data.split(':');
      const iv = b64ToBytes(ivB64);
      const ct = Uint8Array.from(atob(ctB64), c => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
      return new TextDecoder().decode(plain);
    }

    const accessToken = await decryptToken(secretRow?.encrypted_access_token);
    if (!accessToken) {
      return new Response('No access token found', { status: 400 });
    }

    // Create sync log
    const { data: syncLog, error: syncLogError } = await supabase
      .from('linear_sync_logs')
      .insert({
        integration_id: integration_id,
        sync_type: 'full',
        status: 'running',
        sync_source,
      })
      .select()
      .single();

    if (syncLogError) {
      console.error('Failed to create sync log:', syncLogError);
      return new Response('Failed to create sync log', { status: 500 });
    }

    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;

    try {
      // Sync Teams
      console.log('Syncing teams...');
      const teamsQuery = `
        query {
          teams {
            nodes {
              id
              name
              key
              description
              createdAt
              updatedAt
            }
          }
        }
      `;

      const teamsResponse = await fetch('https://api.linear.app/graphql', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: teamsQuery }),
      });

      const teamsData = await teamsResponse.json();
      
      if (teamsData.data?.teams?.nodes) {
        for (const team of teamsData.data.teams.nodes) {
          const { error } = await supabase
            .from('linear_teams')
            .upsert({
              integration_id: integration_id,
              linear_id: team.id,
              name: team.name,
              key: team.key,
              description: team.description,
              created_at: team.createdAt,
              updated_at: team.updatedAt
            }, {
              onConflict: 'linear_id'
            });

          if (error) {
            console.error('Error upserting team:', error);
          } else {
            totalProcessed++;
            totalCreated++;
          }
        }
      }

      // Sync Projects
      console.log('Syncing projects...');
      const projectsQuery = `
        query {
          projects {
            nodes {
              id
              name
              description
              state
              startDate
              targetDate
              completedAt
              lead {
                id
                name
              }
              teams {
                nodes {
                  id
                }
              }
              createdAt
              updatedAt
            }
          }
        }
      `;

      const projectsResponse = await fetch('https://api.linear.app/graphql', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: projectsQuery }),
      });

      const projectsData = await projectsResponse.json();

      if (projectsData.data?.projects?.nodes) {
        for (const project of projectsData.data.projects.nodes) {
          const { error } = await supabase
            .from('linear_projects')
            .upsert({
              integration_id: integration_id,
              linear_id: project.id,
              name: project.name,
              description: project.description,
              status: project.state,
              start_date: project.startDate,
              target_date: project.targetDate,
              completed_at: project.completedAt,
              team_id: project.teams?.nodes?.[0]?.id,
              created_at: project.createdAt,
              updated_at: project.updatedAt
            }, {
              onConflict: 'linear_id'
            });

          if (error) {
            console.error('Error upserting project:', error);
          } else {
            totalProcessed++;
            totalCreated++;
          }
        }
      }

      // Sync Issues (with pagination)
      console.log('Syncing issues...');
      let hasNextPage = true;
      let cursor = null;

      while (hasNextPage) {
        const issuesQuery = `
          query($after: String) {
            issues(first: 100, after: $after) {
              pageInfo {
                hasNextPage
                endCursor
              }
              nodes {
                id
                number
                title
                description
                state {
                  name
                  type
                }
                priority
                estimate
                dueDate
                team {
                  id
                }
                project {
                  id
                }
                cycle {
                  id
                }
                assignee {
                  name
                  email
                }
                creator {
                  name
                }
                labels {
                  nodes {
                    name
                  }
                }
                url
                createdAt
                updatedAt
              }
            }
          }
        `;

        const issuesResponse: any = await fetch('https://api.linear.app/graphql', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            query: issuesQuery,
            variables: { after: cursor }
          }),
        });

        const issuesData = await issuesResponse.json();

        if (issuesData.data?.issues?.nodes) {
          for (const issue of issuesData.data.issues.nodes) {
            const { error } = await supabase
              .from('linear_issues')
              .upsert({
                integration_id: integration_id,
                linear_id: issue.id,
                number: issue.number,
                title: issue.title,
                description: issue.description,
                status: issue.state?.name,
                priority: issue.priority,
                estimate: issue.estimate,
                team_id: issue.team?.id,
                project_id: issue.project?.id,
                assignee_name: issue.assignee?.name,
                assignee_email: issue.assignee?.email,
                creator_name: issue.creator?.name,
                labels: issue.labels?.nodes?.map((label: any) => label.name) || [],
                url: issue.url,
                linear_created_at: issue.createdAt,
                linear_updated_at: issue.updatedAt,
                state_type: issue.state?.type ?? null,
                due_date: issue.dueDate ?? null,
                cycle_id: issue.cycle?.id ?? null,
              }, {
                onConflict: 'linear_id'
              });

            if (error) {
              console.error('Error upserting issue:', error);
            } else {
              totalProcessed++;
              totalCreated++;
            }
          }

          hasNextPage = issuesData.data.issues.pageInfo.hasNextPage;
          cursor = issuesData.data.issues.pageInfo.endCursor;
        } else {
          hasNextPage = false;
        }
      }

      // Sync Cycles (per team — stored in linear_releases)
      console.log('Syncing cycles...');
      try {
        const cyclesQuery = `
          query {
            teams {
              nodes {
                id
                cycles(first: 50, orderBy: startDate, orderDirection: Descending) {
                  nodes {
                    id
                    name
                    number
                    startsAt
                    endsAt
                    completedAt
                    progress
                  }
                }
              }
            }
          }
        `;
        const cyclesResponse = await fetch('https://api.linear.app/graphql', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: cyclesQuery }),
        });
        const cyclesData = await cyclesResponse.json();
        const now = new Date();
        if (cyclesData.data?.teams?.nodes) {
          for (const team of cyclesData.data.teams.nodes) {
            for (const cycle of (team.cycles?.nodes ?? [])) {
              // Derive status from dates (Linear has no explicit status field for cycles)
              let cycleStatus = 'upcoming';
              if (cycle.completedAt) {
                cycleStatus = 'completed';
              } else if (cycle.startsAt && cycle.endsAt) {
                const start = new Date(cycle.startsAt);
                const end = new Date(cycle.endsAt);
                if (now >= start && now <= end) cycleStatus = 'active';
                else if (now > end) cycleStatus = 'past';
              }
              const { error } = await supabase
                .from('linear_releases')
                .upsert({
                  integration_id: integration_id,
                  linear_id: cycle.id,
                  name: cycle.name ?? `Cycle ${cycle.number}`,
                  description: null,
                  status: cycleStatus,
                  start_date: cycle.startsAt ? cycle.startsAt.slice(0, 10) : null,
                  target_date: cycle.endsAt ? cycle.endsAt.slice(0, 10) : null,
                  released_at: cycle.completedAt ?? null,
                  project_id: null,
                  team_id: team.id,
                  number: cycle.number ?? null,
                  progress: cycle.progress ?? null,
                  updated_at: new Date().toISOString(),
                }, { onConflict: 'linear_id' });
              if (error) console.error('Error upserting cycle:', error);
              else { totalProcessed++; totalCreated++; }
            }
          }
        }
      } catch (cycleErr) {
        console.warn('Cycle sync failed (skipped):', cycleErr);
      }

      // Sync Initiatives (Pro/Enterprise only — skip gracefully if unavailable)
      console.log('Syncing initiatives...');
      try {
        const initiativesQuery = `
          query {
            initiatives {
              nodes {
                id
                name
                description
                status
                targetDate
                completedAt
                progress
                owner { name }
                createdAt
                updatedAt
              }
            }
          }
        `;
        const initResponse = await fetch('https://api.linear.app/graphql', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: initiativesQuery }),
        });
        const initData = await initResponse.json();
        if (initData.data?.initiatives?.nodes) {
          for (const init of initData.data.initiatives.nodes) {
            const { error } = await supabase
              .from('linear_initiatives')
              .upsert({
                integration_id: integration_id,
                linear_id: init.id,
                name: init.name,
                description: init.description ?? null,
                status: init.status ?? null,
                target_date: init.targetDate ? init.targetDate.slice(0, 10) : null,
                completed_at: init.completedAt ?? null,
                progress: init.progress ?? null,
                owner_name: init.owner?.name ?? null,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'integration_id,linear_id' });
            if (error) console.error('Error upserting initiative:', error);
            else { totalProcessed++; totalCreated++; }
          }
        }
      } catch (initErr) {
        // Initiatives API may not be available on all Linear plans
        console.warn('Initiative sync failed (skipped):', initErr);
      }

      // Update integration last sync time
      await supabase
        .from('integrations')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', integration_id);

      // Update sync log with success
      await supabase
        .from('linear_sync_logs')
        .update({
          status: 'completed',
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated,
          completed_at: new Date().toISOString()
        })
        .eq('id', syncLog.id);

      console.log(`Sync completed successfully. Processed: ${totalProcessed}, Created: ${totalCreated}`);

      // Auto-trigger release detection
      console.log('Triggering release detection...');
      try {
        const { error: releaseDetectionError } = await supabase.functions.invoke('release-detector', {
          body: { integration_id }
        });
        
        if (releaseDetectionError) {
          console.error('Release detection failed:', releaseDetectionError);
        } else {
          console.log('Release detection triggered successfully');
        }
      } catch (error) {
        console.error('Error triggering release detection:', error);
      }

      return new Response(
        JSON.stringify({
          success: true,
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated
        }),
        { 
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json' 
          } 
        }
      );

    } catch (syncError) {
      console.error('Sync error:', syncError);
      
      // Update sync log with error
      await supabase
        .from('linear_sync_logs')
        .update({
          status: 'error',
          error_message: (syncError as Error).message,
          completed_at: new Date().toISOString()
        })
        .eq('id', syncLog.id);

      return new Response(
        JSON.stringify({ error: 'Sync failed', details: (syncError as Error).message }),
        { 
          status: 500,
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json' 
          } 
        }
      );
    }

  } catch (error) {
    console.error('Linear sync error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500, 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
})