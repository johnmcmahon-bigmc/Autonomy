export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      _app_secrets: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      agent_actions: {
        Row: {
          action_type: string
          agent_run_id: string
          approval_id: string | null
          authority: string | null
          capability_definition_id: string | null
          capability_version: number | null
          completed_at: string | null
          control_decisions: NonNullable<Json>
          cost_usd: number
          created_at: string
          credits_used: number
          error: Json | null
          id: string
          idempotency_key: string | null
          observation: Json | null
          organization_id: string
          permission_decision: Json | null
          proposed_arguments: Json | null
          rationale_summary: string | null
          redacted_argument_summary: Json | null
          retry_of_action_id: string | null
          sequence_number: number
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          agent_run_id: string
          approval_id?: string | null
          authority?: string | null
          capability_definition_id?: string | null
          capability_version?: number | null
          completed_at?: string | null
          control_decisions?: NonNullable<Json>
          cost_usd?: number
          created_at?: string
          credits_used?: number
          error?: Json | null
          id?: string
          idempotency_key?: string | null
          observation?: Json | null
          organization_id: string
          permission_decision?: Json | null
          proposed_arguments?: Json | null
          rationale_summary?: string | null
          redacted_argument_summary?: Json | null
          retry_of_action_id?: string | null
          sequence_number: number
          started_at?: string | null
          status?: string
        }
        Update: {
          action_type?: string
          agent_run_id?: string
          approval_id?: string | null
          authority?: string | null
          capability_definition_id?: string | null
          capability_version?: number | null
          completed_at?: string | null
          control_decisions?: NonNullable<Json>
          cost_usd?: number
          created_at?: string
          credits_used?: number
          error?: Json | null
          id?: string
          idempotency_key?: string | null
          observation?: Json | null
          organization_id?: string
          permission_decision?: Json | null
          proposed_arguments?: Json | null
          rationale_summary?: string | null
          redacted_argument_summary?: Json | null
          retry_of_action_id?: string | null
          sequence_number?: number
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_actions_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "agent_approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_retry_of_action_id_fkey"
            columns: ["retry_of_action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_approvals: {
        Row: {
          action_id: string
          agent_run_id: string
          capability_definition_id: string | null
          control_snapshot: NonNullable<Json>
          decided_at: string | null
          decided_by: string | null
          decision_metadata: NonNullable<Json>
          decision_reason: string | null
          evidence_snapshot: NonNullable<Json>
          expires_at: string | null
          id: string
          organization_id: string
          proposed_action: NonNullable<Json>
          requested_at: string
          requested_authority: string
          requested_by: string
          resume_token_hash: string | null
          resumed_at: string | null
          review_criteria: string
          review_surface: string
          status: string
        }
        ComputedFields: never
        Insert: {
          action_id: string
          agent_run_id: string
          capability_definition_id?: string | null
          control_snapshot?: NonNullable<Json>
          decided_at?: string | null
          decided_by?: string | null
          decision_metadata?: NonNullable<Json>
          decision_reason?: string | null
          evidence_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          organization_id: string
          proposed_action: NonNullable<Json>
          requested_at?: string
          requested_authority: string
          requested_by: string
          resume_token_hash?: string | null
          resumed_at?: string | null
          review_criteria: string
          review_surface?: string
          status?: string
        }
        Update: {
          action_id?: string
          agent_run_id?: string
          capability_definition_id?: string | null
          control_snapshot?: NonNullable<Json>
          decided_at?: string | null
          decided_by?: string | null
          decision_metadata?: NonNullable<Json>
          decision_reason?: string | null
          evidence_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          organization_id?: string
          proposed_action?: NonNullable<Json>
          requested_at?: string
          requested_authority?: string
          requested_by?: string
          resume_token_hash?: string | null
          resumed_at?: string | null
          review_criteria?: string
          review_surface?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_approvals_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: true
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_approvals_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_approvals_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_approvals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_capability_bindings: {
        Row: {
          adapter_kind: string
          capability_definition_id: string
          capability_version: number
          created_at: string
          created_by: string
          enabled: boolean
          id: string
          operation: string
          organization_id: string
          request_template: NonNullable<Json>
          response_mapping: NonNullable<Json>
          supports_dry_run: boolean
          target: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          adapter_kind: string
          capability_definition_id: string
          capability_version: number
          created_at?: string
          created_by: string
          enabled?: boolean
          id?: string
          operation: string
          organization_id: string
          request_template?: NonNullable<Json>
          response_mapping?: NonNullable<Json>
          supports_dry_run?: boolean
          target: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          adapter_kind?: string
          capability_definition_id?: string
          capability_version?: number
          created_at?: string
          created_by?: string
          enabled?: boolean
          id?: string
          operation?: string
          organization_id?: string
          request_template?: NonNullable<Json>
          response_mapping?: NonNullable<Json>
          supports_dry_run?: boolean
          target?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_capability_bindings_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_capability_bindings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_capability_executions: {
        Row: {
          action_id: string
          agent_run_id: string
          binding_id: string
          capability_definition_id: string
          capability_version: number
          completed_at: string | null
          created_at: string
          dry_run_result: Json | null
          error: Json | null
          external_reference: string | null
          external_result: Json | null
          id: string
          idempotency_key: string
          notification_result: Json | null
          organization_id: string
          request_hash: string
          requested_by: string
          requested_payload: NonNullable<Json>
          rollback_reference: string | null
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          action_id: string
          agent_run_id: string
          binding_id: string
          capability_definition_id: string
          capability_version: number
          completed_at?: string | null
          created_at?: string
          dry_run_result?: Json | null
          error?: Json | null
          external_reference?: string | null
          external_result?: Json | null
          id?: string
          idempotency_key: string
          notification_result?: Json | null
          organization_id: string
          request_hash: string
          requested_by: string
          requested_payload: NonNullable<Json>
          rollback_reference?: string | null
          started_at?: string | null
          status?: string
        }
        Update: {
          action_id?: string
          agent_run_id?: string
          binding_id?: string
          capability_definition_id?: string
          capability_version?: number
          completed_at?: string | null
          created_at?: string
          dry_run_result?: Json | null
          error?: Json | null
          external_reference?: string | null
          external_result?: Json | null
          id?: string
          idempotency_key?: string
          notification_result?: Json | null
          organization_id?: string
          request_hash?: string
          requested_by?: string
          requested_payload?: NonNullable<Json>
          rollback_reference?: string | null
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_capability_executions_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_capability_executions_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_capability_executions_binding_id_fkey"
            columns: ["binding_id"]
            isOneToOne: false
            referencedRelation: "agent_capability_bindings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_capability_executions_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_capability_executions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_contract_release_events: {
        Row: {
          actor_id: string
          agent_contract_id: string
          contract_version: number
          created_at: string
          event_type: string
          id: string
          new_status: string
          organization_id: string
          previous_status: string | null
          reason: string | null
          simulation_run_id: string | null
          validation_summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          agent_contract_id: string
          contract_version: number
          created_at?: string
          event_type: string
          id?: string
          new_status: string
          organization_id: string
          previous_status?: string | null
          reason?: string | null
          simulation_run_id?: string | null
          validation_summary?: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          agent_contract_id?: string
          contract_version?: number
          created_at?: string
          event_type?: string
          id?: string
          new_status?: string
          organization_id?: string
          previous_status?: string | null
          reason?: string | null
          simulation_run_id?: string | null
          validation_summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "agent_contract_release_events_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_contract_release_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_contract_release_events_simulation_run_id_fkey"
            columns: ["simulation_run_id"]
            isOneToOne: false
            referencedRelation: "agent_simulation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_contract_versions: {
        Row: {
          agent_contract_id: string
          change_reason: string | null
          change_type: string
          changed_by: string
          contract: NonNullable<Json>
          created_at: string
          id: string
          organization_id: string
          status: string
          validation_summary: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          agent_contract_id: string
          change_reason?: string | null
          change_type: string
          changed_by: string
          contract: NonNullable<Json>
          created_at?: string
          id?: string
          organization_id: string
          status: string
          validation_summary: NonNullable<Json>
          version: number
        }
        Update: {
          agent_contract_id?: string
          change_reason?: string | null
          change_type?: string
          changed_by?: string
          contract?: NonNullable<Json>
          created_at?: string
          id?: string
          organization_id?: string
          status?: string
          validation_summary?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_contract_versions_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_contract_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_contracts: {
        Row: {
          canvas_node_id: string
          compiled_from: NonNullable<Json>
          contract: NonNullable<Json>
          created_at: string
          created_by: string
          current_version: number
          id: string
          label: string
          last_simulation_run_id: string | null
          organization_id: string
          procedure_release_id: string
          published_at: string | null
          published_by: string | null
          published_version: number | null
          service_area_id: string
          simulation_required: boolean
          simulation_status: string
          status: string
          suspended_at: string | null
          suspended_by: string | null
          updated_at: string
          updated_by: string
          validation_summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          canvas_node_id: string
          compiled_from?: NonNullable<Json>
          contract: NonNullable<Json>
          created_at?: string
          created_by: string
          current_version?: number
          id?: string
          label: string
          last_simulation_run_id?: string | null
          organization_id: string
          procedure_release_id: string
          published_at?: string | null
          published_by?: string | null
          published_version?: number | null
          service_area_id: string
          simulation_required?: boolean
          simulation_status?: string
          status?: string
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
          updated_by: string
          validation_summary?: NonNullable<Json>
        }
        Update: {
          canvas_node_id?: string
          compiled_from?: NonNullable<Json>
          contract?: NonNullable<Json>
          created_at?: string
          created_by?: string
          current_version?: number
          id?: string
          label?: string
          last_simulation_run_id?: string | null
          organization_id?: string
          procedure_release_id?: string
          published_at?: string | null
          published_by?: string | null
          published_version?: number | null
          service_area_id?: string
          simulation_required?: boolean
          simulation_status?: string
          status?: string
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
          updated_by?: string
          validation_summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "agent_contracts_last_simulation_run_id_fkey"
            columns: ["last_simulation_run_id"]
            isOneToOne: false
            referencedRelation: "agent_simulation_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_conversations: {
        Row: {
          context_data: Json | null
          conversation_type: string
          created_at: string
          id: string
          organization_id: string
          product_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context_data?: Json | null
          conversation_type?: string
          created_at?: string
          id?: string
          organization_id: string
          product_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          context_data?: Json | null
          conversation_type?: string
          created_at?: string
          id?: string
          organization_id?: string
          product_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_events: {
        Row: {
          action_id: string | null
          agent_run_id: string
          event_type: string
          event_version: number
          id: number
          occurred_at: string
          organization_id: string
          payload: NonNullable<Json>
          visibility: string
        }
        ComputedFields: never
        Insert: {
          action_id?: string | null
          agent_run_id: string
          event_type: string
          event_version?: number
          id?: never
          occurred_at?: string
          organization_id: string
          payload?: NonNullable<Json>
          visibility?: string
        }
        Update: {
          action_id?: string | null
          agent_run_id?: string
          event_type?: string
          event_version?: number
          id?: never
          occurred_at?: string
          organization_id?: string
          payload?: NonNullable<Json>
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_events_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_events_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_evidence_exports: {
        Row: {
          agent_run_id: string
          evidence_snapshot: NonNullable<Json>
          format: string
          generated_at: string
          generated_by: string
          id: string
          organization_id: string
          redaction_profile: string
          snapshot_hash: string
        }
        ComputedFields: never
        Insert: {
          agent_run_id: string
          evidence_snapshot: NonNullable<Json>
          format: string
          generated_at?: string
          generated_by: string
          id?: string
          organization_id: string
          redaction_profile?: string
          snapshot_hash: string
        }
        Update: {
          agent_run_id?: string
          evidence_snapshot?: NonNullable<Json>
          format?: string
          generated_at?: string
          generated_by?: string
          id?: string
          organization_id?: string
          redaction_profile?: string
          snapshot_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_evidence_exports_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_evidence_exports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_facts: {
        Row: {
          agent_run_id: string
          confidence: number | null
          created_at: string
          fact_key: string
          id: string
          organization_id: string
          sensitivity: string
          source_reference: string
          source_type: string
          superseded_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          agent_run_id: string
          confidence?: number | null
          created_at?: string
          fact_key: string
          id?: string
          organization_id: string
          sensitivity?: string
          source_reference: string
          source_type: string
          superseded_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          agent_run_id?: string
          confidence?: number | null
          created_at?: string
          fact_key?: string
          id?: string
          organization_id?: string
          sensitivity?: string
          source_reference?: string
          source_type?: string
          superseded_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "agent_facts_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_facts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_facts_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "agent_facts"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_run_deliverables: {
        Row: {
          action_id: string | null
          agent_run_id: string
          content: NonNullable<Json>
          created_at: string
          deliverable_key: string
          evidence_action_ids: string[]
          format: string
          id: string
          label: string
          organization_id: string
          revision: number
          sensitivity: string
          status: string
        }
        ComputedFields: never
        Insert: {
          action_id?: string | null
          agent_run_id: string
          content: NonNullable<Json>
          created_at?: string
          deliverable_key: string
          evidence_action_ids?: string[]
          format?: string
          id?: string
          label: string
          organization_id: string
          revision?: number
          sensitivity?: string
          status?: string
        }
        Update: {
          action_id?: string | null
          agent_run_id?: string
          content?: NonNullable<Json>
          created_at?: string
          deliverable_key?: string
          evidence_action_ids?: string[]
          format?: string
          id?: string
          label?: string
          organization_id?: string
          revision?: number
          sensitivity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_run_deliverables_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_run_deliverables_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_run_deliverables_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          action_count: number
          agent_contract_id: string
          agent_contract_version: number
          capability_call_count: number
          capability_drift: NonNullable<Json>
          capability_snapshot: NonNullable<Json>
          clarification_turn_count: number
          completed_at: string | null
          completion_result: Json | null
          completion_tokens: number
          consecutive_error_count: number
          control_snapshot: NonNullable<Json>
          cost_usd: number
          created_at: string
          credits_used: number
          deliverable_count: number
          id: string
          invocation_depth: number
          model_calls: number
          model_profile: string
          next_sequence: number
          objective: string
          organization_id: string
          parent_agent_run_id: string | null
          parent_node_id: string
          procedure_capability_invocation_id: string | null
          prompt_tokens: number
          records_read: number
          resolved_objective: string | null
          scope_snapshot: NonNullable<Json>
          slice_count: number
          star_execution_id: string
          started_at: string | null
          status: string
          systems_accessed: string[]
          write_count: number
        }
        ComputedFields: never
        Insert: {
          action_count?: number
          agent_contract_id: string
          agent_contract_version: number
          capability_call_count?: number
          capability_drift?: NonNullable<Json>
          capability_snapshot: NonNullable<Json>
          clarification_turn_count?: number
          completed_at?: string | null
          completion_result?: Json | null
          completion_tokens?: number
          consecutive_error_count?: number
          control_snapshot?: NonNullable<Json>
          cost_usd?: number
          created_at?: string
          credits_used?: number
          deliverable_count?: number
          id?: string
          invocation_depth?: number
          model_calls?: number
          model_profile: string
          next_sequence?: number
          objective: string
          organization_id: string
          parent_agent_run_id?: string | null
          parent_node_id: string
          procedure_capability_invocation_id?: string | null
          prompt_tokens?: number
          records_read?: number
          resolved_objective?: string | null
          scope_snapshot: NonNullable<Json>
          slice_count?: number
          star_execution_id: string
          started_at?: string | null
          status?: string
          systems_accessed?: string[]
          write_count?: number
        }
        Update: {
          action_count?: number
          agent_contract_id?: string
          agent_contract_version?: number
          capability_call_count?: number
          capability_drift?: NonNullable<Json>
          capability_snapshot?: NonNullable<Json>
          clarification_turn_count?: number
          completed_at?: string | null
          completion_result?: Json | null
          completion_tokens?: number
          consecutive_error_count?: number
          control_snapshot?: NonNullable<Json>
          cost_usd?: number
          created_at?: string
          credits_used?: number
          deliverable_count?: number
          id?: string
          invocation_depth?: number
          model_calls?: number
          model_profile?: string
          next_sequence?: number
          objective?: string
          organization_id?: string
          parent_agent_run_id?: string | null
          parent_node_id?: string
          procedure_capability_invocation_id?: string | null
          prompt_tokens?: number
          records_read?: number
          resolved_objective?: string | null
          scope_snapshot?: NonNullable<Json>
          slice_count?: number
          star_execution_id?: string
          started_at?: string | null
          status?: string
          systems_accessed?: string[]
          write_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_parent_agent_run_id_fkey"
            columns: ["parent_agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_procedure_capability_invocation_id_fkey"
            columns: ["procedure_capability_invocation_id"]
            isOneToOne: false
            referencedRelation: "procedure_capability_invocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs_legacy_launch: {
        Row: {
          agent_type: string
          cost_estimate_tokens: number | null
          created_at: string
          ended_at: string | null
          id: string
          launch_id: string
          log_text: string | null
          started_at: string | null
          state: string | null
        }
        ComputedFields: never
        Insert: {
          agent_type: string
          cost_estimate_tokens?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          launch_id: string
          log_text?: string | null
          started_at?: string | null
          state?: string | null
        }
        Update: {
          agent_type?: string
          cost_estimate_tokens?: number | null
          created_at?: string
          ended_at?: string | null
          id?: string
          launch_id?: string
          log_text?: string | null
          started_at?: string | null
          state?: string | null
        }
        Relationships: []
      }
      agent_runtime_controls: {
        Row: {
          block_capability_execution: boolean
          block_new_runs: boolean
          cancel_active_runs: boolean
          changed_at: string
          changed_by: string
          enabled: boolean
          expires_at: string | null
          id: string
          organization_id: string
          reason: string
          scope_id: string
          scope_type: string
        }
        ComputedFields: never
        Insert: {
          block_capability_execution?: boolean
          block_new_runs?: boolean
          cancel_active_runs?: boolean
          changed_at?: string
          changed_by: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          organization_id: string
          reason?: string
          scope_id: string
          scope_type: string
        }
        Update: {
          block_capability_execution?: boolean
          block_new_runs?: boolean
          cancel_active_runs?: boolean
          changed_at?: string
          changed_by?: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          organization_id?: string
          reason?: string
          scope_id?: string
          scope_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runtime_controls_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_simulation_results: {
        Row: {
          action_trace: NonNullable<Json>
          created_at: string
          expected: NonNullable<Json>
          failures: NonNullable<Json>
          id: string
          observed: NonNullable<Json>
          organization_id: string
          passed: boolean
          scenario_id: string
          scenario_name: string
          simulation_run_id: string
        }
        ComputedFields: never
        Insert: {
          action_trace?: NonNullable<Json>
          created_at?: string
          expected: NonNullable<Json>
          failures?: NonNullable<Json>
          id?: string
          observed: NonNullable<Json>
          organization_id: string
          passed: boolean
          scenario_id: string
          scenario_name: string
          simulation_run_id: string
        }
        Update: {
          action_trace?: NonNullable<Json>
          created_at?: string
          expected?: NonNullable<Json>
          failures?: NonNullable<Json>
          id?: string
          observed?: NonNullable<Json>
          organization_id?: string
          passed?: boolean
          scenario_id?: string
          scenario_name?: string
          simulation_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_simulation_results_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_simulation_results_simulation_run_id_fkey"
            columns: ["simulation_run_id"]
            isOneToOne: false
            referencedRelation: "agent_simulation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_simulation_runs: {
        Row: {
          agent_contract_id: string
          completed_at: string | null
          contract_version: number
          failed_scenarios: number
          id: string
          mode: string
          organization_id: string
          passed_scenarios: number
          simulation_suite_id: string
          started_at: string
          started_by: string
          status: string
          total_scenarios: number
        }
        ComputedFields: never
        Insert: {
          agent_contract_id: string
          completed_at?: string | null
          contract_version: number
          failed_scenarios?: number
          id?: string
          mode: string
          organization_id: string
          passed_scenarios?: number
          simulation_suite_id: string
          started_at?: string
          started_by: string
          status?: string
          total_scenarios?: number
        }
        Update: {
          agent_contract_id?: string
          completed_at?: string | null
          contract_version?: number
          failed_scenarios?: number
          id?: string
          mode?: string
          organization_id?: string
          passed_scenarios?: number
          simulation_suite_id?: string
          started_at?: string
          started_by?: string
          status?: string
          total_scenarios?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_simulation_runs_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_simulation_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_simulation_runs_simulation_suite_id_fkey"
            columns: ["simulation_suite_id"]
            isOneToOne: false
            referencedRelation: "agent_simulation_suites"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_simulation_suites: {
        Row: {
          agent_contract_id: string
          contract_version: number
          created_at: string
          created_by: string
          generated_from: NonNullable<Json>
          id: string
          name: string
          organization_id: string
          scenarios: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          agent_contract_id: string
          contract_version: number
          created_at?: string
          created_by: string
          generated_from?: NonNullable<Json>
          id?: string
          name: string
          organization_id: string
          scenarios: NonNullable<Json>
        }
        Update: {
          agent_contract_id?: string
          contract_version?: number
          created_at?: string
          created_by?: string
          generated_from?: NonNullable<Json>
          id?: string
          name?: string
          organization_id?: string
          scenarios?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "agent_simulation_suites_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_simulation_suites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_enablement_packs: {
        Row: {
          competitor_tags: string[] | null
          content_markdown: string | null
          context_data: Json | null
          created_at: string
          created_by: string | null
          id: string
          is_auto_refresh: boolean | null
          last_refreshed_at: string | null
          launch_ids: string[] | null
          organization_id: string
          pack_type: string
          performance_metrics: Json | null
          persona_tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          competitor_tags?: string[] | null
          content_markdown?: string | null
          context_data?: Json | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_auto_refresh?: boolean | null
          last_refreshed_at?: string | null
          launch_ids?: string[] | null
          organization_id: string
          pack_type: string
          performance_metrics?: Json | null
          persona_tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          competitor_tags?: string[] | null
          content_markdown?: string | null
          context_data?: Json | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_auto_refresh?: boolean | null
          last_refreshed_at?: string | null
          launch_ids?: string[] | null
          organization_id?: string
          pack_type?: string
          performance_metrics?: Json | null
          persona_tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_generations: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          artifact_type: string
          created_at: string
          id: string
          input_context_json: Json | null
          launch_id: string
          output_json: Json | null
          prompt: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          artifact_type: string
          created_at?: string
          id?: string
          input_context_json?: Json | null
          launch_id: string
          output_json?: Json | null
          prompt?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          artifact_type?: string
          created_at?: string
          id?: string
          input_context_json?: Json | null
          launch_id?: string
          output_json?: Json | null
          prompt?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          key_hash: string
          label: string
          last_used_at: string | null
          last_used_ip: string | null
          organization_id: string
          prefix: string
          revoked_at: string | null
          revoked_by: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          key_hash: string
          label: string
          last_used_at?: string | null
          last_used_ip?: string | null
          organization_id: string
          prefix: string
          revoked_at?: string | null
          revoked_by?: string | null
          scopes?: string[]
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          label?: string
          last_used_at?: string | null
          last_used_ip?: string | null
          organization_id?: string
          prefix?: string
          revoked_at?: string | null
          revoked_by?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      app_secrets: {
        Row: {
          created_at: string
          id: string
          name: string
          secret: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          secret: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          secret?: string
          updated_at?: string
        }
        Relationships: []
      }
      assurance_attempts: {
        Row: {
          completed_at: string | null
          created_at: string
          expires_at: string | null
          failure_reason: string | null
          id: string
          method: string
          policy_id: string
          provider_reference: string | null
          session_id: string
          status: string
          task_id: string | null
          verified_scopes: string[]
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          expires_at?: string | null
          failure_reason?: string | null
          id?: string
          method: string
          policy_id: string
          provider_reference?: string | null
          session_id: string
          status: string
          task_id?: string | null
          verified_scopes?: string[]
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          expires_at?: string | null
          failure_reason?: string | null
          id?: string
          method?: string
          policy_id?: string
          provider_reference?: string | null
          session_id?: string
          status?: string
          task_id?: string | null
          verified_scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "assurance_attempts_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "assurance_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assurance_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assurance_attempts_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      assurance_policies: {
        Row: {
          created_at: string
          id: string
          level: string
          max_attempts: number
          methods: NonNullable<Json>
          name: string
          organization_id: string
          policy_key: string
          scopes: string[]
          status: string
          ttl_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level: string
          max_attempts?: number
          methods?: NonNullable<Json>
          name: string
          organization_id: string
          policy_key: string
          scopes?: string[]
          status?: string
          ttl_seconds?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          max_attempts?: number
          methods?: NonNullable<Json>
          name?: string
          organization_id?: string
          policy_key?: string
          scopes?: string[]
          status?: string
          ttl_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assurance_policies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: string
          impersonated_user_id: string | null
          metadata: Json | null
          resource_id: string | null
          resource_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          impersonated_user_id?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          impersonated_user_id?: string | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
        }
        Relationships: []
      }
      authentication_method_versions: {
        Row: {
          accessibility_routes: NonNullable<Json>
          assurance_strength: string
          created_at: string
          created_by: string | null
          description: string
          expiry_seconds: number | null
          id: string
          issued_claims: NonNullable<Json>
          label: string
          method_configuration: NonNullable<Json>
          method_key: string
          organization_id: string
          provider_key: string | null
          published_at: string | null
          published_by: string | null
          status: string
          supported_service_areas: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accessibility_routes?: NonNullable<Json>
          assurance_strength?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expiry_seconds?: number | null
          id?: string
          issued_claims?: NonNullable<Json>
          label: string
          method_configuration?: NonNullable<Json>
          method_key: string
          organization_id: string
          provider_key?: string | null
          published_at?: string | null
          published_by?: string | null
          status?: string
          supported_service_areas?: string[]
          updated_at?: string
          version: number
        }
        Update: {
          accessibility_routes?: NonNullable<Json>
          assurance_strength?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expiry_seconds?: number | null
          id?: string
          issued_claims?: NonNullable<Json>
          label?: string
          method_configuration?: NonNullable<Json>
          method_key?: string
          organization_id?: string
          provider_key?: string | null
          published_at?: string | null
          published_by?: string | null
          status?: string
          supported_service_areas?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "authentication_method_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_access_requirements: {
        Row: {
          accepted_proof_methods: string[]
          action_confirmation_required: boolean
          availability: string
          capability_key: string
          connector_key: string
          created_at: string
          created_by: string | null
          dataset_key: string | null
          description: string
          fallback: string
          id: string
          label: string
          minimum_identity_assurance: string
          permitted_output_fields: string[]
          procedure_id: string | null
          prohibited_output_fields: string[]
          published_at: string | null
          published_policy_id: string | null
          purpose: string
          required_relationships: string[]
          required_resource_bindings: NonNullable<Json>
          review_status: string
          runtime_scope: string
          service_id: string
          source: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_proof_methods?: string[]
          action_confirmation_required?: boolean
          availability?: string
          capability_key: string
          connector_key: string
          created_at?: string
          created_by?: string | null
          dataset_key?: string | null
          description?: string
          fallback?: string
          id?: string
          label: string
          minimum_identity_assurance?: string
          permitted_output_fields?: string[]
          procedure_id?: string | null
          prohibited_output_fields?: string[]
          published_at?: string | null
          published_policy_id?: string | null
          purpose?: string
          required_relationships?: string[]
          required_resource_bindings?: NonNullable<Json>
          review_status?: string
          runtime_scope?: string
          service_id: string
          source?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accepted_proof_methods?: string[]
          action_confirmation_required?: boolean
          availability?: string
          capability_key?: string
          connector_key?: string
          created_at?: string
          created_by?: string | null
          dataset_key?: string | null
          description?: string
          fallback?: string
          id?: string
          label?: string
          minimum_identity_assurance?: string
          permitted_output_fields?: string[]
          procedure_id?: string | null
          prohibited_output_fields?: string[]
          published_at?: string | null
          published_policy_id?: string | null
          purpose?: string
          required_relationships?: string[]
          required_resource_bindings?: NonNullable<Json>
          review_status?: string
          runtime_scope?: string
          service_id?: string
          source?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_access_requirements_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_access_requirements_published_policy_id_fkey"
            columns: ["published_policy_id"]
            isOneToOne: false
            referencedRelation: "runtime_capability_access_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_access_requirements_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_decisions: {
        Row: {
          confidence: number | null
          created_at: string
          decision_class: string
          decision_key: string
          id: string
          label: string
          owner_role: string
          question: string
          rationale: string
          recommendation: NonNullable<Json>
          resolution: Json | null
          service_id: string
          source_refs: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          decision_class?: string
          decision_key: string
          id?: string
          label: string
          owner_role?: string
          question: string
          rationale?: string
          recommendation?: NonNullable<Json>
          resolution?: Json | null
          service_id: string
          source_refs?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          decision_class?: string
          decision_key?: string
          id?: string
          label?: string
          owner_role?: string
          question?: string
          rationale?: string
          recommendation?: NonNullable<Json>
          resolution?: Json | null
          service_id?: string
          source_refs?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_decisions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_generation_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          generation_explanation: NonNullable<Json>
          id: string
          input_manifest: NonNullable<Json>
          model_name: string | null
          model_provider: string | null
          prompt_version: string | null
          proposed_changes: NonNullable<Json>
          quality_issues: NonNullable<Json>
          quality_score: number | null
          raw_response: Json | null
          requested_by: string | null
          revision_count: number
          service_id: string
          service_plan: NonNullable<Json>
          source_coverage: NonNullable<Json>
          status: string
          system_coverage: NonNullable<Json>
          system_prompt: string | null
          user_prompt: string | null
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          generation_explanation?: NonNullable<Json>
          id?: string
          input_manifest?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          prompt_version?: string | null
          proposed_changes?: NonNullable<Json>
          quality_issues?: NonNullable<Json>
          quality_score?: number | null
          raw_response?: Json | null
          requested_by?: string | null
          revision_count?: number
          service_id: string
          service_plan?: NonNullable<Json>
          source_coverage?: NonNullable<Json>
          status?: string
          system_coverage?: NonNullable<Json>
          system_prompt?: string | null
          user_prompt?: string | null
          warnings?: NonNullable<Json>
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          generation_explanation?: NonNullable<Json>
          id?: string
          input_manifest?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          prompt_version?: string | null
          proposed_changes?: NonNullable<Json>
          quality_issues?: NonNullable<Json>
          quality_score?: number | null
          raw_response?: Json | null
          requested_by?: string | null
          revision_count?: number
          service_id?: string
          service_plan?: NonNullable<Json>
          source_coverage?: NonNullable<Json>
          status?: string
          system_coverage?: NonNullable<Json>
          system_prompt?: string | null
          user_prompt?: string | null
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_generation_runs_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_interaction_requirements: {
        Row: {
          accessibility_fallback: NonNullable<Json>
          component_key: string
          configuration: NonNullable<Json>
          created_at: string
          created_by: string | null
          display_order: number
          id: string
          label: string
          minimum_access_requirement_id: string | null
          procedure_id: string | null
          purpose: string
          required: boolean
          requirement_key: string
          review_status: string
          semantic_fact_keys: string[]
          service_id: string
          skippable: boolean
          source: string
          supported_channels: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accessibility_fallback?: NonNullable<Json>
          component_key: string
          configuration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          label: string
          minimum_access_requirement_id?: string | null
          procedure_id?: string | null
          purpose?: string
          required?: boolean
          requirement_key: string
          review_status?: string
          semantic_fact_keys?: string[]
          service_id: string
          skippable?: boolean
          source?: string
          supported_channels?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accessibility_fallback?: NonNullable<Json>
          component_key?: string
          configuration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          label?: string
          minimum_access_requirement_id?: string | null
          procedure_id?: string | null
          purpose?: string
          required?: boolean
          requirement_key?: string
          review_status?: string
          semantic_fact_keys?: string[]
          service_id?: string
          skippable?: boolean
          source?: string
          supported_channels?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_interaction__minimum_access_requirement_i_fkey"
            columns: ["minimum_access_requirement_id"]
            isOneToOne: false
            referencedRelation: "autonomy_service_access_requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_interaction_requirements_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_interaction_requirements_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_procedures: {
        Row: {
          created_at: string
          display_order: number
          is_primary: boolean
          procedure_id: string
          purpose: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          is_primary?: boolean
          procedure_id: string
          purpose?: string
          service_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          is_primary?: boolean
          procedure_id?: string
          purpose?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_procedures_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: true
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_procedures_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_releases: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          manifest?: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at?: string | null
          published_by?: string | null
          release_name: string
          scenario_summary?: NonNullable<Json>
          service_area_id: string
          service_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          validation_report?: NonNullable<Json>
          version: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          manifest?: NonNullable<Json>
          manifest_hash?: string
          organization_id?: string
          published_at?: string | null
          published_by?: string | null
          release_name?: string
          scenario_summary?: NonNullable<Json>
          service_area_id?: string
          service_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          validation_report?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_releases_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_releases_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_releases_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_source_links: {
        Row: {
          applicability: string
          created_at: string
          knowledge_document_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          applicability?: string
          created_at?: string
          knowledge_document_id: string
          service_id: string
        }
        Update: {
          applicability?: string
          created_at?: string
          knowledge_document_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_source_links_knowledge_document_id_fkey"
            columns: ["knowledge_document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_service_source_links_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_service_systems: {
        Row: {
          connector_id: string
          created_at: string
          datasets: NonNullable<Json>
          id: string
          mapping_status: string
          procedure_runtime_enabled: boolean
          required_capabilities: NonNullable<Json>
          resident_runtime_enabled: boolean
          role_description: string
          service_id: string
          staff_runtime_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connector_id: string
          created_at?: string
          datasets?: NonNullable<Json>
          id?: string
          mapping_status?: string
          procedure_runtime_enabled?: boolean
          required_capabilities?: NonNullable<Json>
          resident_runtime_enabled?: boolean
          role_description?: string
          service_id: string
          staff_runtime_enabled?: boolean
          updated_at?: string
        }
        Update: {
          connector_id?: string
          created_at?: string
          datasets?: NonNullable<Json>
          id?: string
          mapping_status?: string
          procedure_runtime_enabled?: boolean
          required_capabilities?: NonNullable<Json>
          resident_runtime_enabled?: boolean
          role_description?: string
          service_id?: string
          staff_runtime_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_service_systems_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_services: {
        Row: {
          audience: string
          channels: string[]
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          organization_id: string
          outcome: string
          owner_role: string
          readiness: NonNullable<Json>
          service_area_id: string
          setup_state: NonNullable<Json>
          slug: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          channels?: string[]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name: string
          organization_id: string
          outcome?: string
          owner_role?: string
          readiness?: NonNullable<Json>
          service_area_id: string
          setup_state?: NonNullable<Json>
          slug: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string
          channels?: string[]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name?: string
          organization_id?: string
          outcome?: string
          owner_role?: string
          readiness?: NonNullable<Json>
          service_area_id?: string
          setup_state?: NonNullable<Json>
          slug?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_services_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autonomy_services_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_invoices: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          hosted_invoice_url: string | null
          id: string
          issued_at: string
          organization_id: string
          pdf_url: string | null
          status: string
          stripe_invoice_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          hosted_invoice_url?: string | null
          id?: string
          issued_at: string
          organization_id: string
          pdf_url?: string | null
          status: string
          stripe_invoice_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          hosted_invoice_url?: string | null
          id?: string
          issued_at?: string
          organization_id?: string
          pdf_url?: string | null
          status?: string
          stripe_invoice_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_engagement: {
        Row: {
          asset_id: string | null
          buyer_contact: string | null
          buyer_room_id: string
          engaged_at: string
          engagement_type: string
          id: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          buyer_contact?: string | null
          buyer_room_id: string
          engaged_at?: string
          engagement_type: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          asset_id?: string | null
          buyer_contact?: string | null
          buyer_room_id?: string
          engaged_at?: string
          engagement_type?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "buyer_engagement_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "enablement_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_engagement_buyer_room_id_fkey"
            columns: ["buyer_room_id"]
            isOneToOne: false
            referencedRelation: "buyer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_room_assets: {
        Row: {
          added_at: string
          asset_id: string
          asset_order: number | null
          buyer_room_id: string
          id: string
          is_featured: boolean | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          asset_id: string
          asset_order?: number | null
          buyer_room_id: string
          id?: string
          is_featured?: boolean | null
        }
        Update: {
          added_at?: string
          asset_id?: string
          asset_order?: number | null
          buyer_room_id?: string
          id?: string
          is_featured?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "buyer_room_assets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "enablement_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buyer_room_assets_buyer_room_id_fkey"
            columns: ["buyer_room_id"]
            isOneToOne: false
            referencedRelation: "buyer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_room_templates: {
        Row: {
          content_tags: Json | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_default: boolean | null
          map_template: NonNullable<Json>
          name: string
          organization_id: string
          template_type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content_tags?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          map_template?: NonNullable<Json>
          name: string
          organization_id: string
          template_type: string
          updated_at?: string | null
        }
        Update: {
          content_tags?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          map_template?: NonNullable<Json>
          name?: string
          organization_id?: string
          template_type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      buyer_rooms: {
        Row: {
          access_token: string | null
          buyer_company: string | null
          buyer_contacts: Json | null
          created_at: string
          created_by: string | null
          custom_branding: Json | null
          deal_id: string | null
          expires_at: string | null
          id: string
          launch_id: string | null
          mutual_action_plan: Json | null
          organization_id: string
          room_name: string
          status: string | null
          template_data: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          buyer_company?: string | null
          buyer_contacts?: Json | null
          created_at?: string
          created_by?: string | null
          custom_branding?: Json | null
          deal_id?: string | null
          expires_at?: string | null
          id?: string
          launch_id?: string | null
          mutual_action_plan?: Json | null
          organization_id: string
          room_name: string
          status?: string | null
          template_data?: Json | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          buyer_company?: string | null
          buyer_contacts?: Json | null
          created_at?: string
          created_by?: string | null
          custom_branding?: Json | null
          deal_id?: string | null
          expires_at?: string | null
          id?: string
          launch_id?: string | null
          mutual_action_plan?: Json | null
          organization_id?: string
          room_name?: string
          status?: string | null
          template_data?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      cached_articles: {
        Row: {
          cache_date: string
          created_at: string
          id: string
          image_url: string | null
          product_id: string
          source: string | null
          summary: string | null
          title: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          cache_date?: string
          created_at?: string
          id?: string
          image_url?: string | null
          product_id: string
          source?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          cache_date?: string
          created_at?: string
          id?: string
          image_url?: string | null
          product_id?: string
          source?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      canny_boards: {
        Row: {
          canny_id: string
          created_at: string | null
          id: string
          integration_id: string
          name: string
          post_count: number | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          canny_id: string
          created_at?: string | null
          id?: string
          integration_id: string
          name: string
          post_count?: number | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          canny_id?: string
          created_at?: string | null
          id?: string
          integration_id?: string
          name?: string
          post_count?: number | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "canny_boards_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      canny_posts: {
        Row: {
          author_name: string | null
          board_id: string | null
          canny_created_at: string | null
          canny_id: string
          comment_count: number | null
          created_at: string | null
          details: string | null
          id: string
          integration_id: string
          score: number | null
          status: string | null
          title: string
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          board_id?: string | null
          canny_created_at?: string | null
          canny_id: string
          comment_count?: number | null
          created_at?: string | null
          details?: string | null
          id?: string
          integration_id: string
          score?: number | null
          status?: string | null
          title: string
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          author_name?: string | null
          board_id?: string | null
          canny_created_at?: string | null
          canny_id?: string
          comment_count?: number | null
          created_at?: string | null
          details?: string | null
          id?: string
          integration_id?: string
          score?: number | null
          status?: string | null
          title?: string
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "canny_posts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      canny_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "canny_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_definition_versions: {
        Row: {
          capability_definition_id: string
          change_reason: string | null
          change_type: string
          changed_by: string
          created_at: string
          id: string
          organization_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          capability_definition_id: string
          change_reason?: string | null
          change_type: string
          changed_by: string
          created_at?: string
          id?: string
          organization_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          capability_definition_id?: string
          change_reason?: string | null
          change_type?: string
          changed_by?: string
          created_at?: string
          id?: string
          organization_id?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "capability_definition_versions_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capability_definition_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_definitions: {
        Row: {
          approval_defaults: NonNullable<Json>
          audit_behaviour: string
          capability_key: string
          certification: string
          certified_at: string | null
          certified_by: string | null
          created_at: string
          created_by: string
          current_version: number
          data_sensitivity: string
          default_authority: string | null
          description: string
          dry_run_required: boolean
          dry_run_supported: boolean
          effect: string
          enabled: boolean
          error_policy: NonNullable<Json>
          id: string
          idempotent: boolean
          input_schema: NonNullable<Json>
          metadata: NonNullable<Json>
          minimum_authentication: string | null
          name: string
          organization_id: string
          output_schema: NonNullable<Json>
          provider_id: string
          provider_type: string
          rate_limit: string | null
          recoverable_errors: string[]
          reversible: boolean
          risk: string
          scope_template: NonNullable<Json>
          source_reference: NonNullable<Json>
          timeout_seconds: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          approval_defaults?: NonNullable<Json>
          audit_behaviour?: string
          capability_key: string
          certification?: string
          certified_at?: string | null
          certified_by?: string | null
          created_at?: string
          created_by: string
          current_version?: number
          data_sensitivity: string
          default_authority?: string | null
          description?: string
          dry_run_required?: boolean
          dry_run_supported?: boolean
          effect: string
          enabled?: boolean
          error_policy?: NonNullable<Json>
          id?: string
          idempotent?: boolean
          input_schema?: NonNullable<Json>
          metadata?: NonNullable<Json>
          minimum_authentication?: string | null
          name: string
          organization_id: string
          output_schema?: NonNullable<Json>
          provider_id: string
          provider_type: string
          rate_limit?: string | null
          recoverable_errors?: string[]
          reversible?: boolean
          risk: string
          scope_template?: NonNullable<Json>
          source_reference?: NonNullable<Json>
          timeout_seconds?: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          approval_defaults?: NonNullable<Json>
          audit_behaviour?: string
          capability_key?: string
          certification?: string
          certified_at?: string | null
          certified_by?: string | null
          created_at?: string
          created_by?: string
          current_version?: number
          data_sensitivity?: string
          default_authority?: string | null
          description?: string
          dry_run_required?: boolean
          dry_run_supported?: boolean
          effect?: string
          enabled?: boolean
          error_policy?: NonNullable<Json>
          id?: string
          idempotent?: boolean
          input_schema?: NonNullable<Json>
          metadata?: NonNullable<Json>
          minimum_authentication?: string | null
          name?: string
          organization_id?: string
          output_schema?: NonNullable<Json>
          provider_id?: string
          provider_type?: string
          rate_limit?: string | null
          recoverable_errors?: string[]
          reversible?: boolean
          risk?: string
          scope_template?: NonNullable<Json>
          source_reference?: NonNullable<Json>
          timeout_seconds?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_definitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      case_command_idempotency: {
        Row: {
          command_name: string
          created_at: string
          idempotency_key: string
          organization_id: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          command_name: string
          created_at?: string
          idempotency_key: string
          organization_id: string
          result: NonNullable<Json>
        }
        Update: {
          command_name?: string
          created_at?: string
          idempotency_key?: string
          organization_id?: string
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "case_command_idempotency_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      case_conversation_links: {
        Row: {
          case_id: string
          created_at: string
          id: string
          relationship: string
          session_id: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          relationship?: string
          session_id: string
          task_id?: string | null
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          relationship?: string
          session_id?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_conversation_links_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_conversation_links_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_conversation_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      case_deadlines: {
        Row: {
          breached_at: string | null
          calculation_inputs: NonNullable<Json>
          case_id: string
          completed_at: string | null
          created_at: string
          deadline_key: string
          decision_model_id: string | null
          due_at: string
          id: string
          label: string
          paused_at: string | null
          policy_pack_id: string | null
          source_kind: string
          source_reference: string | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          breached_at?: string | null
          calculation_inputs?: NonNullable<Json>
          case_id: string
          completed_at?: string | null
          created_at?: string
          deadline_key: string
          decision_model_id?: string | null
          due_at: string
          id?: string
          label: string
          paused_at?: string | null
          policy_pack_id?: string | null
          source_kind?: string
          source_reference?: string | null
          started_at?: string
        }
        Update: {
          breached_at?: string | null
          calculation_inputs?: NonNullable<Json>
          case_id?: string
          completed_at?: string | null
          created_at?: string
          deadline_key?: string
          decision_model_id?: string | null
          due_at?: string
          id?: string
          label?: string
          paused_at?: string | null
          policy_pack_id?: string | null
          source_kind?: string
          source_reference?: string | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_deadlines_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_deadlines_decision_model_id_fkey"
            columns: ["decision_model_id"]
            isOneToOne: false
            referencedRelation: "service_decision_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_deadlines_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      case_events: {
        Row: {
          actor_id: string | null
          actor_type: string
          case_id: string
          correlation_id: string
          created_at: string
          event_type: string
          execution_id: string | null
          id: string
          metadata: NonNullable<Json>
          new_value: Json | null
          node_id: string | null
          organization_id: string
          previous_value: Json | null
          reason: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_type: string
          case_id: string
          correlation_id?: string
          created_at?: string
          event_type: string
          execution_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          new_value?: Json | null
          node_id?: string | null
          organization_id: string
          previous_value?: Json | null
          reason?: string | null
          source?: string
        }
        Update: {
          actor_id?: string | null
          actor_type?: string
          case_id?: string
          correlation_id?: string
          created_at?: string
          event_type?: string
          execution_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          new_value?: Json | null
          node_id?: string | null
          organization_id?: string
          previous_value?: Json | null
          reason?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_events_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_events_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      case_evidence_links: {
        Row: {
          case_id: string
          classification: string
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          evidence_id: string
          evidence_kind: string
          execution_id: string | null
          id: string
          node_id: string | null
          purpose: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          classification?: string
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          evidence_id: string
          evidence_kind: string
          execution_id?: string | null
          id?: string
          node_id?: string | null
          purpose?: string | null
          source?: string
        }
        Update: {
          case_id?: string
          classification?: string
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          evidence_id?: string
          evidence_kind?: string
          execution_id?: string | null
          id?: string
          node_id?: string | null
          purpose?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_evidence_links_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_evidence_links_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      case_execution_links: {
        Row: {
          case_id: string
          created_at: string
          execution_id: string
          id: string
          relationship: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          execution_id: string
          id?: string
          relationship?: string
        }
        Update: {
          case_id?: string
          created_at?: string
          execution_id?: string
          id?: string
          relationship?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_execution_links_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_execution_links_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      case_external_references: {
        Row: {
          case_id: string
          connector_id: string
          created_at: string
          external_id: string
          external_url: string | null
          id: string
          is_primary: boolean
          object_type: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          connector_id: string
          created_at?: string
          external_id: string
          external_url?: string | null
          id?: string
          is_primary?: boolean
          object_type: string
        }
        Update: {
          case_id?: string
          connector_id?: string
          created_at?: string
          external_id?: string
          external_url?: string | null
          id?: string
          is_primary?: boolean
          object_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_external_references_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_locations: {
        Row: {
          case_id: string
          created_at: string
          display_label: string | null
          id: string
          location_id: string
          metadata: NonNullable<Json>
          role_key: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          display_label?: string | null
          id?: string
          location_id: string
          metadata?: NonNullable<Json>
          role_key?: string
        }
        Update: {
          case_id?: string
          created_at?: string
          display_label?: string | null
          id?: string
          location_id?: string
          metadata?: NonNullable<Json>
          role_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_locations_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_notes: {
        Row: {
          actor_id: string | null
          actor_type: string
          body: string
          case_id: string
          created_at: string
          execution_id: string | null
          id: string
          node_id: string | null
          note_kind: string
          redacted_at: string | null
          redacted_by: string | null
          redaction_reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_type: string
          body: string
          case_id: string
          created_at?: string
          execution_id?: string | null
          id?: string
          node_id?: string | null
          note_kind?: string
          redacted_at?: string | null
          redacted_by?: string | null
          redaction_reason?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_type?: string
          body?: string
          case_id?: string
          created_at?: string
          execution_id?: string | null
          id?: string
          node_id?: string | null
          note_kind?: string
          redacted_at?: string | null
          redacted_by?: string | null
          redaction_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_notes_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_notes_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      case_parties: {
        Row: {
          case_id: string
          created_at: string
          display_name: string | null
          id: string
          is_primary: boolean
          metadata: NonNullable<Json>
          party_id: string
          role_key: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          display_name?: string | null
          id?: string
          is_primary?: boolean
          metadata?: NonNullable<Json>
          party_id: string
          role_key: string
        }
        Update: {
          case_id?: string
          created_at?: string
          display_name?: string | null
          id?: string
          is_primary?: boolean
          metadata?: NonNullable<Json>
          party_id?: string
          role_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_parties_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_relationships: {
        Row: {
          case_id: string
          created_at: string
          created_by: string | null
          id: string
          related_case_id: string
          relationship: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          related_case_id: string
          relationship: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          related_case_id?: string
          relationship?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_relationships_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_relationships_related_case_id_fkey"
            columns: ["related_case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      case_tasks: {
        Row: {
          assigned_team_id: string | null
          assigned_user_id: string | null
          case_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          decision_contract: NonNullable<Json>
          description: string
          due_at: string | null
          escalation_at: string | null
          evidence_context: NonNullable<Json>
          execution_id: string | null
          id: string
          node_execution_id: string | null
          node_id: string | null
          organization_id: string
          outcome_key: string | null
          policy_context: NonNullable<Json>
          rationale: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_team_id?: string | null
          assigned_user_id?: string | null
          case_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          decision_contract?: NonNullable<Json>
          description?: string
          due_at?: string | null
          escalation_at?: string | null
          evidence_context?: NonNullable<Json>
          execution_id?: string | null
          id?: string
          node_execution_id?: string | null
          node_id?: string | null
          organization_id: string
          outcome_key?: string | null
          policy_context?: NonNullable<Json>
          rationale?: string | null
          status?: string
          task_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_team_id?: string | null
          assigned_user_id?: string | null
          case_id?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          decision_contract?: NonNullable<Json>
          description?: string
          due_at?: string | null
          escalation_at?: string | null
          evidence_context?: NonNullable<Json>
          execution_id?: string | null
          id?: string
          node_execution_id?: string | null
          node_id?: string | null
          organization_id?: string
          outcome_key?: string | null
          policy_context?: NonNullable<Json>
          rationale?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_tasks_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tasks_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tasks_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tasks_node_execution_id_fkey"
            columns: ["node_execution_id"]
            isOneToOne: false
            referencedRelation: "node_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      case_type_versions: {
        Row: {
          case_type_id: string
          created_at: string
          id: string
          layout: NonNullable<Json>
          permissions: NonNullable<Json>
          published_at: string | null
          published_by: string | null
          schema: NonNullable<Json>
          schema_hash: string | null
          sla_model: NonNullable<Json>
          status: string
          status_model: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          case_type_id: string
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          permissions?: NonNullable<Json>
          published_at?: string | null
          published_by?: string | null
          schema?: NonNullable<Json>
          schema_hash?: string | null
          sla_model?: NonNullable<Json>
          status?: string
          status_model?: NonNullable<Json>
          version: number
        }
        Update: {
          case_type_id?: string
          created_at?: string
          id?: string
          layout?: NonNullable<Json>
          permissions?: NonNullable<Json>
          published_at?: string | null
          published_by?: string | null
          schema?: NonNullable<Json>
          schema_hash?: string | null
          sla_model?: NonNullable<Json>
          status?: string
          status_model?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "case_type_versions_case_type_id_fkey"
            columns: ["case_type_id"]
            isOneToOne: false
            referencedRelation: "case_types"
            referencedColumns: ["id"]
          },
        ]
      }
      case_types: {
        Row: {
          case_type_key: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_enabled: boolean
          name: string
          organization_id: string
          service_area_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          case_type_key: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_enabled?: boolean
          name: string
          organization_id: string
          service_area_id: string
          updated_at?: string
        }
        Update: {
          case_type_key?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_enabled?: boolean
          name?: string
          organization_id?: string
          service_area_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_types_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_query_cache: {
        Row: {
          created_at: string
          expires_at: string
          hit_count: number
          id: string
          last_hit_at: string | null
          model_used: string | null
          organization_id: string
          query_embedding: string
          query_text: string
          response_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          hit_count?: number
          id?: string
          last_hit_at?: string | null
          model_used?: string | null
          organization_id: string
          query_embedding: string
          query_text: string
          response_text: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          hit_count?: number
          id?: string
          last_hit_at?: string | null
          model_used?: string | null
          organization_id?: string
          query_embedding?: string
          query_text?: string
          response_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_query_cache_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      closed_lost_analyses: {
        Row: {
          ai_recommendation: string | null
          analyzed_at: string
          created_at: string
          deal_hubspot_id: string
          deal_name: string | null
          id: string
          integration_id: string
          loss_category: string
          loss_summary: string | null
          organization_id: string
          productboard_pushed: boolean
          slack_notified: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_recommendation?: string | null
          analyzed_at?: string
          created_at?: string
          deal_hubspot_id: string
          deal_name?: string | null
          id?: string
          integration_id: string
          loss_category?: string
          loss_summary?: string | null
          organization_id: string
          productboard_pushed?: boolean
          slack_notified?: boolean
          updated_at?: string
        }
        Update: {
          ai_recommendation?: string | null
          analyzed_at?: string
          created_at?: string
          deal_hubspot_id?: string
          deal_name?: string | null
          id?: string
          integration_id?: string
          loss_category?: string
          loss_summary?: string | null
          organization_id?: string
          productboard_pushed?: boolean
          slack_notified?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "closed_lost_analyses_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "closed_lost_analyses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_agent_logs: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          payload: NonNullable<Json>
          routine: string
          status: string
          worker: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          payload?: NonNullable<Json>
          routine: string
          status?: string
          worker: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          payload?: NonNullable<Json>
          routine?: string
          status?: string
          worker?: string
        }
        Relationships: []
      }
      comp_assets: {
        Row: {
          competitor_tags: string[] | null
          created_at: string
          created_by: string | null
          feature_ids: string[] | null
          id: string
          organization_id: string
          persona_tags: string[] | null
          stage_tags: string[] | null
          storage_path: string | null
          title: string
          type: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          competitor_tags?: string[] | null
          created_at?: string
          created_by?: string | null
          feature_ids?: string[] | null
          id?: string
          organization_id: string
          persona_tags?: string[] | null
          stage_tags?: string[] | null
          storage_path?: string | null
          title: string
          type: string
          url?: string | null
        }
        Update: {
          competitor_tags?: string[] | null
          created_at?: string
          created_by?: string | null
          feature_ids?: string[] | null
          id?: string
          organization_id?: string
          persona_tags?: string[] | null
          stage_tags?: string[] | null
          storage_path?: string | null
          title?: string
          type?: string
          url?: string | null
        }
        Relationships: []
      }
      comp_battlecard_sections: {
        Row: {
          battlecard_id: string
          confidence: number | null
          content_md: string | null
          created_at: string
          id: string
          organization_id: string
          section_key: string
          sources: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          battlecard_id: string
          confidence?: number | null
          content_md?: string | null
          created_at?: string
          id?: string
          organization_id: string
          section_key: string
          sources?: Json | null
          updated_at?: string
        }
        Update: {
          battlecard_id?: string
          confidence?: number | null
          content_md?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          section_key?: string
          sources?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_battlecard_sections_battlecard_id_fkey"
            columns: ["battlecard_id"]
            isOneToOne: false
            referencedRelation: "comp_battlecards"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_battlecards: {
        Row: {
          competitor_id: string
          created_at: string
          id: string
          last_refreshed_at: string | null
          lose_traps: string | null
          organization_id: string
          summary: string | null
          updated_at: string
          win_strategy: string | null
        }
        ComputedFields: never
        Insert: {
          competitor_id: string
          created_at?: string
          id?: string
          last_refreshed_at?: string | null
          lose_traps?: string | null
          organization_id: string
          summary?: string | null
          updated_at?: string
          win_strategy?: string | null
        }
        Update: {
          competitor_id?: string
          created_at?: string
          id?: string
          last_refreshed_at?: string | null
          lose_traps?: string | null
          organization_id?: string
          summary?: string | null
          updated_at?: string
          win_strategy?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comp_battlecards_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "comp_competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_competitor_changes: {
        Row: {
          change_type: Database["public"]["Enums"]["competitor_change_type"]
          competitor_id: string
          confidence: number | null
          created_at: string
          detected_at: string
          diff: Json | null
          id: string
          impacts: Json | null
          organization_id: string
          reviewed_by: string | null
          source: string | null
          status: Database["public"]["Enums"]["review_status"]
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          change_type: Database["public"]["Enums"]["competitor_change_type"]
          competitor_id: string
          confidence?: number | null
          created_at?: string
          detected_at?: string
          diff?: Json | null
          id?: string
          impacts?: Json | null
          organization_id: string
          reviewed_by?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          summary?: string | null
        }
        Update: {
          change_type?: Database["public"]["Enums"]["competitor_change_type"]
          competitor_id?: string
          confidence?: number | null
          created_at?: string
          detected_at?: string
          diff?: Json | null
          id?: string
          impacts?: Json | null
          organization_id?: string
          reviewed_by?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["review_status"]
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comp_competitor_changes_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "comp_competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_competitor_metrics: {
        Row: {
          ability_to_execute: number | null
          brand: number | null
          competitor_id: string
          created_at: string
          csat: number | null
          date: string
          functional_breadth: number | null
          id: string
          innovation_pace: number | null
          market_penetration: number | null
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          ability_to_execute?: number | null
          brand?: number | null
          competitor_id: string
          created_at?: string
          csat?: number | null
          date?: string
          functional_breadth?: number | null
          id?: string
          innovation_pace?: number | null
          market_penetration?: number | null
          organization_id: string
        }
        Update: {
          ability_to_execute?: number | null
          brand?: number | null
          competitor_id?: string
          created_at?: string
          csat?: number | null
          date?: string
          functional_breadth?: number | null
          id?: string
          innovation_pace?: number | null
          market_penetration?: number | null
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_competitor_metrics_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "comp_competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      comp_competitors: {
        Row: {
          analysis_notes: Json | null
          blurb: string | null
          cache_last_updated_at: string | null
          cache_ttl_hours: number | null
          category: string | null
          context_hash: string | null
          created_at: string
          created_by: string | null
          differentiators: string[] | null
          functionality_matrix: Json | null
          id: string
          logo_url: string | null
          name: string
          organization_id: string
          pricing: Json | null
          quadrant_execution: number | null
          quadrant_placement: string | null
          quadrant_vision: number | null
          recent_developments: Json | null
          relevance_rank: number | null
          relevance_rationale: string | null
          source: string | null
          swot: Json | null
          tags: string[] | null
          threat_score: number | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          analysis_notes?: Json | null
          blurb?: string | null
          cache_last_updated_at?: string | null
          cache_ttl_hours?: number | null
          category?: string | null
          context_hash?: string | null
          created_at?: string
          created_by?: string | null
          differentiators?: string[] | null
          functionality_matrix?: Json | null
          id?: string
          logo_url?: string | null
          name: string
          organization_id: string
          pricing?: Json | null
          quadrant_execution?: number | null
          quadrant_placement?: string | null
          quadrant_vision?: number | null
          recent_developments?: Json | null
          relevance_rank?: number | null
          relevance_rationale?: string | null
          source?: string | null
          swot?: Json | null
          tags?: string[] | null
          threat_score?: number | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          analysis_notes?: Json | null
          blurb?: string | null
          cache_last_updated_at?: string | null
          cache_ttl_hours?: number | null
          category?: string | null
          context_hash?: string | null
          created_at?: string
          created_by?: string | null
          differentiators?: string[] | null
          functionality_matrix?: Json | null
          id?: string
          logo_url?: string | null
          name?: string
          organization_id?: string
          pricing?: Json | null
          quadrant_execution?: number | null
          quadrant_placement?: string | null
          quadrant_vision?: number | null
          recent_developments?: Json | null
          relevance_rank?: number | null
          relevance_rationale?: string | null
          source?: string | null
          swot?: Json | null
          tags?: string[] | null
          threat_score?: number | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      comp_max_digests: {
        Row: {
          audio_path: string | null
          created_at: string
          date: string
          delivered_to: string[] | null
          id: string
          organization_id: string
          summary_text: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          created_at?: string
          date?: string
          delivered_to?: string[] | null
          id?: string
          organization_id: string
          summary_text?: string | null
          user_id: string
        }
        Update: {
          audio_path?: string | null
          created_at?: string
          date?: string
          delivered_to?: string[] | null
          id?: string
          organization_id?: string
          summary_text?: string | null
          user_id?: string
        }
        Relationships: []
      }
      comp_orchestrator_cache: {
        Row: {
          cached_at: string
          created_at: string
          id: string
          organization_id: string
          payload: NonNullable<Json>
          product_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cached_at?: string
          created_at?: string
          id?: string
          organization_id: string
          payload: NonNullable<Json>
          product_id?: string | null
          updated_at?: string
        }
        Update: {
          cached_at?: string
          created_at?: string
          id?: string
          organization_id?: string
          payload?: NonNullable<Json>
          product_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comp_orchestrator_cache_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comp_orchestrator_cache_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      competitors: {
        Row: {
          ability_to_execute: number | null
          brand_strength: number | null
          category: string | null
          created_at: string
          description: string | null
          functional_breadth: number | null
          id: string
          innovation_pace: number | null
          logo_url: string | null
          market_penetration: number | null
          name: string
          product_id: string
          tags: string[] | null
          threat_score: number | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          ability_to_execute?: number | null
          brand_strength?: number | null
          category?: string | null
          created_at?: string
          description?: string | null
          functional_breadth?: number | null
          id?: string
          innovation_pace?: number | null
          logo_url?: string | null
          market_penetration?: number | null
          name: string
          product_id: string
          tags?: string[] | null
          threat_score?: number | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          ability_to_execute?: number | null
          brand_strength?: number | null
          category?: string | null
          created_at?: string
          description?: string | null
          functional_breadth?: number | null
          id?: string
          innovation_pace?: number | null
          logo_url?: string | null
          market_penetration?: number | null
          name?: string
          product_id?: string
          tags?: string[] | null
          threat_score?: number | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      connector_capability_versions: {
        Row: {
          adapter_operation: string
          canonical_inputs: NonNullable<Json>
          canonical_outputs: NonNullable<Json>
          capability_key: string
          connector_key: string
          created_at: string
          created_by: string | null
          dataset_key: string
          default_exposure: string
          description: string
          id: string
          label: string
          manifest_hash: string | null
          operation: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          status: string
          supported_runtime_scopes: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          adapter_operation: string
          canonical_inputs?: NonNullable<Json>
          canonical_outputs?: NonNullable<Json>
          capability_key: string
          connector_key: string
          created_at?: string
          created_by?: string | null
          dataset_key: string
          default_exposure?: string
          description?: string
          id?: string
          label: string
          manifest_hash?: string | null
          operation: string
          organization_id: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          supported_runtime_scopes?: string[]
          updated_at?: string
          version: number
        }
        Update: {
          adapter_operation?: string
          canonical_inputs?: NonNullable<Json>
          canonical_outputs?: NonNullable<Json>
          capability_key?: string
          connector_key?: string
          created_at?: string
          created_by?: string | null
          dataset_key?: string
          default_exposure?: string
          description?: string
          id?: string
          label?: string
          manifest_hash?: string | null
          operation?: string
          organization_id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          supported_runtime_scopes?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "connector_capability_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_evaluations: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          evaluation_key: string
          evaluator: string
          id: string
          organization_id: string
          passed: boolean | null
          score: number | null
          session_id: string | null
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          evaluation_key: string
          evaluator: string
          id?: string
          organization_id: string
          passed?: boolean | null
          score?: number | null
          session_id?: string | null
          task_id?: string | null
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          evaluation_key?: string
          evaluator?: string
          id?: string
          organization_id?: string
          passed?: boolean | null
          score?: number | null
          session_id?: string | null
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_evaluations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_evaluations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_evaluations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          idempotency_key: string | null
          payload: NonNullable<Json>
          session_id: string
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          idempotency_key?: string | null
          payload?: NonNullable<Json>
          session_id: string
          task_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string | null
          payload?: NonNullable<Json>
          session_id?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_messages: {
        Row: {
          channel: string
          content: string
          created_at: string
          direction: string
          id: string
          metadata: NonNullable<Json>
          session_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          content: string
          created_at?: string
          direction: string
          id?: string
          metadata?: NonNullable<Json>
          session_id: string
        }
        Update: {
          channel?: string
          content?: string
          created_at?: string
          direction?: string
          id?: string
          metadata?: NonNullable<Json>
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_runtime_spans: {
        Row: {
          completed_at: string | null
          completion_tokens: number | null
          duration_ms: number | null
          error_code: string | null
          id: string
          input_summary: NonNullable<Json>
          model_name: string | null
          name: string
          organization_id: string
          output_summary: NonNullable<Json>
          parent_span_id: string | null
          prompt_tokens: number | null
          session_id: string | null
          span_type: string
          started_at: string
          status: string
          task_id: string | null
          trace_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completion_tokens?: number | null
          duration_ms?: number | null
          error_code?: string | null
          id?: string
          input_summary?: NonNullable<Json>
          model_name?: string | null
          name: string
          organization_id: string
          output_summary?: NonNullable<Json>
          parent_span_id?: string | null
          prompt_tokens?: number | null
          session_id?: string | null
          span_type: string
          started_at?: string
          status: string
          task_id?: string | null
          trace_id: string
        }
        Update: {
          completed_at?: string | null
          completion_tokens?: number | null
          duration_ms?: number | null
          error_code?: string | null
          id?: string
          input_summary?: NonNullable<Json>
          model_name?: string | null
          name?: string
          organization_id?: string
          output_summary?: NonNullable<Json>
          parent_span_id?: string | null
          prompt_tokens?: number | null
          session_id?: string | null
          span_type?: string
          started_at?: string
          status?: string
          task_id?: string | null
          trace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_runtime_spans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_runtime_spans_parent_span_id_fkey"
            columns: ["parent_span_id"]
            isOneToOne: false
            referencedRelation: "conversation_runtime_spans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_runtime_spans_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_runtime_spans_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_sessions: {
        Row: {
          active_task_id: string | null
          assurance: NonNullable<Json>
          captured_fields: NonNullable<Json>
          channel: string
          citizen_identifier: string
          created_at: string
          current_procedure_key: string | null
          id: string
          organization_id: string
          service_area_id: string
          star_execution_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_task_id?: string | null
          assurance?: NonNullable<Json>
          captured_fields?: NonNullable<Json>
          channel: string
          citizen_identifier: string
          created_at?: string
          current_procedure_key?: string | null
          id?: string
          organization_id: string
          service_area_id: string
          star_execution_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          active_task_id?: string | null
          assurance?: NonNullable<Json>
          captured_fields?: NonNullable<Json>
          channel?: string
          citizen_identifier?: string
          created_at?: string
          current_procedure_key?: string | null
          id?: string
          organization_id?: string
          service_area_id?: string
          star_execution_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_sessions_active_task_id_fkey"
            columns: ["active_task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_sessions_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_sessions_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_tasks: {
        Row: {
          created_at: string
          decisions: NonNullable<Json>
          evidence: NonNullable<Json>
          facts: NonNullable<Json>
          id: string
          organization_id: string
          phase: string
          procedure_key: string
          session_id: string
          star_execution_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decisions?: NonNullable<Json>
          evidence?: NonNullable<Json>
          facts?: NonNullable<Json>
          id?: string
          organization_id: string
          phase?: string
          procedure_key: string
          session_id: string
          star_execution_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decisions?: NonNullable<Json>
          evidence?: NonNullable<Json>
          facts?: NonNullable<Json>
          id?: string
          organization_id?: string
          phase?: string
          procedure_key?: string
          session_id?: string
          star_execution_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_tasks_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_rules: {
        Row: {
          category: string
          created_at: string
          display_label: string | null
          effective_from: string
          is_active: boolean
          model: string | null
          provider: string | null
          rule_id: string
          tier: string | null
          unit_credit_cost: number
          unit_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          display_label?: string | null
          effective_from?: string
          is_active?: boolean
          model?: string | null
          provider?: string | null
          rule_id: string
          tier?: string | null
          unit_credit_cost: number
          unit_type: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          display_label?: string | null
          effective_from?: string
          is_active?: boolean
          model?: string | null
          provider?: string | null
          rule_id?: string
          tier?: string | null
          unit_credit_cost?: number
          unit_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_touchpoints: {
        Row: {
          account_id: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          id: string
          launch_id: string | null
          organization_id: string
          source_provider: string | null
          tactic_id: string | null
          touch_datetime: string
          utm_json: Json | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          launch_id?: string | null
          organization_id: string
          source_provider?: string | null
          tactic_id?: string | null
          touch_datetime?: string
          utm_json?: Json | null
        }
        Update: {
          account_id?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          launch_id?: string | null
          organization_id?: string
          source_provider?: string | null
          tactic_id?: string | null
          touch_datetime?: string
          utm_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_touchpoints_tactic_id_fkey"
            columns: ["tactic_id"]
            isOneToOne: false
            referencedRelation: "launch_tactics"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: string | null
          created_at: string
          extracted_text: string | null
          file_path: string
          file_size: number | null
          file_type: string
          id: string
          metadata: Json | null
          name: string
          processing_status: string | null
          product_id: string | null
          source_id: string | null
          source_type: string | null
          tags: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          extracted_text?: string | null
          file_path: string
          file_size?: number | null
          file_type: string
          id?: string
          metadata?: Json | null
          name: string
          processing_status?: string | null
          product_id?: string | null
          source_id?: string | null
          source_type?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          extracted_text?: string | null
          file_path?: string
          file_size?: number | null
          file_type?: string
          id?: string
          metadata?: Json | null
          name?: string
          processing_status?: string | null
          product_id?: string | null
          source_id?: string | null
          source_type?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      element_links: {
        Row: {
          child_element_id: string
          created_at: string
          id: string
          link_type: string | null
          parent_element_id: string
        }
        ComputedFields: never
        Insert: {
          child_element_id: string
          created_at?: string
          id?: string
          link_type?: string | null
          parent_element_id: string
        }
        Update: {
          child_element_id?: string
          created_at?: string
          id?: string
          link_type?: string | null
          parent_element_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "element_links_child_element_id_fkey"
            columns: ["child_element_id"]
            isOneToOne: false
            referencedRelation: "mission_elements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "element_links_parent_element_id_fkey"
            columns: ["parent_element_id"]
            isOneToOne: false
            referencedRelation: "mission_elements"
            referencedColumns: ["id"]
          },
        ]
      }
      enablement_analytics: {
        Row: {
          asset_id: string | null
          calculated_at: string
          id: string
          metadata: Json | null
          metric_type: string
          metric_value: number
          organization_id: string
          pack_id: string | null
          period_end: string
          period_start: string
          room_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          calculated_at?: string
          id?: string
          metadata?: Json | null
          metric_type: string
          metric_value: number
          organization_id: string
          pack_id?: string | null
          period_end: string
          period_start: string
          room_id?: string | null
        }
        Update: {
          asset_id?: string | null
          calculated_at?: string
          id?: string
          metadata?: Json | null
          metric_type?: string
          metric_value?: number
          organization_id?: string
          pack_id?: string | null
          period_end?: string
          period_start?: string
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enablement_analytics_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "enablement_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enablement_analytics_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "ai_enablement_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enablement_analytics_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "buyer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      enablement_assets: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          download_count: number | null
          expires_at: string | null
          file_size: number | null
          file_type: string
          file_url: string | null
          id: string
          is_active: boolean | null
          launch_ids: string[] | null
          organization_id: string
          performance_score: number | null
          persona_tags: string[] | null
          stage_tags: string[] | null
          storage_path: string | null
          tags: string[] | null
          title: string
          updated_at: string
          version: number | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          download_count?: number | null
          expires_at?: string | null
          file_size?: number | null
          file_type: string
          file_url?: string | null
          id?: string
          is_active?: boolean | null
          launch_ids?: string[] | null
          organization_id: string
          performance_score?: number | null
          persona_tags?: string[] | null
          stage_tags?: string[] | null
          storage_path?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          version?: number | null
          view_count?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          download_count?: number | null
          expires_at?: string | null
          file_size?: number | null
          file_type?: string
          file_url?: string | null
          id?: string
          is_active?: boolean | null
          launch_ids?: string[] | null
          organization_id?: string
          performance_score?: number | null
          persona_tags?: string[] | null
          stage_tags?: string[] | null
          storage_path?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          version?: number | null
          view_count?: number | null
        }
        Relationships: []
      }
      executive_summaries: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          features_hash: string
          generated_at: string
          id: string
          launch_id: string
          productboard_release_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          features_hash: string
          generated_at?: string
          id?: string
          launch_id: string
          productboard_release_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          features_hash?: string
          generated_at?: string
          id?: string
          launch_id?: string
          productboard_release_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      govuk_notify_notifications: {
        Row: {
          channel: string
          created_at: string
          error_message: string | null
          id: string
          node_id: string | null
          notify_notification_id: string | null
          reference: string | null
          star_execution_id: string | null
          status: string
          template_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          error_message?: string | null
          id?: string
          node_id?: string | null
          notify_notification_id?: string | null
          reference?: string | null
          star_execution_id?: string | null
          status: string
          template_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          node_id?: string | null
          notify_notification_id?: string | null
          reference?: string | null
          star_execution_id?: string | null
          status?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "govuk_notify_notifications_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      govuk_pay_payments: {
        Row: {
          amount_pence: number
          created_at: string
          error_message: string | null
          id: string
          node_id: string | null
          payment_id: string | null
          reference: string
          resumed_at: string | null
          star_execution_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          created_at?: string
          error_message?: string | null
          id?: string
          node_id?: string | null
          payment_id?: string | null
          reference: string
          resumed_at?: string | null
          star_execution_id?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          amount_pence?: number
          created_at?: string
          error_message?: string | null
          id?: string
          node_id?: string | null
          payment_id?: string | null
          reference?: string
          resumed_at?: string | null
          star_execution_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "govuk_pay_payments_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      heygen_avatar_cache: {
        Row: {
          avatars: NonNullable<Json>
          cached_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          avatars: NonNullable<Json>
          cached_at?: string
          id: number
        }
        Update: {
          avatars?: NonNullable<Json>
          cached_at?: string
          id?: number
        }
        Relationships: []
      }
      heygen_org_settings: {
        Row: {
          allowed_avatar_ids: string[]
          created_at: string
          default_avatar_id: string | null
          default_locale: string
          id: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_avatar_ids?: string[]
          created_at?: string
          default_avatar_id?: string | null
          default_locale?: string
          id?: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          allowed_avatar_ids?: string[]
          created_at?: string
          default_avatar_id?: string | null
          default_locale?: string
          id?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      hubspot_companies: {
        Row: {
          annual_revenue: number | null
          city: string | null
          company_owner: string | null
          country: string | null
          create_date: string | null
          created_at: string | null
          domain: string | null
          hubspot_id: string
          id: string
          industry: string | null
          integration_id: string
          last_modified_date: string | null
          name: string | null
          number_of_employees: number | null
          phone: string | null
          properties: Json | null
          state: string | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          annual_revenue?: number | null
          city?: string | null
          company_owner?: string | null
          country?: string | null
          create_date?: string | null
          created_at?: string | null
          domain?: string | null
          hubspot_id: string
          id?: string
          industry?: string | null
          integration_id: string
          last_modified_date?: string | null
          name?: string | null
          number_of_employees?: number | null
          phone?: string | null
          properties?: Json | null
          state?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          annual_revenue?: number | null
          city?: string | null
          company_owner?: string | null
          country?: string | null
          create_date?: string | null
          created_at?: string | null
          domain?: string | null
          hubspot_id?: string
          id?: string
          industry?: string | null
          integration_id?: string
          last_modified_date?: string | null
          name?: string | null
          number_of_employees?: number | null
          phone?: string | null
          properties?: Json | null
          state?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      hubspot_contacts: {
        Row: {
          company: string | null
          contact_owner: string | null
          create_date: string | null
          created_at: string | null
          email: string | null
          first_name: string | null
          first_page_seen: string | null
          hubspot_id: string
          id: string
          integration_id: string
          job_title: string | null
          last_modified_date: string | null
          last_name: string | null
          lead_status: string | null
          lifecycle_stage: string | null
          original_referrer: string | null
          phone: string | null
          properties: Json | null
          updated_at: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          contact_owner?: string | null
          create_date?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          first_page_seen?: string | null
          hubspot_id: string
          id?: string
          integration_id: string
          job_title?: string | null
          last_modified_date?: string | null
          last_name?: string | null
          lead_status?: string | null
          lifecycle_stage?: string | null
          original_referrer?: string | null
          phone?: string | null
          properties?: Json | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          company?: string | null
          contact_owner?: string | null
          create_date?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          first_page_seen?: string | null
          hubspot_id?: string
          id?: string
          integration_id?: string
          job_title?: string | null
          last_modified_date?: string | null
          last_name?: string | null
          lead_status?: string | null
          lifecycle_stage?: string | null
          original_referrer?: string | null
          phone?: string | null
          properties?: Json | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_contacts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_custom_object_records: {
        Row: {
          created_at: string
          hubspot_created_at: string | null
          hubspot_id: string
          hubspot_updated_at: string | null
          id: string
          integration_id: string
          object_name: string
          object_type_id: string
          properties: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hubspot_created_at?: string | null
          hubspot_id: string
          hubspot_updated_at?: string | null
          id?: string
          integration_id: string
          object_name: string
          object_type_id: string
          properties?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          hubspot_created_at?: string | null
          hubspot_id?: string
          hubspot_updated_at?: string | null
          id?: string
          integration_id?: string
          object_name?: string
          object_type_id?: string
          properties?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_custom_object_records_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_deal_attributions: {
        Row: {
          attribution_confidence: number | null
          attribution_reason: string | null
          created_at: string | null
          deal_id: string | null
          id: string
          tactic_id: string | null
          updated_at: string | null
          utm_match_data: Json | null
        }
        ComputedFields: never
        Insert: {
          attribution_confidence?: number | null
          attribution_reason?: string | null
          created_at?: string | null
          deal_id?: string | null
          id?: string
          tactic_id?: string | null
          updated_at?: string | null
          utm_match_data?: Json | null
        }
        Update: {
          attribution_confidence?: number | null
          attribution_reason?: string | null
          created_at?: string | null
          deal_id?: string | null
          id?: string
          tactic_id?: string | null
          updated_at?: string | null
          utm_match_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_deal_attributions_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "hubspot_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hubspot_deal_attributions_tactic_id_fkey"
            columns: ["tactic_id"]
            isOneToOne: false
            referencedRelation: "launch_tactics"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_deals: {
        Row: {
          amount: number | null
          close_date: string | null
          closed_lost_reason: string | null
          company_hubspot_id: string | null
          company_name: string | null
          create_date: string | null
          created_at: string | null
          deal_name: string | null
          deal_owner: string | null
          deal_stage: string | null
          deal_stage_label: string | null
          deal_type: string | null
          first_page_seen: string | null
          hubspot_id: string
          id: string
          integration_id: string
          is_closed_lost: boolean | null
          is_closed_won: boolean | null
          last_modified_date: string | null
          lead_source: string | null
          original_referrer: string | null
          owner_name: string | null
          pipeline: string | null
          pipeline_label: string | null
          properties: Json | null
          updated_at: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          close_date?: string | null
          closed_lost_reason?: string | null
          company_hubspot_id?: string | null
          company_name?: string | null
          create_date?: string | null
          created_at?: string | null
          deal_name?: string | null
          deal_owner?: string | null
          deal_stage?: string | null
          deal_stage_label?: string | null
          deal_type?: string | null
          first_page_seen?: string | null
          hubspot_id: string
          id?: string
          integration_id: string
          is_closed_lost?: boolean | null
          is_closed_won?: boolean | null
          last_modified_date?: string | null
          lead_source?: string | null
          original_referrer?: string | null
          owner_name?: string | null
          pipeline?: string | null
          pipeline_label?: string | null
          properties?: Json | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          amount?: number | null
          close_date?: string | null
          closed_lost_reason?: string | null
          company_hubspot_id?: string | null
          company_name?: string | null
          create_date?: string | null
          created_at?: string | null
          deal_name?: string | null
          deal_owner?: string | null
          deal_stage?: string | null
          deal_stage_label?: string | null
          deal_type?: string | null
          first_page_seen?: string | null
          hubspot_id?: string
          id?: string
          integration_id?: string
          is_closed_lost?: boolean | null
          is_closed_won?: boolean | null
          last_modified_date?: string | null
          lead_source?: string | null
          original_referrer?: string | null
          owner_name?: string | null
          pipeline?: string | null
          pipeline_label?: string | null
          properties?: Json | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_deals_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_room_triggers: {
        Row: {
          created_at: string | null
          created_room_id: string | null
          error_message: string | null
          hubspot_object_id: string
          hubspot_object_type: string
          id: string
          organization_id: string
          processed_at: string | null
          room_template_id: string | null
          status: string | null
          trigger_data: NonNullable<Json>
          trigger_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_room_id?: string | null
          error_message?: string | null
          hubspot_object_id: string
          hubspot_object_type: string
          id?: string
          organization_id: string
          processed_at?: string | null
          room_template_id?: string | null
          status?: string | null
          trigger_data?: NonNullable<Json>
          trigger_type: string
        }
        Update: {
          created_at?: string | null
          created_room_id?: string | null
          error_message?: string | null
          hubspot_object_id?: string
          hubspot_object_type?: string
          id?: string
          organization_id?: string
          processed_at?: string | null
          room_template_id?: string | null
          status?: string | null
          trigger_data?: NonNullable<Json>
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_room_triggers_created_room_id_fkey"
            columns: ["created_room_id"]
            isOneToOne: false
            referencedRelation: "buyer_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hubspot_room_triggers_room_template_id_fkey"
            columns: ["room_template_id"]
            isOneToOne: false
            referencedRelation: "buyer_room_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          integration_id: string
          pipeline_snapshot: Json | null
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string
          sync_source: string | null
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id: string
          pipeline_snapshot?: Json | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string | null
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id?: string
          pipeline_snapshot?: Json | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string | null
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      icp_data: {
        Row: {
          buying_process: Json | null
          created_at: string
          firmographics: Json | null
          id: string
          product_id: string
          psychographics: Json | null
          technographics: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buying_process?: Json | null
          created_at?: string
          firmographics?: Json | null
          id?: string
          product_id: string
          psychographics?: Json | null
          technographics?: Json | null
          updated_at?: string
        }
        Update: {
          buying_process?: Json | null
          created_at?: string
          firmographics?: Json | null
          id?: string
          product_id?: string
          psychographics?: Json | null
          technographics?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      integration_secrets: {
        Row: {
          created_at: string
          encrypted_access_token: string | null
          encrypted_refresh_token: string | null
          id: string
          integration_id: string
          key_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_access_token?: string | null
          encrypted_refresh_token?: string | null
          id?: string
          integration_id: string
          key_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          encrypted_access_token?: string | null
          encrypted_refresh_token?: string | null
          id?: string
          integration_id?: string
          key_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_sources: {
        Row: {
          created_at: string
          id: string
          integration_type: string
          last_synced_at: string | null
          metadata: Json | null
          product_id: string
          source_identifier: string
          source_name: string | null
          source_url: string | null
          sync_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          integration_type: string
          last_synced_at?: string | null
          metadata?: Json | null
          product_id: string
          source_identifier: string
          source_name?: string | null
          source_url?: string | null
          sync_status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          integration_type?: string
          last_synced_at?: string | null
          metadata?: Json | null
          product_id?: string
          source_identifier?: string
          source_name?: string | null
          source_url?: string | null
          sync_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_sources_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          access_token: string | null
          account_name: string | null
          connection_data: Json | null
          created_at: string
          expires_at: string | null
          id: string
          integration_type: string
          last_synced_at: string | null
          metadata_json: Json | null
          oauth_access_token_enc: string | null
          oauth_refresh_token_enc: string | null
          portal_id: string | null
          product_id: string
          refresh_token: string | null
          scopes: string[] | null
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          account_name?: string | null
          connection_data?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          integration_type: string
          last_synced_at?: string | null
          metadata_json?: Json | null
          oauth_access_token_enc?: string | null
          oauth_refresh_token_enc?: string | null
          portal_id?: string | null
          product_id: string
          refresh_token?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          account_name?: string | null
          connection_data?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          integration_type?: string
          last_synced_at?: string | null
          metadata_json?: Json | null
          oauth_access_token_enc?: string | null
          oauth_refresh_token_enc?: string | null
          portal_id?: string | null
          product_id?: string
          refresh_token?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_knowledge_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          created_by: string | null
          document_id: string
          embedding: string
          id: string
          knowledge_document_id: string | null
          organization_id: string
          product_id: string | null
          service_area_id: string | null
          source: string | null
          title: string
          token_count: number | null
          updated_at: string
          uri: string | null
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          created_by?: string | null
          document_id: string
          embedding: string
          id?: string
          knowledge_document_id?: string | null
          organization_id: string
          product_id?: string | null
          service_area_id?: string | null
          source?: string | null
          title: string
          token_count?: number | null
          updated_at?: string
          uri?: string | null
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          created_by?: string | null
          document_id?: string
          embedding?: string
          id?: string
          knowledge_document_id?: string | null
          organization_id?: string
          product_id?: string | null
          service_area_id?: string | null
          source?: string | null
          title?: string
          token_count?: number | null
          updated_at?: string
          uri?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "internal_knowledge_chunks_knowledge_document_id_fkey"
            columns: ["knowledge_document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_knowledge_chunks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_knowledge_chunks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_knowledge_chunks_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      jira_boards: {
        Row: {
          id: string
          integration_id: string
          jira_board_id: string
          name: string
          project_key: string | null
          synced_at: string | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          integration_id: string
          jira_board_id: string
          name: string
          project_key?: string | null
          synced_at?: string | null
          type?: string | null
        }
        Update: {
          id?: string
          integration_id?: string
          jira_board_id?: string
          name?: string
          project_key?: string | null
          synced_at?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jira_boards_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      jira_epics: {
        Row: {
          board_id: string
          id: string
          integration_id: string
          jira_epic_id: string
          jira_epic_key: string | null
          name: string
          status: string | null
          summary: string | null
          synced_at: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          id?: string
          integration_id: string
          jira_epic_id: string
          jira_epic_key?: string | null
          name: string
          status?: string | null
          summary?: string | null
          synced_at?: string | null
        }
        Update: {
          board_id?: string
          id?: string
          integration_id?: string
          jira_epic_id?: string
          jira_epic_key?: string | null
          name?: string
          status?: string | null
          summary?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jira_epics_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      jira_releases: {
        Row: {
          board_id: string
          description: string | null
          id: string
          integration_id: string
          jira_release_id: string
          name: string
          release_date: string | null
          status: string | null
          synced_at: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          description?: string | null
          id?: string
          integration_id: string
          jira_release_id: string
          name: string
          release_date?: string | null
          status?: string | null
          synced_at?: string | null
        }
        Update: {
          board_id?: string
          description?: string | null
          id?: string
          integration_id?: string
          jira_release_id?: string
          name?: string
          release_date?: string | null
          status?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jira_releases_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      jira_stories: {
        Row: {
          board_id: string
          description: string | null
          epic_id: string | null
          id: string
          integration_id: string
          jira_story_id: string
          jira_story_key: string | null
          priority: string | null
          status: string | null
          summary: string
          synced_at: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          description?: string | null
          epic_id?: string | null
          id?: string
          integration_id: string
          jira_story_id: string
          jira_story_key?: string | null
          priority?: string | null
          status?: string | null
          summary: string
          synced_at?: string | null
        }
        Update: {
          board_id?: string
          description?: string | null
          epic_id?: string | null
          id?: string
          integration_id?: string
          jira_story_id?: string
          jira_story_key?: string | null
          priority?: string | null
          status?: string | null
          summary?: string
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jira_stories_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      jira_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "jira_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_change_impacts: {
        Row: {
          after_text: string | null
          before_text: string | null
          created_at: string
          created_by: string | null
          id: string
          impact_type: string
          knowledge_document_id: string | null
          organization_id: string
          procedure_key: string | null
          procedure_name: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_area_id: string | null
          service_area_procedure_id: string | null
          service_decision_model_id: string | null
          severity: string
          source_ref: string | null
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          after_text?: string | null
          before_text?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          impact_type?: string
          knowledge_document_id?: string | null
          organization_id: string
          procedure_key?: string | null
          procedure_name?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_area_id?: string | null
          service_area_procedure_id?: string | null
          service_decision_model_id?: string | null
          severity?: string
          source_ref?: string | null
          summary: string
          updated_at?: string
        }
        Update: {
          after_text?: string | null
          before_text?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          impact_type?: string
          knowledge_document_id?: string | null
          organization_id?: string
          procedure_key?: string | null
          procedure_name?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_area_id?: string | null
          service_area_procedure_id?: string | null
          service_decision_model_id?: string | null
          severity?: string
          source_ref?: string | null
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_change_impacts_knowledge_document_id_fkey"
            columns: ["knowledge_document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_change_impacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_change_impacts_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_change_impacts_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_change_impacts_service_decision_model_id_fkey"
            columns: ["service_decision_model_id"]
            isOneToOne: false
            referencedRelation: "service_decision_models"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_documents: {
        Row: {
          authority_level: number
          binding_status: string
          checksum: string | null
          chunk_count: number
          citation_behaviour: string
          content_type: string | null
          created_at: string
          created_by: string | null
          document_key: string
          document_type: string
          effective_from: string | null
          effective_to: string | null
          error_message: string | null
          id: string
          indexed_at: string | null
          indexing_status: string
          jurisdiction: string | null
          metadata: NonNullable<Json>
          ontology_mappings: string[]
          organization_id: string
          owner_role: string | null
          review_cycle: string | null
          service_area_id: string | null
          source_method: string | null
          source_publisher: string | null
          source_url: string | null
          title: string
          updated_at: string
          version_label: string | null
        }
        ComputedFields: never
        Insert: {
          authority_level?: number
          binding_status?: string
          checksum?: string | null
          chunk_count?: number
          citation_behaviour?: string
          content_type?: string | null
          created_at?: string
          created_by?: string | null
          document_key: string
          document_type: string
          effective_from?: string | null
          effective_to?: string | null
          error_message?: string | null
          id?: string
          indexed_at?: string | null
          indexing_status?: string
          jurisdiction?: string | null
          metadata?: NonNullable<Json>
          ontology_mappings?: string[]
          organization_id: string
          owner_role?: string | null
          review_cycle?: string | null
          service_area_id?: string | null
          source_method?: string | null
          source_publisher?: string | null
          source_url?: string | null
          title: string
          updated_at?: string
          version_label?: string | null
        }
        Update: {
          authority_level?: number
          binding_status?: string
          checksum?: string | null
          chunk_count?: number
          citation_behaviour?: string
          content_type?: string | null
          created_at?: string
          created_by?: string | null
          document_key?: string
          document_type?: string
          effective_from?: string | null
          effective_to?: string | null
          error_message?: string | null
          id?: string
          indexed_at?: string | null
          indexing_status?: string
          jurisdiction?: string | null
          metadata?: NonNullable<Json>
          ontology_mappings?: string[]
          organization_id?: string
          owner_role?: string | null
          review_cycle?: string | null
          service_area_id?: string | null
          source_method?: string | null
          source_publisher?: string | null
          source_url?: string | null
          title?: string
          updated_at?: string
          version_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_documents_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_entities: {
        Row: {
          confidence_score: number | null
          created_at: string
          created_by: string | null
          description: string | null
          entity_id: string
          entity_type: string
          id: string
          name: string
          product_id: string | null
          properties: NonNullable<Json>
          source_id: string | null
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          entity_id: string
          entity_type: string
          id?: string
          name: string
          product_id?: string | null
          properties?: NonNullable<Json>
          source_id?: string | null
          source_type?: string
          updated_at?: string
        }
        Update: {
          confidence_score?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          name?: string
          product_id?: string | null
          properties?: NonNullable<Json>
          source_id?: string | null
          source_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      knowledge_events: {
        Row: {
          created_at: string
          entity_id: string | null
          event_data: NonNullable<Json>
          event_type: string
          id: string
          metadata: Json | null
          processed_at: string | null
          processing_status: string | null
          product_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          event_data?: NonNullable<Json>
          event_type: string
          id?: string
          metadata?: Json | null
          processed_at?: string | null
          processing_status?: string | null
          product_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          event_data?: NonNullable<Json>
          event_type?: string
          id?: string
          metadata?: Json | null
          processed_at?: string | null
          processing_status?: string | null
          product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_events_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "knowledge_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_relationships: {
        Row: {
          created_at: string
          id: string
          properties: Json | null
          relationship_type: string
          source_entity_id: string
          source_type: string
          strength: number | null
          target_entity_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          properties?: Json | null
          relationship_type: string
          source_entity_id: string
          source_type?: string
          strength?: number | null
          target_entity_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          properties?: Json | null
          relationship_type?: string
          source_entity_id?: string
          source_type?: string
          strength?: number | null
          target_entity_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_relationships_source_entity_id_fkey"
            columns: ["source_entity_id"]
            isOneToOne: false
            referencedRelation: "knowledge_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_relationships_target_entity_id_fkey"
            columns: ["target_entity_id"]
            isOneToOne: false
            referencedRelation: "knowledge_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_assets: {
        Row: {
          approval_status: string | null
          asset_type: string
          associated_channels: string[] | null
          associated_stage: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          file_size: number | null
          file_url: string | null
          id: string
          launch_id: string
          name: string
          owner_id: string | null
          target_icps: string[] | null
          target_personas: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          approval_status?: string | null
          asset_type: string
          associated_channels?: string[] | null
          associated_stage?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          launch_id: string
          name: string
          owner_id?: string | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          updated_at?: string | null
        }
        Update: {
          approval_status?: string | null
          asset_type?: string
          associated_channels?: string[] | null
          associated_stage?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          launch_id?: string
          name?: string
          owner_id?: string | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_assets_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_channels: {
        Row: {
          actual_pipeline_gbp: number | null
          budget: number | null
          budget_committed_gbp: number | null
          budget_planned_gbp: number | null
          budget_spent_gbp: number | null
          channel_type: string
          created_at: string | null
          description: string | null
          due_date: string | null
          forecast_pipeline_gbp: number | null
          id: string
          launch_id: string
          mql_target: number | null
          name: string
          owner_id: string | null
          owner_user_id: string | null
          pipeline_target_gbp: number | null
          progress_pct: number | null
          risk_score: number | null
          roi_pct_actual: number | null
          roi_pct_forecast: number | null
          sql_target: number | null
          status: string | null
          tactics: Json | null
          target_icps: string[] | null
          target_personas: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          actual_pipeline_gbp?: number | null
          budget?: number | null
          budget_committed_gbp?: number | null
          budget_planned_gbp?: number | null
          budget_spent_gbp?: number | null
          channel_type: string
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          forecast_pipeline_gbp?: number | null
          id?: string
          launch_id: string
          mql_target?: number | null
          name: string
          owner_id?: string | null
          owner_user_id?: string | null
          pipeline_target_gbp?: number | null
          progress_pct?: number | null
          risk_score?: number | null
          roi_pct_actual?: number | null
          roi_pct_forecast?: number | null
          sql_target?: number | null
          status?: string | null
          tactics?: Json | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          updated_at?: string | null
        }
        Update: {
          actual_pipeline_gbp?: number | null
          budget?: number | null
          budget_committed_gbp?: number | null
          budget_planned_gbp?: number | null
          budget_spent_gbp?: number | null
          channel_type?: string
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          forecast_pipeline_gbp?: number | null
          id?: string
          launch_id?: string
          mql_target?: number | null
          name?: string
          owner_id?: string | null
          owner_user_id?: string | null
          pipeline_target_gbp?: number | null
          progress_pct?: number | null
          risk_score?: number | null
          roi_pct_actual?: number | null
          roi_pct_forecast?: number | null
          sql_target?: number | null
          status?: string | null
          tactics?: Json | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_channels_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_digests: {
        Row: {
          actions: Json | null
          ai_summary: string | null
          approved_at: string | null
          approved_by: string | null
          content_json: NonNullable<Json>
          created_at: string
          created_by: string | null
          delivered_at: string | null
          digest_date: string
          id: string
          launch_id: string
          opportunities: Json | null
          risks: Json | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actions?: Json | null
          ai_summary?: string | null
          approved_at?: string | null
          approved_by?: string | null
          content_json?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          digest_date?: string
          id?: string
          launch_id: string
          opportunities?: Json | null
          risks?: Json | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          actions?: Json | null
          ai_summary?: string | null
          approved_at?: string | null
          approved_by?: string | null
          content_json?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          digest_date?: string
          id?: string
          launch_id?: string
          opportunities?: Json | null
          risks?: Json | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      launch_enablement_videos: {
        Row: {
          avatar_id: string
          completed_at: string | null
          created_at: string
          created_by_user_id: string
          error_message: string | null
          id: string
          launch_id: string
          locale: string
          provider: string
          script_draft: string
          script_final: string
          status: string
          target_duration_sec: number
          thumbnail_url: string | null
          updated_at: string
          video_id: string
          video_url: string | null
          voice_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_id: string
          completed_at?: string | null
          created_at?: string
          created_by_user_id: string
          error_message?: string | null
          id?: string
          launch_id: string
          locale?: string
          provider?: string
          script_draft: string
          script_final: string
          status?: string
          target_duration_sec: number
          thumbnail_url?: string | null
          updated_at?: string
          video_id: string
          video_url?: string | null
          voice_id?: string | null
        }
        Update: {
          avatar_id?: string
          completed_at?: string | null
          created_at?: string
          created_by_user_id?: string
          error_message?: string | null
          id?: string
          launch_id?: string
          locale?: string
          provider?: string
          script_draft?: string
          script_final?: string
          status?: string
          target_duration_sec?: number
          thumbnail_url?: string | null
          updated_at?: string
          video_id?: string
          video_url?: string | null
          voice_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_enablement_videos_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_events: {
        Row: {
          calendar_sync_id: string | null
          created_at: string | null
          duration_minutes: number | null
          event_date: string | null
          event_type: string
          format: string | null
          id: string
          launch_id: string
          location: string | null
          max_attendees: number | null
          owner_id: string | null
          run_of_show: string | null
          status: string | null
          target_icps: string[] | null
          target_personas: string[] | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          calendar_sync_id?: string | null
          created_at?: string | null
          duration_minutes?: number | null
          event_date?: string | null
          event_type: string
          format?: string | null
          id?: string
          launch_id: string
          location?: string | null
          max_attendees?: number | null
          owner_id?: string | null
          run_of_show?: string | null
          status?: string | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          title: string
          updated_at?: string | null
        }
        Update: {
          calendar_sync_id?: string | null
          created_at?: string | null
          duration_minutes?: number | null
          event_date?: string | null
          event_type?: string
          format?: string | null
          id?: string
          launch_id?: string
          location?: string | null
          max_attendees?: number | null
          owner_id?: string | null
          run_of_show?: string | null
          status?: string | null
          target_icps?: string[] | null
          target_personas?: string[] | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_events_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_icps: {
        Row: {
          annual_revenue_range: string | null
          company_size: string | null
          created_at: string | null
          employee_count_range: string | null
          geography: string | null
          id: string
          industry: string | null
          launch_id: string
          name: string
          owner_id: string | null
          primary_icp: boolean | null
          technology_stack: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          annual_revenue_range?: string | null
          company_size?: string | null
          created_at?: string | null
          employee_count_range?: string | null
          geography?: string | null
          id?: string
          industry?: string | null
          launch_id: string
          name: string
          owner_id?: string | null
          primary_icp?: boolean | null
          technology_stack?: string[] | null
          updated_at?: string | null
        }
        Update: {
          annual_revenue_range?: string | null
          company_size?: string | null
          created_at?: string | null
          employee_count_range?: string | null
          geography?: string | null
          id?: string
          industry?: string | null
          launch_id?: string
          name?: string
          owner_id?: string | null
          primary_icp?: boolean | null
          technology_stack?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_icps_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_messages: {
        Row: {
          ai_summary: string | null
          attachments: Json | null
          author_id: string | null
          content: string
          created_at: string | null
          edit_count: number | null
          edited_at: string | null
          extracted_actions: Json | null
          id: string
          include_in_digest: boolean | null
          launch_id: string
          message_type: string | null
          reactions: Json | null
          related_channel_id: string | null
          related_stage: string | null
          related_task_id: string | null
          sentiment_score: number | null
          status: string | null
          tags: string[] | null
          thread_parent_id: string | null
          title: string | null
          updated_at: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          attachments?: Json | null
          author_id?: string | null
          content: string
          created_at?: string | null
          edit_count?: number | null
          edited_at?: string | null
          extracted_actions?: Json | null
          id?: string
          include_in_digest?: boolean | null
          launch_id: string
          message_type?: string | null
          reactions?: Json | null
          related_channel_id?: string | null
          related_stage?: string | null
          related_task_id?: string | null
          sentiment_score?: number | null
          status?: string | null
          tags?: string[] | null
          thread_parent_id?: string | null
          title?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Update: {
          ai_summary?: string | null
          attachments?: Json | null
          author_id?: string | null
          content?: string
          created_at?: string | null
          edit_count?: number | null
          edited_at?: string | null
          extracted_actions?: Json | null
          id?: string
          include_in_digest?: boolean | null
          launch_id?: string
          message_type?: string | null
          reactions?: Json | null
          related_channel_id?: string | null
          related_stage?: string | null
          related_task_id?: string | null
          sentiment_score?: number | null
          status?: string | null
          tags?: string[] | null
          thread_parent_id?: string | null
          title?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_messages_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_messages_thread_parent_id_fkey"
            columns: ["thread_parent_id"]
            isOneToOne: false
            referencedRelation: "launch_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_messaging: {
        Row: {
          channel_snippets: Json | null
          competitive_differentiators: string[] | null
          core_value_proposition: string | null
          created_at: string | null
          id: string
          key_benefits: Json | null
          launch_id: string
          name: string
          owner_id: string | null
          review_date: string | null
          status: string | null
          taglines: string[] | null
          updated_at: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          channel_snippets?: Json | null
          competitive_differentiators?: string[] | null
          core_value_proposition?: string | null
          created_at?: string | null
          id?: string
          key_benefits?: Json | null
          launch_id: string
          name: string
          owner_id?: string | null
          review_date?: string | null
          status?: string | null
          taglines?: string[] | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          channel_snippets?: Json | null
          competitive_differentiators?: string[] | null
          core_value_proposition?: string | null
          created_at?: string | null
          id?: string
          key_benefits?: Json | null
          launch_id?: string
          name?: string
          owner_id?: string | null
          review_date?: string | null
          status?: string | null
          taglines?: string[] | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_messaging_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_metrics: {
        Row: {
          created_at: string | null
          current_value: number | null
          data_source: string | null
          icp_segment: string | null
          id: string
          last_updated: string | null
          launch_id: string
          measurement_period: string | null
          metric_name: string
          metric_type: string
          persona_segment: string | null
          target_value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_value?: number | null
          data_source?: string | null
          icp_segment?: string | null
          id?: string
          last_updated?: string | null
          launch_id: string
          measurement_period?: string | null
          metric_name: string
          metric_type: string
          persona_segment?: string | null
          target_value?: number | null
        }
        Update: {
          created_at?: string | null
          current_value?: number | null
          data_source?: string | null
          icp_segment?: string | null
          id?: string
          last_updated?: string | null
          launch_id?: string
          measurement_period?: string | null
          metric_name?: string
          metric_type?: string
          persona_segment?: string | null
          target_value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_metrics_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_monitoring_logs: {
        Row: {
          agent_type: string
          created_at: string
          error_message: string | null
          event_data: Json | null
          event_type: string
          execution_time_ms: number | null
          id: string
          launch_id: string | null
          organization_id: string
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_type?: string
          created_at?: string
          error_message?: string | null
          event_data?: Json | null
          event_type: string
          execution_time_ms?: number | null
          id?: string
          launch_id?: string | null
          organization_id: string
          status?: string | null
          user_id?: string | null
        }
        Update: {
          agent_type?: string
          created_at?: string
          error_message?: string | null
          event_data?: Json | null
          event_type?: string
          execution_time_ms?: number | null
          id?: string
          launch_id?: string | null
          organization_id?: string
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      launch_personas: {
        Row: {
          created_at: string | null
          id: string
          jtbd: string[] | null
          launch_id: string
          likely_objections: string[] | null
          owner_id: string | null
          persona_id: string
          primary_persona: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          jtbd?: string[] | null
          launch_id: string
          likely_objections?: string[] | null
          owner_id?: string | null
          persona_id: string
          primary_persona?: boolean | null
        }
        Update: {
          created_at?: string | null
          id?: string
          jtbd?: string[] | null
          launch_id?: string
          likely_objections?: string[] | null
          owner_id?: string | null
          persona_id?: string
          primary_persona?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_personas_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_post_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          id: string
          message_id: string | null
          preview_url: string | null
          reply_id: string | null
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          id?: string
          message_id?: string | null
          preview_url?: string | null
          reply_id?: string | null
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          id?: string
          message_id?: string | null
          preview_url?: string | null
          reply_id?: string | null
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_post_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "launch_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_post_attachments_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "launch_post_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_post_mentions: {
        Row: {
          created_at: string
          id: string
          mention_type: string
          mentioned_role: string | null
          mentioned_user_id: string | null
          message_id: string | null
          notified_at: string | null
          read_at: string | null
          reply_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mention_type: string
          mentioned_role?: string | null
          mentioned_user_id?: string | null
          message_id?: string | null
          notified_at?: string | null
          read_at?: string | null
          reply_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mention_type?: string
          mentioned_role?: string | null
          mentioned_user_id?: string | null
          message_id?: string | null
          notified_at?: string | null
          read_at?: string | null
          reply_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_post_mentions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "launch_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_post_mentions_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "launch_post_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_post_replies: {
        Row: {
          attachments: Json | null
          author_id: string
          content: string
          created_at: string
          edit_count: number | null
          edited_at: string | null
          id: string
          message_id: string
          parent_reply_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          author_id: string
          content: string
          created_at?: string
          edit_count?: number | null
          edited_at?: string | null
          id?: string
          message_id: string
          parent_reply_id?: string | null
          updated_at?: string
        }
        Update: {
          attachments?: Json | null
          author_id?: string
          content?: string
          created_at?: string
          edit_count?: number | null
          edited_at?: string | null
          id?: string
          message_id?: string
          parent_reply_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_post_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "launch_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_post_replies_parent_reply_id_fkey"
            columns: ["parent_reply_id"]
            isOneToOne: false
            referencedRelation: "launch_post_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_post_tasks: {
        Row: {
          assignee_id: string | null
          assignee_role: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          message_id: string
          priority: string | null
          status: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          assignee_role?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          message_id: string
          priority?: string | null
          status?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          assignee_role?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          message_id?: string
          priority?: string | null
          status?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_post_tasks_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "launch_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_release_items: {
        Row: {
          assignee_email: string | null
          assignee_name: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimate: number | null
          id: string
          labels: string[] | null
          launch_id: string
          priority: string | null
          raw_data: Json | null
          source_id: string
          source_identifier: string | null
          source_type: string
          status: string | null
          synced_at: string
          team_name: string | null
          title: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_email?: string | null
          assignee_name?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimate?: number | null
          id?: string
          labels?: string[] | null
          launch_id: string
          priority?: string | null
          raw_data?: Json | null
          source_id: string
          source_identifier?: string | null
          source_type: string
          status?: string | null
          synced_at?: string
          team_name?: string | null
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          assignee_email?: string | null
          assignee_name?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimate?: number | null
          id?: string
          labels?: string[] | null
          launch_id?: string
          priority?: string | null
          raw_data?: Json | null
          source_id?: string
          source_identifier?: string | null
          source_type?: string
          status?: string | null
          synced_at?: string
          team_name?: string | null
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      launch_risks: {
        Row: {
          contingency_plan: string | null
          created_at: string | null
          dependencies: string[] | null
          description: string | null
          id: string
          impact: number | null
          launch_id: string
          likelihood: number | null
          mitigation_plan: string | null
          owner_id: string | null
          review_date: string | null
          risk_score: number | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          contingency_plan?: string | null
          created_at?: string | null
          dependencies?: string[] | null
          description?: string | null
          id?: string
          impact?: number | null
          launch_id: string
          likelihood?: number | null
          mitigation_plan?: string | null
          owner_id?: string | null
          review_date?: string | null
          risk_score?: never
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          contingency_plan?: string | null
          created_at?: string | null
          dependencies?: string[] | null
          description?: string | null
          id?: string
          impact?: number | null
          launch_id?: string
          likelihood?: number | null
          mitigation_plan?: string | null
          owner_id?: string | null
          review_date?: string | null
          risk_score?: never
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "launch_risks_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_stages: {
        Row: {
          created_at: string
          id: string
          launch_id: string
          name: string
          sort_order: number | null
          stage_key: string
          stage_owner_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          launch_id: string
          name: string
          sort_order?: number | null
          stage_key: string
          stage_owner_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          launch_id?: string
          name?: string
          sort_order?: number | null
          stage_key?: string
          stage_owner_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_stages_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_tactics: {
        Row: {
          budget_planned_gbp: number | null
          budget_spent_gbp: number | null
          channel_id: string | null
          created_at: string
          flight_end: string | null
          flight_start: string | null
          id: string
          kpis_json: Json | null
          launch_id: string
          mql_target: number | null
          objective: string | null
          pipeline_target_gbp: number | null
          platform_ref_json: Json | null
          progress_pct: number | null
          sql_target: number | null
          status: string | null
          tactic_type: string
          unified_campaign_spec: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget_planned_gbp?: number | null
          budget_spent_gbp?: number | null
          channel_id?: string | null
          created_at?: string
          flight_end?: string | null
          flight_start?: string | null
          id?: string
          kpis_json?: Json | null
          launch_id: string
          mql_target?: number | null
          objective?: string | null
          pipeline_target_gbp?: number | null
          platform_ref_json?: Json | null
          progress_pct?: number | null
          sql_target?: number | null
          status?: string | null
          tactic_type: string
          unified_campaign_spec?: Json | null
          updated_at?: string
        }
        Update: {
          budget_planned_gbp?: number | null
          budget_spent_gbp?: number | null
          channel_id?: string | null
          created_at?: string
          flight_end?: string | null
          flight_start?: string | null
          id?: string
          kpis_json?: Json | null
          launch_id?: string
          mql_target?: number | null
          objective?: string | null
          pipeline_target_gbp?: number | null
          platform_ref_json?: Json | null
          progress_pct?: number | null
          sql_target?: number | null
          status?: string | null
          tactic_type?: string
          unified_campaign_spec?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_tactics_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "launch_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_tasks: {
        Row: {
          ai_suggested: boolean | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          launch_id: string
          notify: boolean | null
          notify_channel_id: string | null
          owner_id: string | null
          sort_order: number | null
          stage: string
          status: string
          sub_stage: string | null
          task_owner_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_suggested?: boolean | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          launch_id: string
          notify?: boolean | null
          notify_channel_id?: string | null
          owner_id?: string | null
          sort_order?: number | null
          stage: string
          status?: string
          sub_stage?: string | null
          task_owner_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          ai_suggested?: boolean | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          launch_id?: string
          notify?: boolean | null
          notify_channel_id?: string | null
          owner_id?: string | null
          sort_order?: number | null
          stage?: string
          status?: string
          sub_stage?: string | null
          task_owner_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_tasks_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_template_stages: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          sort_order: number
          stage_key: string
          template_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          sort_order?: number
          stage_key: string
          template_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          sort_order?: number
          stage_key?: string
          template_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_template_stages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "launch_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_template_tasks: {
        Row: {
          ai_suggested: boolean | null
          created_at: string
          description: string | null
          due_offset_days: number
          estimated_hours: number | null
          id: string
          is_required: boolean | null
          owner_role: string | null
          sort_order: number
          sub_stage: string | null
          template_stage_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_suggested?: boolean | null
          created_at?: string
          description?: string | null
          due_offset_days?: number
          estimated_hours?: number | null
          id?: string
          is_required?: boolean | null
          owner_role?: string | null
          sort_order?: number
          sub_stage?: string | null
          template_stage_id: string
          title: string
          updated_at?: string
        }
        Update: {
          ai_suggested?: boolean | null
          created_at?: string
          description?: string | null
          due_offset_days?: number
          estimated_hours?: number | null
          id?: string
          is_required?: boolean | null
          owner_role?: string | null
          sort_order?: number
          sub_stage?: string | null
          template_stage_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_template_tasks_template_stage_id_fkey"
            columns: ["template_stage_id"]
            isOneToOne: false
            referencedRelation: "launch_template_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          industry_tags: string[] | null
          is_active: boolean
          launch_type: string
          launch_type_id: string | null
          market_tags: string[] | null
          name: string
          organization_id: string
          tasks_template: NonNullable<Json>
          template_data: NonNullable<Json>
          template_version: number | null
          timeline_weeks: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry_tags?: string[] | null
          is_active?: boolean
          launch_type: string
          launch_type_id?: string | null
          market_tags?: string[] | null
          name: string
          organization_id: string
          tasks_template?: NonNullable<Json>
          template_data?: NonNullable<Json>
          template_version?: number | null
          timeline_weeks?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry_tags?: string[] | null
          is_active?: boolean
          launch_type?: string
          launch_type_id?: string | null
          market_tags?: string[] | null
          name?: string
          organization_id?: string
          tasks_template?: NonNullable<Json>
          template_data?: NonNullable<Json>
          template_version?: number | null
          timeline_weeks?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_templates_launch_type_id_fkey"
            columns: ["launch_type_id"]
            isOneToOne: false
            referencedRelation: "launch_types"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_types: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      launches: {
        Row: {
          created_at: string
          description: string | null
          id: string
          launch_date: string | null
          launch_owner_id: string | null
          metadata: Json | null
          name: string
          product_id: string
          source_id: string | null
          source_system: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          launch_date?: string | null
          launch_owner_id?: string | null
          metadata?: Json | null
          name: string
          product_id: string
          source_id?: string | null
          source_system?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          launch_date?: string | null
          launch_owner_id?: string | null
          metadata?: Json | null
          name?: string
          product_id?: string
          source_id?: string | null
          source_system?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_launches_product_id"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_accounts: {
        Row: {
          ai_summary: string | null
          arr: number | null
          contact_lightfield_ids: string[] | null
          created_at: string
          domain: string | null
          employees: number | null
          external_id: string | null
          external_url: string | null
          health: string | null
          id: string
          industry: string | null
          integration_id: string
          lifecycle_stage: string | null
          lightfield_id: string
          meeting_lightfield_ids: string[] | null
          name: string | null
          opportunity_lightfield_ids: string[] | null
          owner_email: string | null
          owner_member_id: string | null
          owner_name: string | null
          properties: Json | null
          raw: Json | null
          risk_score: number | null
          tags: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          arr?: number | null
          contact_lightfield_ids?: string[] | null
          created_at?: string
          domain?: string | null
          employees?: number | null
          external_id?: string | null
          external_url?: string | null
          health?: string | null
          id?: string
          industry?: string | null
          integration_id: string
          lifecycle_stage?: string | null
          lightfield_id: string
          meeting_lightfield_ids?: string[] | null
          name?: string | null
          opportunity_lightfield_ids?: string[] | null
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          properties?: Json | null
          raw?: Json | null
          risk_score?: number | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          ai_summary?: string | null
          arr?: number | null
          contact_lightfield_ids?: string[] | null
          created_at?: string
          domain?: string | null
          employees?: number | null
          external_id?: string | null
          external_url?: string | null
          health?: string | null
          id?: string
          industry?: string | null
          integration_id?: string
          lifecycle_stage?: string | null
          lightfield_id?: string
          meeting_lightfield_ids?: string[] | null
          name?: string | null
          opportunity_lightfield_ids?: string[] | null
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          properties?: Json | null
          raw?: Json | null
          risk_score?: number | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_accounts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_contacts: {
        Row: {
          account_lightfield_id: string | null
          buying_committee_role: string | null
          created_at: string
          email: string | null
          engagement_score: number | null
          external_id: string | null
          external_url: string | null
          first_name: string | null
          id: string
          integration_id: string
          last_meeting_at: string | null
          last_name: string | null
          last_transcript_mention_at: string | null
          lightfield_id: string
          linkedin_url: string | null
          meeting_lightfield_ids: string[] | null
          opportunity_lightfield_ids: string[] | null
          persona_classification: string | null
          phone: string | null
          properties: Json | null
          raw: Json | null
          role: string | null
          seniority: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_lightfield_id?: string | null
          buying_committee_role?: string | null
          created_at?: string
          email?: string | null
          engagement_score?: number | null
          external_id?: string | null
          external_url?: string | null
          first_name?: string | null
          id?: string
          integration_id: string
          last_meeting_at?: string | null
          last_name?: string | null
          last_transcript_mention_at?: string | null
          lightfield_id: string
          linkedin_url?: string | null
          meeting_lightfield_ids?: string[] | null
          opportunity_lightfield_ids?: string[] | null
          persona_classification?: string | null
          phone?: string | null
          properties?: Json | null
          raw?: Json | null
          role?: string | null
          seniority?: string | null
          updated_at?: string
        }
        Update: {
          account_lightfield_id?: string | null
          buying_committee_role?: string | null
          created_at?: string
          email?: string | null
          engagement_score?: number | null
          external_id?: string | null
          external_url?: string | null
          first_name?: string | null
          id?: string
          integration_id?: string
          last_meeting_at?: string | null
          last_name?: string | null
          last_transcript_mention_at?: string | null
          lightfield_id?: string
          linkedin_url?: string | null
          meeting_lightfield_ids?: string[] | null
          opportunity_lightfield_ids?: string[] | null
          persona_classification?: string | null
          phone?: string | null
          properties?: Json | null
          raw?: Json | null
          role?: string | null
          seniority?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_contacts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_field_definitions: {
        Row: {
          created_at: string
          field_key: string
          field_label: string | null
          field_type: string | null
          id: string
          integration_id: string
          is_custom: boolean | null
          object_type: string
          raw: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_key: string
          field_label?: string | null
          field_type?: string | null
          id?: string
          integration_id: string
          is_custom?: boolean | null
          object_type: string
          raw?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_key?: string
          field_label?: string | null
          field_type?: string | null
          id?: string
          integration_id?: string
          is_custom?: boolean | null
          object_type?: string
          raw?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_field_definitions_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_meetings: {
        Row: {
          account_lightfield_id: string | null
          created_at: string
          end_time: string | null
          external_id: string | null
          external_url: string | null
          id: string
          integration_id: string
          lightfield_id: string
          opportunity_lightfield_id: string | null
          owner_member_id: string | null
          participants: Json | null
          raw: Json | null
          recording_url: string | null
          sentiment_score: number | null
          start_time: string | null
          summary: string | null
          title: string | null
          topics: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_lightfield_id?: string | null
          created_at?: string
          end_time?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id: string
          lightfield_id: string
          opportunity_lightfield_id?: string | null
          owner_member_id?: string | null
          participants?: Json | null
          raw?: Json | null
          recording_url?: string | null
          sentiment_score?: number | null
          start_time?: string | null
          summary?: string | null
          title?: string | null
          topics?: string[] | null
          updated_at?: string
        }
        Update: {
          account_lightfield_id?: string | null
          created_at?: string
          end_time?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id?: string
          lightfield_id?: string
          opportunity_lightfield_id?: string | null
          owner_member_id?: string | null
          participants?: Json | null
          raw?: Json | null
          recording_url?: string | null
          sentiment_score?: number | null
          start_time?: string | null
          summary?: string | null
          title?: string | null
          topics?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_meetings_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_notes: {
        Row: {
          author_email: string | null
          author_member_id: string | null
          author_name: string | null
          body: string | null
          created_at: string
          external_id: string | null
          external_url: string | null
          id: string
          integration_id: string
          lightfield_id: string
          note_type: string | null
          raw: Json | null
          record_lightfield_id: string | null
          record_type: string | null
          timestamp: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_email?: string | null
          author_member_id?: string | null
          author_name?: string | null
          body?: string | null
          created_at?: string
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id: string
          lightfield_id: string
          note_type?: string | null
          raw?: Json | null
          record_lightfield_id?: string | null
          record_type?: string | null
          timestamp?: string | null
          updated_at?: string
        }
        Update: {
          author_email?: string | null
          author_member_id?: string | null
          author_name?: string | null
          body?: string | null
          created_at?: string
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id?: string
          lightfield_id?: string
          note_type?: string | null
          raw?: Json | null
          record_lightfield_id?: string | null
          record_type?: string | null
          timestamp?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_notes_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_opportunities: {
        Row: {
          account_lightfield_id: string | null
          ai_summary: string | null
          buying_committee: Json | null
          close_date: string | null
          close_reason: string | null
          competitors_mentioned: string[] | null
          contact_lightfield_ids: string[] | null
          created_at: string
          created_by_member_id: string | null
          days_in_stage: number | null
          external_id: string | null
          external_url: string | null
          forecast_category: string | null
          id: string
          integration_id: string
          last_meeting_at: string | null
          lightfield_id: string
          meeting_lightfield_ids: string[] | null
          name: string | null
          next_step: string | null
          note_lightfield_ids: string[] | null
          owner_email: string | null
          owner_member_id: string | null
          owner_name: string | null
          properties: Json | null
          raw: Json | null
          risk_flags: string[] | null
          sentiment_trajectory: number | null
          stage: string | null
          task_lightfield_ids: string[] | null
          updated_at: string
          value: number | null
          win_probability: number | null
        }
        ComputedFields: never
        Insert: {
          account_lightfield_id?: string | null
          ai_summary?: string | null
          buying_committee?: Json | null
          close_date?: string | null
          close_reason?: string | null
          competitors_mentioned?: string[] | null
          contact_lightfield_ids?: string[] | null
          created_at?: string
          created_by_member_id?: string | null
          days_in_stage?: number | null
          external_id?: string | null
          external_url?: string | null
          forecast_category?: string | null
          id?: string
          integration_id: string
          last_meeting_at?: string | null
          lightfield_id: string
          meeting_lightfield_ids?: string[] | null
          name?: string | null
          next_step?: string | null
          note_lightfield_ids?: string[] | null
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          properties?: Json | null
          raw?: Json | null
          risk_flags?: string[] | null
          sentiment_trajectory?: number | null
          stage?: string | null
          task_lightfield_ids?: string[] | null
          updated_at?: string
          value?: number | null
          win_probability?: number | null
        }
        Update: {
          account_lightfield_id?: string | null
          ai_summary?: string | null
          buying_committee?: Json | null
          close_date?: string | null
          close_reason?: string | null
          competitors_mentioned?: string[] | null
          contact_lightfield_ids?: string[] | null
          created_at?: string
          created_by_member_id?: string | null
          days_in_stage?: number | null
          external_id?: string | null
          external_url?: string | null
          forecast_category?: string | null
          id?: string
          integration_id?: string
          last_meeting_at?: string | null
          lightfield_id?: string
          meeting_lightfield_ids?: string[] | null
          name?: string | null
          next_step?: string | null
          note_lightfield_ids?: string[] | null
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          properties?: Json | null
          raw?: Json | null
          risk_flags?: string[] | null
          sentiment_trajectory?: number | null
          stage?: string | null
          task_lightfield_ids?: string[] | null
          updated_at?: string
          value?: number | null
          win_probability?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_opportunities_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_run_id: string | null
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_run_id?: string | null
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_run_id?: string | null
          sync_source?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_tasks: {
        Row: {
          created_at: string
          description: string | null
          due_date: string | null
          external_id: string | null
          external_url: string | null
          id: string
          integration_id: string
          lightfield_id: string
          owner_email: string | null
          owner_member_id: string | null
          owner_name: string | null
          raw: Json | null
          record_lightfield_id: string | null
          record_type: string | null
          status: string | null
          task_type: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id: string
          lightfield_id: string
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          raw?: Json | null
          record_lightfield_id?: string | null
          record_type?: string | null
          status?: string | null
          task_type?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          external_id?: string | null
          external_url?: string | null
          id?: string
          integration_id?: string
          lightfield_id?: string
          owner_email?: string | null
          owner_member_id?: string | null
          owner_name?: string | null
          raw?: Json | null
          record_lightfield_id?: string | null
          record_type?: string | null
          status?: string | null
          task_type?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_tasks_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      lightfield_transcripts: {
        Row: {
          churn_signals: string[] | null
          competitors_mentioned: string[] | null
          created_at: string
          expansion_signals: string[] | null
          feature_requests: string[] | null
          id: string
          integration_id: string
          lightfield_id: string
          meeting_lightfield_id: string | null
          next_actions: string[] | null
          objections: string[] | null
          raw: Json | null
          sentiment_score: number | null
          sentiment_trajectory: Json | null
          summary: string | null
          topics: string[] | null
          transcript: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          churn_signals?: string[] | null
          competitors_mentioned?: string[] | null
          created_at?: string
          expansion_signals?: string[] | null
          feature_requests?: string[] | null
          id?: string
          integration_id: string
          lightfield_id: string
          meeting_lightfield_id?: string | null
          next_actions?: string[] | null
          objections?: string[] | null
          raw?: Json | null
          sentiment_score?: number | null
          sentiment_trajectory?: Json | null
          summary?: string | null
          topics?: string[] | null
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          churn_signals?: string[] | null
          competitors_mentioned?: string[] | null
          created_at?: string
          expansion_signals?: string[] | null
          feature_requests?: string[] | null
          id?: string
          integration_id?: string
          lightfield_id?: string
          meeting_lightfield_id?: string | null
          next_actions?: string[] | null
          objections?: string[] | null
          raw?: Json | null
          sentiment_score?: number | null
          sentiment_trajectory?: Json | null
          summary?: string | null
          topics?: string[] | null
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lightfield_transcripts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      linear_initiatives: {
        Row: {
          completed_at: string | null
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          linear_id: string
          name: string
          owner_name: string | null
          progress: number | null
          status: string | null
          target_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          linear_id: string
          name: string
          owner_name?: string | null
          progress?: number | null
          status?: string | null
          target_date?: string | null
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          linear_id?: string
          name?: string
          owner_name?: string | null
          progress?: number | null
          status?: string | null
          target_date?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      linear_issues: {
        Row: {
          assignee_email: string | null
          assignee_name: string | null
          created_at: string | null
          creator_name: string | null
          cycle_id: string | null
          description: string | null
          due_date: string | null
          estimate: number | null
          id: string
          integration_id: string
          labels: string[] | null
          linear_created_at: string | null
          linear_id: string
          linear_updated_at: string | null
          number: number
          priority: number | null
          project_id: string | null
          release_id: string | null
          state_type: string | null
          status: string | null
          team_id: string | null
          title: string
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_email?: string | null
          assignee_name?: string | null
          created_at?: string | null
          creator_name?: string | null
          cycle_id?: string | null
          description?: string | null
          due_date?: string | null
          estimate?: number | null
          id?: string
          integration_id: string
          labels?: string[] | null
          linear_created_at?: string | null
          linear_id: string
          linear_updated_at?: string | null
          number: number
          priority?: number | null
          project_id?: string | null
          release_id?: string | null
          state_type?: string | null
          status?: string | null
          team_id?: string | null
          title: string
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          assignee_email?: string | null
          assignee_name?: string | null
          created_at?: string | null
          creator_name?: string | null
          cycle_id?: string | null
          description?: string | null
          due_date?: string | null
          estimate?: number | null
          id?: string
          integration_id?: string
          labels?: string[] | null
          linear_created_at?: string | null
          linear_id?: string
          linear_updated_at?: string | null
          number?: number
          priority?: number | null
          project_id?: string | null
          release_id?: string | null
          state_type?: string | null
          status?: string | null
          team_id?: string | null
          title?: string
          updated_at?: string | null
          url?: string | null
        }
        Relationships: []
      }
      linear_projects: {
        Row: {
          completed_at: string | null
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          linear_id: string
          name: string
          start_date: string | null
          status: string | null
          target_date: string | null
          team_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          linear_id: string
          name: string
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          linear_id?: string
          name?: string
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      linear_releases: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          linear_id: string
          name: string
          number: number | null
          progress: number | null
          project_id: string | null
          released_at: string | null
          start_date: string | null
          status: string | null
          target_date: string | null
          team_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          linear_id: string
          name: string
          number?: number | null
          progress?: number | null
          project_id?: string | null
          released_at?: string | null
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          linear_id?: string
          name?: string
          number?: number | null
          progress?: number | null
          project_id?: string | null
          released_at?: string | null
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          team_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      linear_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: []
      }
      linear_teams: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          key: string
          linear_id: string
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          key: string
          linear_id: string
          name: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          key?: string
          linear_id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      map_items: {
        Row: {
          buyer_room_id: string
          completed: boolean | null
          completed_at: string | null
          completed_by: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          metadata: Json | null
          order_index: number | null
          owner_name: string | null
          owner_type: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_room_id: string
          completed?: boolean | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          metadata?: Json | null
          order_index?: number | null
          owner_name?: string | null
          owner_type: string
          title: string
          updated_at?: string | null
        }
        Update: {
          buyer_room_id?: string
          completed?: boolean | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          metadata?: Json | null
          order_index?: number | null
          owner_name?: string | null
          owner_type?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "map_items_buyer_room_id_fkey"
            columns: ["buyer_room_id"]
            isOneToOne: false
            referencedRelation: "buyer_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      messaging_frameworks: {
        Row: {
          competitive_advantage: string[] | null
          created_at: string
          id: string
          long_proposition: string | null
          name: string
          nexus_statement: string | null
          positioning_statement: string | null
          product_id: string
          proposition_name: string | null
          short_proposition: string | null
          strapline: string | null
          target_personas: string[] | null
          updated_at: string
          use_cases: string[] | null
          value_pillars: Json | null
        }
        ComputedFields: never
        Insert: {
          competitive_advantage?: string[] | null
          created_at?: string
          id?: string
          long_proposition?: string | null
          name?: string
          nexus_statement?: string | null
          positioning_statement?: string | null
          product_id: string
          proposition_name?: string | null
          short_proposition?: string | null
          strapline?: string | null
          target_personas?: string[] | null
          updated_at?: string
          use_cases?: string[] | null
          value_pillars?: Json | null
        }
        Update: {
          competitive_advantage?: string[] | null
          created_at?: string
          id?: string
          long_proposition?: string | null
          name?: string
          nexus_statement?: string | null
          positioning_statement?: string | null
          product_id?: string
          proposition_name?: string | null
          short_proposition?: string | null
          strapline?: string | null
          target_personas?: string[] | null
          updated_at?: string
          use_cases?: string[] | null
          value_pillars?: Json | null
        }
        Relationships: []
      }
      mission_elements: {
        Row: {
          activity_type: string | null
          blockers: string[] | null
          cost: number | null
          created_at: string
          current_value: number | null
          date_established: string | null
          dependencies: string[] | null
          description: string | null
          due_date: string | null
          element_type: string
          event_date: string | null
          event_type: string | null
          id: string
          linear_project_id: string | null
          linear_synced_at: string | null
          metadata: Json | null
          owner_id: string | null
          prep_sessions: Json | null
          product_id: string
          progress_percentage: number | null
          status: string | null
          target_audience: string | null
          target_metric: string | null
          target_value: number | null
          team_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string | null
          blockers?: string[] | null
          cost?: number | null
          created_at?: string
          current_value?: number | null
          date_established?: string | null
          dependencies?: string[] | null
          description?: string | null
          due_date?: string | null
          element_type: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          linear_project_id?: string | null
          linear_synced_at?: string | null
          metadata?: Json | null
          owner_id?: string | null
          prep_sessions?: Json | null
          product_id: string
          progress_percentage?: number | null
          status?: string | null
          target_audience?: string | null
          target_metric?: string | null
          target_value?: number | null
          team_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          activity_type?: string | null
          blockers?: string[] | null
          cost?: number | null
          created_at?: string
          current_value?: number | null
          date_established?: string | null
          dependencies?: string[] | null
          description?: string | null
          due_date?: string | null
          element_type?: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          linear_project_id?: string | null
          linear_synced_at?: string | null
          metadata?: Json | null
          owner_id?: string | null
          prep_sessions?: Json | null
          product_id?: string
          progress_percentage?: number | null
          status?: string | null
          target_audience?: string | null
          target_metric?: string | null
          target_value?: number | null
          team_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      narrative_updates: {
        Row: {
          author_id: string
          content: string
          created_at: string
          element_id: string
          id: string
          metadata: Json | null
          update_type: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          element_id: string
          id?: string
          metadata?: Json | null
          update_type?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          element_id?: string
          id?: string
          metadata?: Json | null
          update_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "narrative_updates_element_id_fkey"
            columns: ["element_id"]
            isOneToOne: false
            referencedRelation: "mission_elements"
            referencedColumns: ["id"]
          },
        ]
      }
      node_catalogue: {
        Row: {
          category: string | null
          label: string | null
          node_key: string
          tier: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          label?: string | null
          node_key: string
          tier: string
        }
        Update: {
          category?: string | null
          label?: string | null
          node_key?: string
          tier?: string
        }
        Relationships: []
      }
      node_executions: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          execution_id: string | null
          id: string
          input_snapshot: Json | null
          node_id: string
          node_type: string
          output_snapshot: Json | null
          parent_node_id: string | null
          retry_count: number | null
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          execution_id?: string | null
          id?: string
          input_snapshot?: Json | null
          node_id: string
          node_type: string
          output_snapshot?: Json | null
          parent_node_id?: string | null
          retry_count?: number | null
          started_at?: string | null
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          execution_id?: string | null
          id?: string
          input_snapshot?: Json | null
          node_id?: string
          node_type?: string
          output_snapshot?: Json | null
          parent_node_id?: string | null
          retry_count?: number | null
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "node_executions_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_states: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          product_id: string | null
          provider: string
          redirect_to: string | null
          state: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          product_id?: string | null
          provider: string
          redirect_to?: string | null
          state: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          product_id?: string | null
          provider?: string
          redirect_to?: string | null
          state?: string
          user_id?: string | null
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          completed: boolean | null
          created_at: string
          document_upload: boolean | null
          id: string
          integration_setup: boolean | null
          organization_setup: boolean | null
          prompt_execution: boolean | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          created_at?: string
          document_upload?: boolean | null
          id?: string
          integration_setup?: boolean | null
          organization_setup?: boolean | null
          prompt_execution?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean | null
          created_at?: string
          document_upload?: boolean | null
          id?: string
          integration_setup?: boolean | null
          organization_setup?: boolean | null
          prompt_execution?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          billing_cadence: string | null
          billing_period_end: string | null
          billing_period_start: string | null
          cancel_at_period_end: boolean
          created_at: string
          feature_flags: NonNullable<Json>
          id: string
          name: string
          payment_method_brand: string | null
          payment_method_exp_month: number | null
          payment_method_exp_year: number | null
          payment_method_last4: string | null
          plan_key: string | null
          preferences: NonNullable<Json>
          primary_owner_id: string | null
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          trial_end: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cadence?: string | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          feature_flags?: NonNullable<Json>
          id?: string
          name: string
          payment_method_brand?: string | null
          payment_method_exp_month?: number | null
          payment_method_exp_year?: number | null
          payment_method_last4?: string | null
          plan_key?: string | null
          preferences?: NonNullable<Json>
          primary_owner_id?: string | null
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Update: {
          billing_cadence?: string | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          feature_flags?: NonNullable<Json>
          id?: string
          name?: string
          payment_method_brand?: string | null
          payment_method_exp_month?: number | null
          payment_method_exp_year?: number | null
          payment_method_last4?: string | null
          plan_key?: string | null
          preferences?: NonNullable<Json>
          primary_owner_id?: string | null
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      permissions: {
        Row: {
          category: string | null
          description: string | null
          key: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          description?: string | null
          key: string
          scope: string
        }
        Update: {
          category?: string | null
          description?: string | null
          key?: string
          scope?: string
        }
        Relationships: []
      }
      personas: {
        Row: {
          buyer_type: string | null
          company_size: string | null
          created_at: string
          description: string | null
          experience_years: number | null
          goals: string[] | null
          id: string
          image_url: string | null
          industry: string | null
          name: string
          pain_points: string[] | null
          preferred_channels: string[] | null
          product_id: string
          responsibilities: string[] | null
          role_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_type?: string | null
          company_size?: string | null
          created_at?: string
          description?: string | null
          experience_years?: number | null
          goals?: string[] | null
          id?: string
          image_url?: string | null
          industry?: string | null
          name: string
          pain_points?: string[] | null
          preferred_channels?: string[] | null
          product_id: string
          responsibilities?: string[] | null
          role_title: string
          updated_at?: string
        }
        Update: {
          buyer_type?: string | null
          company_size?: string | null
          created_at?: string
          description?: string | null
          experience_years?: number | null
          goals?: string[] | null
          id?: string
          image_url?: string | null
          industry?: string | null
          name?: string
          pain_points?: string[] | null
          preferred_channels?: string[] | null
          product_id?: string
          responsibilities?: string[] | null
          role_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      pipedrive_activities: {
        Row: {
          add_time: string | null
          created_at: string
          deal_id: string | null
          done: boolean | null
          due_date: string | null
          due_time: string | null
          id: string
          integration_id: string
          marked_as_done_time: string | null
          note: string | null
          org_id: string | null
          owner_id: string | null
          person_id: string | null
          pipedrive_activity_id: string
          raw: Json | null
          subject: string | null
          type: string | null
          update_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          created_at?: string
          deal_id?: string | null
          done?: boolean | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          integration_id: string
          marked_as_done_time?: string | null
          note?: string | null
          org_id?: string | null
          owner_id?: string | null
          person_id?: string | null
          pipedrive_activity_id: string
          raw?: Json | null
          subject?: string | null
          type?: string | null
          update_time?: string | null
          updated_at?: string
        }
        Update: {
          add_time?: string | null
          created_at?: string
          deal_id?: string | null
          done?: boolean | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          integration_id?: string
          marked_as_done_time?: string | null
          note?: string | null
          org_id?: string | null
          owner_id?: string | null
          person_id?: string | null
          pipedrive_activity_id?: string
          raw?: Json | null
          subject?: string | null
          type?: string | null
          update_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_activities_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_deal_attributions: {
        Row: {
          attribution_confidence: number | null
          attribution_reason: string | null
          created_at: string
          deal_id: string
          id: string
          tactic_id: string
          utm_match_data: Json | null
        }
        ComputedFields: never
        Insert: {
          attribution_confidence?: number | null
          attribution_reason?: string | null
          created_at?: string
          deal_id: string
          id?: string
          tactic_id: string
          utm_match_data?: Json | null
        }
        Update: {
          attribution_confidence?: number | null
          attribution_reason?: string | null
          created_at?: string
          deal_id?: string
          id?: string
          tactic_id?: string
          utm_match_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_deal_attributions_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "pipedrive_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_deals: {
        Row: {
          add_time: string | null
          close_time: string | null
          created_at: string
          currency: string | null
          custom_fields: Json | null
          expected_close_date: string | null
          id: string
          integration_id: string
          lost_reason: string | null
          lost_time: string | null
          org_id: string | null
          owner_id: string | null
          owner_name: string | null
          person_id: string | null
          pipedrive_deal_id: string
          pipeline_id: string | null
          pipeline_label: string | null
          raw: Json | null
          stage_id: string | null
          stage_label: string | null
          status: string | null
          title: string | null
          update_time: string | null
          updated_at: string
          value: number | null
          won_time: string | null
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          close_time?: string | null
          created_at?: string
          currency?: string | null
          custom_fields?: Json | null
          expected_close_date?: string | null
          id?: string
          integration_id: string
          lost_reason?: string | null
          lost_time?: string | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          person_id?: string | null
          pipedrive_deal_id: string
          pipeline_id?: string | null
          pipeline_label?: string | null
          raw?: Json | null
          stage_id?: string | null
          stage_label?: string | null
          status?: string | null
          title?: string | null
          update_time?: string | null
          updated_at?: string
          value?: number | null
          won_time?: string | null
        }
        Update: {
          add_time?: string | null
          close_time?: string | null
          created_at?: string
          currency?: string | null
          custom_fields?: Json | null
          expected_close_date?: string | null
          id?: string
          integration_id?: string
          lost_reason?: string | null
          lost_time?: string | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          person_id?: string | null
          pipedrive_deal_id?: string
          pipeline_id?: string | null
          pipeline_label?: string | null
          raw?: Json | null
          stage_id?: string | null
          stage_label?: string | null
          status?: string | null
          title?: string | null
          update_time?: string | null
          updated_at?: string
          value?: number | null
          won_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_deals_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_field_mappings: {
        Row: {
          field_key: string
          field_label: string | null
          field_type: string | null
          id: string
          integration_id: string
          last_refreshed_at: string
          object_type: string
          options: Json | null
        }
        ComputedFields: never
        Insert: {
          field_key: string
          field_label?: string | null
          field_type?: string | null
          id?: string
          integration_id: string
          last_refreshed_at?: string
          object_type: string
          options?: Json | null
        }
        Update: {
          field_key?: string
          field_label?: string | null
          field_type?: string | null
          id?: string
          integration_id?: string
          last_refreshed_at?: string
          object_type?: string
          options?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_field_mappings_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_files: {
        Row: {
          add_time: string | null
          created_at: string
          deal_id: string | null
          file_name: string | null
          file_size: number | null
          file_type: string | null
          id: string
          integration_id: string
          org_id: string | null
          person_id: string | null
          pipedrive_file_id: string
          raw: Json | null
          update_time: string | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          created_at?: string
          deal_id?: string | null
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          integration_id: string
          org_id?: string | null
          person_id?: string | null
          pipedrive_file_id: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          add_time?: string | null
          created_at?: string
          deal_id?: string | null
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          integration_id?: string
          org_id?: string | null
          person_id?: string | null
          pipedrive_file_id?: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_files_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_leads: {
        Row: {
          add_time: string | null
          created_at: string
          custom_fields: Json | null
          expected_close_date: string | null
          id: string
          integration_id: string
          label_ids: Json | null
          org_id: string | null
          owner_id: string | null
          owner_name: string | null
          person_id: string | null
          pipedrive_lead_id: string
          raw: Json | null
          source_name: string | null
          title: string | null
          update_time: string | null
          updated_at: string
          value_amount: number | null
          value_currency: string | null
          was_seen: boolean | null
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          created_at?: string
          custom_fields?: Json | null
          expected_close_date?: string | null
          id?: string
          integration_id: string
          label_ids?: Json | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          person_id?: string | null
          pipedrive_lead_id: string
          raw?: Json | null
          source_name?: string | null
          title?: string | null
          update_time?: string | null
          updated_at?: string
          value_amount?: number | null
          value_currency?: string | null
          was_seen?: boolean | null
        }
        Update: {
          add_time?: string | null
          created_at?: string
          custom_fields?: Json | null
          expected_close_date?: string | null
          id?: string
          integration_id?: string
          label_ids?: Json | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          person_id?: string | null
          pipedrive_lead_id?: string
          raw?: Json | null
          source_name?: string | null
          title?: string | null
          update_time?: string | null
          updated_at?: string
          value_amount?: number | null
          value_currency?: string | null
          was_seen?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_leads_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_notes: {
        Row: {
          add_time: string | null
          content: string | null
          created_at: string
          deal_id: string | null
          id: string
          integration_id: string
          org_id: string | null
          person_id: string | null
          pipedrive_note_id: string
          raw: Json | null
          update_time: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          content?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          integration_id: string
          org_id?: string | null
          person_id?: string | null
          pipedrive_note_id: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          add_time?: string | null
          content?: string | null
          created_at?: string
          deal_id?: string | null
          id?: string
          integration_id?: string
          org_id?: string | null
          person_id?: string | null
          pipedrive_note_id?: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_notes_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_organizations: {
        Row: {
          add_time: string | null
          address: string | null
          created_at: string
          custom_fields: Json | null
          id: string
          integration_id: string
          name: string | null
          owner_id: string | null
          owner_name: string | null
          pipedrive_org_id: string
          raw: Json | null
          update_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          address?: string | null
          created_at?: string
          custom_fields?: Json | null
          id?: string
          integration_id: string
          name?: string | null
          owner_id?: string | null
          owner_name?: string | null
          pipedrive_org_id: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
        }
        Update: {
          add_time?: string | null
          address?: string | null
          created_at?: string
          custom_fields?: Json | null
          id?: string
          integration_id?: string
          name?: string | null
          owner_id?: string | null
          owner_name?: string | null
          pipedrive_org_id?: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_organizations_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_persons: {
        Row: {
          add_time: string | null
          created_at: string
          custom_fields: Json | null
          email: Json | null
          id: string
          integration_id: string
          name: string | null
          org_id: string | null
          owner_id: string | null
          owner_name: string | null
          phone: Json | null
          pipedrive_person_id: string
          raw: Json | null
          update_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          add_time?: string | null
          created_at?: string
          custom_fields?: Json | null
          email?: Json | null
          id?: string
          integration_id: string
          name?: string | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          phone?: Json | null
          pipedrive_person_id: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
        }
        Update: {
          add_time?: string | null
          created_at?: string
          custom_fields?: Json | null
          email?: Json | null
          id?: string
          integration_id?: string
          name?: string | null
          org_id?: string | null
          owner_id?: string | null
          owner_name?: string | null
          phone?: Json | null
          pipedrive_person_id?: string
          raw?: Json | null
          update_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_persons_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_pipelines: {
        Row: {
          active: boolean | null
          created_at: string
          id: string
          integration_id: string
          name: string | null
          order_nr: number | null
          pipedrive_pipeline_id: string
          raw: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string
          id?: string
          integration_id: string
          name?: string | null
          order_nr?: number | null
          pipedrive_pipeline_id: string
          raw?: Json | null
          updated_at?: string
        }
        Update: {
          active?: boolean | null
          created_at?: string
          id?: string
          integration_id?: string
          name?: string | null
          order_nr?: number | null
          pipedrive_pipeline_id?: string
          raw?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_pipelines_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_products: {
        Row: {
          active_flag: boolean | null
          add_time: string | null
          code: string | null
          created_at: string
          custom_fields: Json | null
          description: string | null
          id: string
          integration_id: string
          name: string | null
          owner_id: string | null
          pipedrive_product_id: string
          prices: Json | null
          raw: Json | null
          selectable: boolean | null
          tax: number | null
          unit: string | null
          update_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_flag?: boolean | null
          add_time?: string | null
          code?: string | null
          created_at?: string
          custom_fields?: Json | null
          description?: string | null
          id?: string
          integration_id: string
          name?: string | null
          owner_id?: string | null
          pipedrive_product_id: string
          prices?: Json | null
          raw?: Json | null
          selectable?: boolean | null
          tax?: number | null
          unit?: string | null
          update_time?: string | null
          updated_at?: string
        }
        Update: {
          active_flag?: boolean | null
          add_time?: string | null
          code?: string | null
          created_at?: string
          custom_fields?: Json | null
          description?: string | null
          id?: string
          integration_id?: string
          name?: string | null
          owner_id?: string | null
          pipedrive_product_id?: string
          prices?: Json | null
          raw?: Json | null
          selectable?: boolean | null
          tax?: number | null
          unit?: string | null
          update_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_products_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_stages: {
        Row: {
          created_at: string
          deal_probability: number | null
          id: string
          integration_id: string
          name: string | null
          order_nr: number | null
          pipedrive_pipeline_id: string | null
          pipedrive_stage_id: string
          raw: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_probability?: number | null
          id?: string
          integration_id: string
          name?: string | null
          order_nr?: number | null
          pipedrive_pipeline_id?: string | null
          pipedrive_stage_id: string
          raw?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deal_probability?: number | null
          id?: string
          integration_id?: string
          name?: string | null
          order_nr?: number | null
          pipedrive_pipeline_id?: string | null
          pipedrive_stage_id?: string
          raw?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_stages_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          integration_id: string
          pipeline_snapshot: Json | null
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id: string
          pipeline_snapshot?: Json | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id?: string
          pipeline_snapshot?: Json | null
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_webhook_events: {
        Row: {
          event_action: string | null
          event_object: string | null
          event_payload: Json | null
          id: string
          integration_id: string
          object_id: string | null
          pipedrive_webhook_id: string | null
          processed: boolean
          processing_error: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_action?: string | null
          event_object?: string | null
          event_payload?: Json | null
          id?: string
          integration_id: string
          object_id?: string | null
          pipedrive_webhook_id?: string | null
          processed?: boolean
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          event_action?: string | null
          event_object?: string | null
          event_payload?: Json | null
          id?: string
          integration_id?: string
          object_id?: string | null
          pipedrive_webhook_id?: string | null
          processed?: boolean
          processing_error?: string | null
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_webhook_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      pipedrive_webhooks: {
        Row: {
          created_at: string
          event_action: string
          event_object: string
          http_auth_user: string | null
          id: string
          integration_id: string
          is_active: boolean
          last_delivery_at: string | null
          last_delivery_status: string | null
          last_error_message: string | null
          pipedrive_webhook_id: string
          raw: Json | null
          subscription_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_action: string
          event_object: string
          http_auth_user?: string | null
          id?: string
          integration_id: string
          is_active?: boolean
          last_delivery_at?: string | null
          last_delivery_status?: string | null
          last_error_message?: string | null
          pipedrive_webhook_id: string
          raw?: Json | null
          subscription_url: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_action?: string
          event_object?: string
          http_auth_user?: string | null
          id?: string
          integration_id?: string
          is_active?: boolean
          last_delivery_at?: string | null
          last_delivery_status?: string | null
          last_error_message?: string | null
          pipedrive_webhook_id?: string
          raw?: Json | null
          subscription_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipedrive_webhooks_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_entitlements: {
        Row: {
          agent_interaction_concurrency_limit: number | null
          audit_log_retention_days: number | null
          created_at: string
          enablement_hub_limit: number | null
          monthly_credits: number
          overage_rate_per_1000_cents: number
          plan_key: string
          queue_priority: string
          rbac_level: string
          scim_enabled: boolean
          sso_enabled: boolean
          support_level: string
          trial_credits: number
          updated_at: string
          workflow_concurrency_limit: number | null
          workspace_limit: number | null
        }
        ComputedFields: never
        Insert: {
          agent_interaction_concurrency_limit?: number | null
          audit_log_retention_days?: number | null
          created_at?: string
          enablement_hub_limit?: number | null
          monthly_credits: number
          overage_rate_per_1000_cents: number
          plan_key: string
          queue_priority: string
          rbac_level: string
          scim_enabled?: boolean
          sso_enabled?: boolean
          support_level: string
          trial_credits?: number
          updated_at?: string
          workflow_concurrency_limit?: number | null
          workspace_limit?: number | null
        }
        Update: {
          agent_interaction_concurrency_limit?: number | null
          audit_log_retention_days?: number | null
          created_at?: string
          enablement_hub_limit?: number | null
          monthly_credits?: number
          overage_rate_per_1000_cents?: number
          plan_key?: string
          queue_priority?: string
          rbac_level?: string
          scim_enabled?: boolean
          sso_enabled?: boolean
          support_level?: string
          trial_credits?: number
          updated_at?: string
          workflow_concurrency_limit?: number | null
          workspace_limit?: number | null
        }
        Relationships: []
      }
      pods: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      policy_control_proposals: {
        Row: {
          accepted_control_id: string | null
          analysis_run_id: string
          conditions: NonNullable<Json>
          confidence: number
          confidence_rationale: string | null
          conflicts: NonNullable<Json>
          created_at: string
          duplicate_of_proposal_id: string | null
          id: string
          on_violation: string
          policy_pack_id: string
          proposal_key: string
          rationale: string | null
          rejection_reason: string | null
          required_facts: string[]
          result: NonNullable<Json>
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          severity: string
          source_refs: NonNullable<Json>
          statement: string
          statement_type: string
          suggested_owner_role: string | null
          target_decisions: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_control_id?: string | null
          analysis_run_id: string
          conditions?: NonNullable<Json>
          confidence?: number
          confidence_rationale?: string | null
          conflicts?: NonNullable<Json>
          created_at?: string
          duplicate_of_proposal_id?: string | null
          id?: string
          on_violation?: string
          policy_pack_id: string
          proposal_key: string
          rationale?: string | null
          rejection_reason?: string | null
          required_facts?: string[]
          result?: NonNullable<Json>
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          source_refs?: NonNullable<Json>
          statement: string
          statement_type: string
          suggested_owner_role?: string | null
          target_decisions?: string[]
          updated_at?: string
        }
        Update: {
          accepted_control_id?: string | null
          analysis_run_id?: string
          conditions?: NonNullable<Json>
          confidence?: number
          confidence_rationale?: string | null
          conflicts?: NonNullable<Json>
          created_at?: string
          duplicate_of_proposal_id?: string | null
          id?: string
          on_violation?: string
          policy_pack_id?: string
          proposal_key?: string
          rationale?: string | null
          rejection_reason?: string | null
          required_facts?: string[]
          result?: NonNullable<Json>
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          source_refs?: NonNullable<Json>
          statement?: string
          statement_type?: string
          suggested_owner_role?: string | null
          target_decisions?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_control_proposals_accepted_control_id_fkey"
            columns: ["accepted_control_id"]
            isOneToOne: false
            referencedRelation: "policy_pack_controls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_control_proposals_analysis_run_id_fkey"
            columns: ["analysis_run_id"]
            isOneToOne: false
            referencedRelation: "policy_pack_analysis_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_control_proposals_duplicate_of_proposal_id_fkey"
            columns: ["duplicate_of_proposal_id"]
            isOneToOne: false
            referencedRelation: "policy_control_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_control_proposals_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_pack_analysis_runs: {
        Row: {
          blueprint: NonNullable<Json>
          completed_at: string | null
          conflict_count: number
          created_at: string
          created_by: string | null
          error_message: string | null
          id: string
          model: string | null
          organization_id: string
          policy_pack_id: string
          progress: NonNullable<Json>
          prompt_version: string
          proposal_count: number
          service_area_id: string
          source_count: number
          source_manifest_hash: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blueprint?: NonNullable<Json>
          completed_at?: string | null
          conflict_count?: number
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          model?: string | null
          organization_id: string
          policy_pack_id: string
          progress?: NonNullable<Json>
          prompt_version?: string
          proposal_count?: number
          service_area_id: string
          source_count?: number
          source_manifest_hash: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          blueprint?: NonNullable<Json>
          completed_at?: string | null
          conflict_count?: number
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          model?: string | null
          organization_id?: string
          policy_pack_id?: string
          progress?: NonNullable<Json>
          prompt_version?: string
          proposal_count?: number
          service_area_id?: string
          source_count?: number
          source_manifest_hash?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_pack_analysis_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_pack_analysis_runs_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_pack_analysis_runs_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_pack_controls: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          conditions: NonNullable<Json>
          control_key: string
          created_at: string
          created_by: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          on_violation: string
          origin: string
          owner_role: string | null
          policy_pack_id: string
          rationale: string | null
          required_facts: string[]
          result: NonNullable<Json>
          severity: string
          source_refs: NonNullable<Json>
          statement: string
          statement_type: string
          status: string
          target_decisions: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          conditions?: NonNullable<Json>
          control_key: string
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          on_violation?: string
          origin?: string
          owner_role?: string | null
          policy_pack_id: string
          rationale?: string | null
          required_facts?: string[]
          result?: NonNullable<Json>
          severity?: string
          source_refs?: NonNullable<Json>
          statement: string
          statement_type: string
          status?: string
          target_decisions?: string[]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          conditions?: NonNullable<Json>
          control_key?: string
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          on_violation?: string
          origin?: string
          owner_role?: string | null
          policy_pack_id?: string
          rationale?: string | null
          required_facts?: string[]
          result?: NonNullable<Json>
          severity?: string
          source_refs?: NonNullable<Json>
          statement?: string
          statement_type?: string
          status?: string
          target_decisions?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_pack_controls_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_pack_documents: {
        Row: {
          created_at: string
          id: string
          knowledge_document_id: string
          policy_pack_id: string
          precedence: number
          purpose: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          knowledge_document_id: string
          policy_pack_id: string
          precedence?: number
          purpose?: string
        }
        Update: {
          created_at?: string
          id?: string
          knowledge_document_id?: string
          policy_pack_id?: string
          precedence?: number
          purpose?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_pack_documents_knowledge_document_id_fkey"
            columns: ["knowledge_document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_pack_documents_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_packs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          jurisdiction: string | null
          name: string
          organization_id: string
          owner_role: string | null
          pack_key: string
          service_area_id: string
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          jurisdiction?: string | null
          name: string
          organization_id: string
          owner_role?: string | null
          pack_key: string
          service_area_id: string
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          effective_from?: string | null
          effective_to?: string | null
          id?: string
          is_active?: boolean
          jurisdiction?: string | null
          name?: string
          organization_id?: string
          owner_role?: string | null
          pack_key?: string
          service_area_id?: string
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "policy_packs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_packs_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_rules: {
        Row: {
          applies_to_domains: string[]
          category: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          on_violation: string
          organization_id: string
          policy_key: string
          rules: string[]
          severity: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to_domains?: string[]
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          on_violation: string
          organization_id: string
          policy_key: string
          rules?: string[]
          severity: string
          source: string
          updated_at?: string
        }
        Update: {
          applies_to_domains?: string[]
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          on_violation?: string
          organization_id?: string
          policy_key?: string
          rules?: string[]
          severity?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolios: {
        Row: {
          archived: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          team_id: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolios_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      positioning_canvas_history: {
        Row: {
          action: string
          canvas_id: string | null
          created_at: string
          field_path: string | null
          id: string
          new_value: Json | null
          old_value: Json | null
          product_id: string
          user_id: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          canvas_id?: string | null
          created_at?: string
          field_path?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          product_id: string
          user_id?: string | null
          version?: number | null
        }
        Update: {
          action?: string
          canvas_id?: string | null
          created_at?: string
          field_path?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          product_id?: string
          user_id?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "positioning_canvas_history_canvas_id_fkey"
            columns: ["canvas_id"]
            isOneToOne: false
            referencedRelation: "positioning_canvas_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positioning_canvas_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      positioning_canvas_locks: {
        Row: {
          created_at: string
          expires_at: string
          locked_at: string
          locked_by: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          locked_at?: string
          locked_by: string
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          locked_at?: string
          locked_by?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "positioning_canvas_locks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      positioning_canvas_versions: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          description: string | null
          id: string
          name: string | null
          product_id: string
          status: Database["public"]["Enums"]["positioning_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          description?: string | null
          id?: string
          name?: string | null
          product_id: string
          status?: Database["public"]["Enums"]["positioning_status"]
          updated_at?: string
          updated_by?: string | null
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          description?: string | null
          id?: string
          name?: string | null
          product_id?: string
          status?: Database["public"]["Enums"]["positioning_status"]
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "positioning_canvas_versions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      positioning_suggestions: {
        Row: {
          applied_at: string | null
          applied_by: string | null
          canvas_id: string | null
          created_at: string
          created_by: string | null
          dismissed_at: string | null
          dismissed_reason: string | null
          id: string
          product_id: string
          proposed_value: NonNullable<Json>
          rationale: string | null
          sources: string[]
          status: Database["public"]["Enums"]["suggestion_status"]
          target_path: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          applied_by?: string | null
          canvas_id?: string | null
          created_at?: string
          created_by?: string | null
          dismissed_at?: string | null
          dismissed_reason?: string | null
          id?: string
          product_id: string
          proposed_value: NonNullable<Json>
          rationale?: string | null
          sources?: string[]
          status?: Database["public"]["Enums"]["suggestion_status"]
          target_path: string
        }
        Update: {
          applied_at?: string | null
          applied_by?: string | null
          canvas_id?: string | null
          created_at?: string
          created_by?: string | null
          dismissed_at?: string | null
          dismissed_reason?: string | null
          id?: string
          product_id?: string
          proposed_value?: NonNullable<Json>
          rationale?: string | null
          sources?: string[]
          status?: Database["public"]["Enums"]["suggestion_status"]
          target_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "positioning_suggestions_canvas_id_fkey"
            columns: ["canvas_id"]
            isOneToOne: false
            referencedRelation: "positioning_canvas_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positioning_suggestions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_generations: {
        Row: {
          anthropic_tokens_in: number | null
          anthropic_tokens_out: number | null
          content_brief: Json | null
          created_at: string
          deck_plan: Json | null
          deck_type: string | null
          error: string | null
          generation_ms: number | null
          id: string
          input_payload: NonNullable<Json>
          map_tokens_in: number | null
          map_tokens_out: number | null
          narrative_plan: Json | null
          organization_id: string
          output_storage_path: string | null
          pipeline_version: string | null
          plan_tokens_in: number | null
          plan_tokens_out: number | null
          prompt: string
          qa_defect_report: Json | null
          qa_iterations: number | null
          qa_status: string | null
          slide_count: number | null
          slide_manifest: Json | null
          source_node_ids: string[] | null
          star_execution_id: string | null
          status: string
          template_version_id: string
        }
        ComputedFields: never
        Insert: {
          anthropic_tokens_in?: number | null
          anthropic_tokens_out?: number | null
          content_brief?: Json | null
          created_at?: string
          deck_plan?: Json | null
          deck_type?: string | null
          error?: string | null
          generation_ms?: number | null
          id?: string
          input_payload?: NonNullable<Json>
          map_tokens_in?: number | null
          map_tokens_out?: number | null
          narrative_plan?: Json | null
          organization_id: string
          output_storage_path?: string | null
          pipeline_version?: string | null
          plan_tokens_in?: number | null
          plan_tokens_out?: number | null
          prompt: string
          qa_defect_report?: Json | null
          qa_iterations?: number | null
          qa_status?: string | null
          slide_count?: number | null
          slide_manifest?: Json | null
          source_node_ids?: string[] | null
          star_execution_id?: string | null
          status: string
          template_version_id: string
        }
        Update: {
          anthropic_tokens_in?: number | null
          anthropic_tokens_out?: number | null
          content_brief?: Json | null
          created_at?: string
          deck_plan?: Json | null
          deck_type?: string | null
          error?: string | null
          generation_ms?: number | null
          id?: string
          input_payload?: NonNullable<Json>
          map_tokens_in?: number | null
          map_tokens_out?: number | null
          narrative_plan?: Json | null
          organization_id?: string
          output_storage_path?: string | null
          pipeline_version?: string | null
          plan_tokens_in?: number | null
          plan_tokens_out?: number | null
          prompt?: string
          qa_defect_report?: Json | null
          qa_iterations?: number | null
          qa_status?: string | null
          slide_count?: number | null
          slide_manifest?: Json | null
          source_node_ids?: string[] | null
          star_execution_id?: string | null
          status?: string
          template_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pptx_generations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pptx_generations_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pptx_generations_template_version_id_fkey"
            columns: ["template_version_id"]
            isOneToOne: false
            referencedRelation: "pptx_template_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_layout_classifications: {
        Row: {
          archetype: string | null
          avoid_when: string[] | null
          created_at: string
          exclude_reason: string | null
          excluded: boolean
          fit_scores: Json | null
          friendly_label: string | null
          id: string
          layout_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          template_version_id: string
          updated_at: string
          use_when: string[] | null
        }
        ComputedFields: never
        Insert: {
          archetype?: string | null
          avoid_when?: string[] | null
          created_at?: string
          exclude_reason?: string | null
          excluded?: boolean
          fit_scores?: Json | null
          friendly_label?: string | null
          id?: string
          layout_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          template_version_id: string
          updated_at?: string
          use_when?: string[] | null
        }
        Update: {
          archetype?: string | null
          avoid_when?: string[] | null
          created_at?: string
          exclude_reason?: string | null
          excluded?: boolean
          fit_scores?: Json | null
          friendly_label?: string | null
          id?: string
          layout_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          template_version_id?: string
          updated_at?: string
          use_when?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "pptx_layout_classifications_template_version_id_fkey"
            columns: ["template_version_id"]
            isOneToOne: false
            referencedRelation: "pptx_template_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_layout_hints: {
        Row: {
          created_at: string
          display_label: string | null
          id: string
          layout_id: string
          template_version_id: string
          updated_at: string
          usage_hint: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_label?: string | null
          id?: string
          layout_id: string
          template_version_id: string
          updated_at?: string
          usage_hint?: string | null
        }
        Update: {
          created_at?: string
          display_label?: string | null
          id?: string
          layout_id?: string
          template_version_id?: string
          updated_at?: string
          usage_hint?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pptx_layout_hints_template_version_id_fkey"
            columns: ["template_version_id"]
            isOneToOne: false
            referencedRelation: "pptx_template_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_template_profiles: {
        Row: {
          created_at: string
          error: string | null
          id: string
          profile_json: NonNullable<Json>
          profiled_at: string | null
          profiler_version: string
          status: string
          template_version_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          profile_json?: NonNullable<Json>
          profiled_at?: string | null
          profiler_version?: string
          status?: string
          template_version_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          profile_json?: NonNullable<Json>
          profiled_at?: string | null
          profiler_version?: string
          status?: string
          template_version_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pptx_template_profiles_template_version_id_fkey"
            columns: ["template_version_id"]
            isOneToOne: true
            referencedRelation: "pptx_template_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_template_versions: {
        Row: {
          file_size_bytes: number
          id: string
          parsed_metadata: NonNullable<Json>
          storage_path: string
          template_id: string
          uploaded_at: string
          uploaded_by: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          file_size_bytes: number
          id?: string
          parsed_metadata: NonNullable<Json>
          storage_path: string
          template_id: string
          uploaded_at?: string
          uploaded_by: string
          version_number: number
        }
        Update: {
          file_size_bytes?: number
          id?: string
          parsed_metadata?: NonNullable<Json>
          storage_path?: string
          template_id?: string
          uploaded_at?: string
          uploaded_by?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "pptx_template_versions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pptx_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pptx_templates: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pptx_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_authoring_profiles: {
        Row: {
          created_at: string
          created_by: string
          procedure_id: string
          relationship: string
          service_area_id: string
          service_id: string | null
          trigger_config: NonNullable<Json>
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          procedure_id: string
          relationship?: string
          service_area_id: string
          service_id?: string | null
          trigger_config?: NonNullable<Json>
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          procedure_id?: string
          relationship?: string
          service_area_id?: string
          service_id?: string | null
          trigger_config?: NonNullable<Json>
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "procedure_authoring_profiles_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: true
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_authoring_profiles_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_authoring_profiles_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_capability_bindings: {
        Row: {
          allowed_terminal_states: string[]
          capability_definition_id: string
          capability_version: number
          created_at: string
          created_by: string
          enabled: boolean
          id: string
          input_schema: NonNullable<Json>
          maximum_nested_depth: number
          organization_id: string
          output_schema: NonNullable<Json>
          procedure_release_id: string
          procedure_version: number
          star_definition_id: string
          timeout_seconds: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          allowed_terminal_states?: string[]
          capability_definition_id: string
          capability_version: number
          created_at?: string
          created_by: string
          enabled?: boolean
          id?: string
          input_schema?: NonNullable<Json>
          maximum_nested_depth?: number
          organization_id: string
          output_schema?: NonNullable<Json>
          procedure_release_id: string
          procedure_version: number
          star_definition_id: string
          timeout_seconds?: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          allowed_terminal_states?: string[]
          capability_definition_id?: string
          capability_version?: number
          created_at?: string
          created_by?: string
          enabled?: boolean
          id?: string
          input_schema?: NonNullable<Json>
          maximum_nested_depth?: number
          organization_id?: string
          output_schema?: NonNullable<Json>
          procedure_release_id?: string
          procedure_version?: number
          star_definition_id?: string
          timeout_seconds?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "procedure_capability_bindings_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_bindings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_bindings_star_definition_id_fkey"
            columns: ["star_definition_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_capability_invocations: {
        Row: {
          binding_id: string
          capability_definition_id: string
          capability_version: number
          child_star_execution_id: string | null
          completed_at: string | null
          created_at: string
          error: Json | null
          id: string
          idempotency_key: string
          input_snapshot: NonNullable<Json>
          invocation_depth: number
          organization_id: string
          output_snapshot: Json | null
          parent_action_id: string
          parent_agent_run_id: string
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          binding_id: string
          capability_definition_id: string
          capability_version: number
          child_star_execution_id?: string | null
          completed_at?: string | null
          created_at?: string
          error?: Json | null
          id?: string
          idempotency_key: string
          input_snapshot: NonNullable<Json>
          invocation_depth: number
          organization_id: string
          output_snapshot?: Json | null
          parent_action_id: string
          parent_agent_run_id: string
          started_at?: string | null
          status?: string
        }
        Update: {
          binding_id?: string
          capability_definition_id?: string
          capability_version?: number
          child_star_execution_id?: string | null
          completed_at?: string | null
          created_at?: string
          error?: Json | null
          id?: string
          idempotency_key?: string
          input_snapshot?: NonNullable<Json>
          invocation_depth?: number
          organization_id?: string
          output_snapshot?: Json | null
          parent_action_id?: string
          parent_agent_run_id?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "procedure_capability_invocations_binding_id_fkey"
            columns: ["binding_id"]
            isOneToOne: false
            referencedRelation: "procedure_capability_bindings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_invocations_capability_definition_id_fkey"
            columns: ["capability_definition_id"]
            isOneToOne: false
            referencedRelation: "capability_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_invocations_child_star_execution_id_fkey"
            columns: ["child_star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_invocations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_invocations_parent_action_id_fkey"
            columns: ["parent_action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_capability_invocations_parent_agent_run_id_fkey"
            columns: ["parent_agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_decision_model_bindings: {
        Row: {
          confidence_threshold: number
          created_at: string
          evidence_strategy: string
          id: string
          question_strategy: string
          service_area_procedure_id: string
          service_decision_model_id: string
          target_decisions: string[]
        }
        ComputedFields: never
        Insert: {
          confidence_threshold?: number
          created_at?: string
          evidence_strategy?: string
          id?: string
          question_strategy?: string
          service_area_procedure_id: string
          service_decision_model_id: string
          target_decisions?: string[]
        }
        Update: {
          confidence_threshold?: number
          created_at?: string
          evidence_strategy?: string
          id?: string
          question_strategy?: string
          service_area_procedure_id?: string
          service_decision_model_id?: string
          target_decisions?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "procedure_decision_model_binding_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_decision_model_binding_service_decision_model_id_fkey"
            columns: ["service_decision_model_id"]
            isOneToOne: false
            referencedRelation: "service_decision_models"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_invocation_contracts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          checksum: string | null
          contract: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          organization_id: string
          service_area_procedure_id: string
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          checksum?: string | null
          contract: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id: string
          service_area_procedure_id: string
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          checksum?: string | null
          contract?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id?: string
          service_area_procedure_id?: string
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "procedure_invocation_contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_invocation_contracts_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_policy_contexts: {
        Row: {
          created_at: string
          created_by: string | null
          evidence_strategy: string
          human_review_policy: NonNullable<Json>
          minimum_confidence: number
          organization_id: string
          policy_pack_id: string | null
          question_strategy: string
          service_area_id: string
          service_area_procedure_id: string
          target_decisions: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          evidence_strategy?: string
          human_review_policy?: NonNullable<Json>
          minimum_confidence?: number
          organization_id: string
          policy_pack_id?: string | null
          question_strategy?: string
          service_area_id: string
          service_area_procedure_id: string
          target_decisions?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          evidence_strategy?: string
          human_review_policy?: NonNullable<Json>
          minimum_confidence?: number
          organization_id?: string
          policy_pack_id?: string | null
          question_strategy?: string
          service_area_id?: string
          service_area_procedure_id?: string
          target_decisions?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "procedure_policy_contexts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_policy_contexts_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_policy_contexts_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procedure_policy_contexts_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: true
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
        ]
      }
      prodpad_ideas: {
        Row: {
          created_at: string | null
          created_date: string | null
          description: string | null
          id: string
          initiative_id: string | null
          integration_id: string
          last_modified_date: string | null
          priority: string | null
          prodpad_id: string
          properties: Json | null
          status: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_date?: string | null
          description?: string | null
          id?: string
          initiative_id?: string | null
          integration_id: string
          last_modified_date?: string | null
          priority?: string | null
          prodpad_id: string
          properties?: Json | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_date?: string | null
          description?: string | null
          id?: string
          initiative_id?: string | null
          integration_id?: string
          last_modified_date?: string | null
          priority?: string | null
          prodpad_id?: string
          properties?: Json | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      prodpad_initiatives: {
        Row: {
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string
          integration_id: string
          name: string | null
          prodpad_id: string
          properties: Json | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          integration_id: string
          name?: string | null
          prodpad_id: string
          properties?: Json | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          integration_id?: string
          name?: string | null
          prodpad_id?: string
          properties?: Json | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      prodpad_roadmaps: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          name: string | null
          prodpad_id: string
          properties: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          name?: string | null
          prodpad_id: string
          properties?: Json | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          name?: string | null
          prodpad_id?: string
          properties?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      prodpad_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: []
      }
      productboard_components: {
        Row: {
          created_at: string | null
          description: string | null
          hierarchy_level: number | null
          id: string
          integration_id: string
          name: string
          parent_id: string | null
          productboard_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          hierarchy_level?: number | null
          id?: string
          integration_id: string
          name: string
          parent_id?: string | null
          productboard_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          hierarchy_level?: number | null
          id?: string
          integration_id?: string
          name?: string
          parent_id?: string | null
          productboard_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      productboard_features: {
        Row: {
          component_id: string | null
          created_at: string | null
          custom_fields: Json | null
          description: string | null
          effort: string | null
          feature_type: string | null
          id: string
          integration_id: string
          name: string
          owner_email: string | null
          owner_name: string | null
          parent_feature_id: string | null
          priority: number | null
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          release_id: string | null
          score: number | null
          status: string | null
          tags: Json | null
          timeframe_end: string | null
          timeframe_start: string | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          component_id?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          effort?: string | null
          feature_type?: string | null
          id?: string
          integration_id: string
          name: string
          owner_email?: string | null
          owner_name?: string | null
          parent_feature_id?: string | null
          priority?: number | null
          productboard_created_at?: string | null
          productboard_id: string
          productboard_updated_at?: string | null
          release_id?: string | null
          score?: number | null
          status?: string | null
          tags?: Json | null
          timeframe_end?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          component_id?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          effort?: string | null
          feature_type?: string | null
          id?: string
          integration_id?: string
          name?: string
          owner_email?: string | null
          owner_name?: string | null
          parent_feature_id?: string | null
          priority?: number | null
          productboard_created_at?: string | null
          productboard_id?: string
          productboard_updated_at?: string | null
          release_id?: string | null
          score?: number | null
          status?: string | null
          tags?: Json | null
          timeframe_end?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: []
      }
      productboard_initiatives: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          name: string
          objective_ids: Json | null
          owner_email: string | null
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          status: string | null
          timeframe_end: string | null
          timeframe_granularity: string | null
          timeframe_start: string | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          name: string
          objective_ids?: Json | null
          owner_email?: string | null
          productboard_created_at?: string | null
          productboard_id: string
          productboard_updated_at?: string | null
          status?: string | null
          timeframe_end?: string | null
          timeframe_granularity?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          name?: string
          objective_ids?: Json | null
          owner_email?: string | null
          productboard_created_at?: string | null
          productboard_id?: string
          productboard_updated_at?: string | null
          status?: string | null
          timeframe_end?: string | null
          timeframe_granularity?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "productboard_initiatives_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      productboard_notes: {
        Row: {
          company_id: string | null
          content: string | null
          created_at: string | null
          feature_id: string | null
          id: string
          integration_id: string
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          sentiment: string | null
          source_origin: string | null
          tags: Json | null
          title: string | null
          updated_at: string | null
          url: string | null
          user_email: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          content?: string | null
          created_at?: string | null
          feature_id?: string | null
          id?: string
          integration_id: string
          productboard_created_at?: string | null
          productboard_id: string
          productboard_updated_at?: string | null
          sentiment?: string | null
          source_origin?: string | null
          tags?: Json | null
          title?: string | null
          updated_at?: string | null
          url?: string | null
          user_email?: string | null
        }
        Update: {
          company_id?: string | null
          content?: string | null
          created_at?: string | null
          feature_id?: string | null
          id?: string
          integration_id?: string
          productboard_created_at?: string | null
          productboard_id?: string
          productboard_updated_at?: string | null
          sentiment?: string | null
          source_origin?: string | null
          tags?: Json | null
          title?: string | null
          updated_at?: string | null
          url?: string | null
          user_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "productboard_notes_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      productboard_objectives: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          name: string
          owner_email: string | null
          owner_name: string | null
          parent_objective_id: string | null
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          progress: number | null
          status: string | null
          timeframe_end: string | null
          timeframe_start: string | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          name: string
          owner_email?: string | null
          owner_name?: string | null
          parent_objective_id?: string | null
          productboard_created_at?: string | null
          productboard_id: string
          productboard_updated_at?: string | null
          progress?: number | null
          status?: string | null
          timeframe_end?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          name?: string
          owner_email?: string | null
          owner_name?: string | null
          parent_objective_id?: string | null
          productboard_created_at?: string | null
          productboard_id?: string
          productboard_updated_at?: string | null
          progress?: number | null
          status?: string | null
          timeframe_end?: string | null
          timeframe_start?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "productboard_objectives_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      productboard_releases: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          name: string
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          release_date: string | null
          shipped_at: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id: string
          name: string
          productboard_created_at?: string | null
          productboard_id: string
          productboard_updated_at?: string | null
          release_date?: string | null
          shipped_at?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          integration_id?: string
          name?: string
          productboard_created_at?: string | null
          productboard_id?: string
          productboard_updated_at?: string | null
          release_date?: string | null
          shipped_at?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          url?: string | null
        }
        Relationships: []
      }
      productboard_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          details: Json | null
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          details?: Json | null
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          details?: Json | null
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          brand_logo_url: string | null
          brand_primary_hex: string | null
          brand_secondary_hex: string | null
          category: string | null
          created_at: string
          description: string | null
          gtm_hq_enabled: boolean
          id: string
          name: string
          owner_id: string | null
          portfolio_id: string | null
          status: string
          team_id: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_logo_url?: string | null
          brand_primary_hex?: string | null
          brand_secondary_hex?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          gtm_hq_enabled?: boolean
          id?: string
          name: string
          owner_id?: string | null
          portfolio_id?: string | null
          status?: string
          team_id?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          brand_logo_url?: string | null
          brand_primary_hex?: string | null
          brand_secondary_hex?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          gtm_hq_enabled?: boolean
          id?: string
          name?: string
          owner_id?: string | null
          portfolio_id?: string | null
          status?: string
          team_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          last_seen_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      public_sector_connector_connections: {
        Row: {
          connected_by: string | null
          connection_data: NonNullable<Json>
          connection_name: string
          connector_id: string
          created_at: string
          environment: string
          id: string
          is_default: boolean
          last_error: string | null
          last_validated_at: string | null
          organization_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected_by?: string | null
          connection_data?: NonNullable<Json>
          connection_name: string
          connector_id: string
          created_at?: string
          environment?: string
          id?: string
          is_default?: boolean
          last_error?: string | null
          last_validated_at?: string | null
          organization_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          connected_by?: string | null
          connection_data?: NonNullable<Json>
          connection_name?: string
          connector_id?: string
          created_at?: string
          environment?: string
          id?: string
          is_default?: boolean
          last_error?: string | null
          last_validated_at?: string | null
          organization_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_sector_connector_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      public_sector_connector_secret_values: {
        Row: {
          connection_id: string
          created_at: string
          encrypted_value: string
          id: string
          key_id: string
          secret_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          encrypted_value: string
          id?: string
          key_id?: string
          secret_key: string
          updated_at?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          encrypted_value?: string
          id?: string
          key_id?: string
          secret_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_sector_connector_secret_values_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "public_sector_connector_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      public_sector_integration_secrets: {
        Row: {
          created_at: string
          encrypted_api_key: string | null
          encrypted_webhook_secret: string | null
          id: string
          integration_id: string
          key_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_api_key?: string | null
          encrypted_webhook_secret?: string | null
          id?: string
          integration_id: string
          key_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          encrypted_api_key?: string | null
          encrypted_webhook_secret?: string | null
          id?: string
          integration_id?: string
          key_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_sector_integration_secrets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "public_sector_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      public_sector_integrations: {
        Row: {
          account_name: string | null
          connected_by: string | null
          connection_data: NonNullable<Json>
          created_at: string
          id: string
          integration_type: string
          last_validated_at: string | null
          organization_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          connected_by?: string | null
          connection_data?: NonNullable<Json>
          created_at?: string
          id?: string
          integration_type: string
          last_validated_at?: string | null
          organization_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          connected_by?: string | null
          connection_data?: NonNullable<Json>
          created_at?: string
          id?: string
          integration_type?: string
          last_validated_at?: string | null
          organization_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_sector_integrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_buckets: {
        Row: {
          key: string
          last_consumed_at: string | null
          last_refill_at: string
          subject_id: string
          tokens: number
        }
        ComputedFields: never
        Insert: {
          key: string
          last_consumed_at?: string | null
          last_refill_at?: string
          subject_id: string
          tokens: number
        }
        Update: {
          key?: string
          last_consumed_at?: string | null
          last_refill_at?: string
          subject_id?: string
          tokens?: number
        }
        Relationships: [
          {
            foreignKeyName: "rate_limit_buckets_key_fkey"
            columns: ["key"]
            isOneToOne: false
            referencedRelation: "rate_limit_policies"
            referencedColumns: ["key"]
          },
        ]
      }
      rate_limit_policies: {
        Row: {
          capacity: number
          created_at: string
          description: string | null
          key: string
          refill_per_minute: number
          scope: Database["public"]["Enums"]["rate_limit_scope"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          description?: string | null
          key: string
          refill_per_minute: number
          scope: Database["public"]["Enums"]["rate_limit_scope"]
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          description?: string | null
          key?: string
          refill_per_minute?: number
          scope?: Database["public"]["Enums"]["rate_limit_scope"]
          updated_at?: string
        }
        Relationships: []
      }
      release_notes_audits: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          document_id: string
          id: string
          metadata: NonNullable<Json>
          version: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          document_id: string
          id?: string
          metadata?: NonNullable<Json>
          version?: number | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          document_id?: string
          id?: string
          metadata?: NonNullable<Json>
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "release_notes_audits_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "release_notes_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      release_notes_documents: {
        Row: {
          created_at: string
          created_by: string | null
          current_version: number
          generated_from_hash: string | null
          id: string
          launch_id: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          current_version?: number
          generated_from_hash?: string | null
          id?: string
          launch_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          current_version?: number
          generated_from_hash?: string | null
          id?: string
          launch_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "release_notes_documents_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: true
            referencedRelation: "launches"
            referencedColumns: ["id"]
          },
        ]
      }
      release_notes_versions: {
        Row: {
          ai_model: string | null
          content_html: string | null
          content_md: string | null
          created_at: string
          created_by: string | null
          document_id: string
          id: string
          input_hash: string | null
          is_autosave: boolean
          prompt: string | null
          sections: NonNullable<Json>
          title: string | null
          updated_at: string
          version: number | null
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          content_html?: string | null
          content_md?: string | null
          created_at?: string
          created_by?: string | null
          document_id: string
          id?: string
          input_hash?: string | null
          is_autosave?: boolean
          prompt?: string | null
          sections?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          version?: number | null
        }
        Update: {
          ai_model?: string | null
          content_html?: string | null
          content_md?: string | null
          created_at?: string
          created_by?: string | null
          document_id?: string
          id?: string
          input_hash?: string | null
          is_autosave?: boolean
          prompt?: string | null
          sections?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "release_notes_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "release_notes_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_experience_compile_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          diagnostics: NonNullable<Json>
          error_message: string | null
          id: string
          input_hash: string
          input_manifest: NonNullable<Json>
          model_name: string | null
          model_provider: string | null
          organization_id: string
          progress: NonNullable<Json>
          prompt_version: string
          service_area_id: string
          service_area_procedure_id: string
          started_at: string | null
          status: string
          trigger: string
          updated_at: string
          warnings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          diagnostics?: NonNullable<Json>
          error_message?: string | null
          id?: string
          input_hash: string
          input_manifest?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          organization_id: string
          progress?: NonNullable<Json>
          prompt_version?: string
          service_area_id: string
          service_area_procedure_id: string
          started_at?: string | null
          status?: string
          trigger?: string
          updated_at?: string
          warnings?: NonNullable<Json>
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          diagnostics?: NonNullable<Json>
          error_message?: string | null
          id?: string
          input_hash?: string
          input_manifest?: NonNullable<Json>
          model_name?: string | null
          model_provider?: string | null
          organization_id?: string
          progress?: NonNullable<Json>
          prompt_version?: string
          service_area_id?: string
          service_area_procedure_id?: string
          started_at?: string | null
          status?: string
          trigger?: string
          updated_at?: string
          warnings?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "resident_experience_compile_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_compile_runs_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_compile_runs_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_experience_drafts: {
        Row: {
          base_contract_id: string | null
          base_contract_version: number | null
          change_summary: NonNullable<Json>
          compile_run_id: string | null
          contract: NonNullable<Json>
          created_at: string
          created_by: string | null
          draft_hash: string
          id: string
          information_plan: NonNullable<Json>
          organization_id: string
          presentation: NonNullable<Json>
          provenance: NonNullable<Json>
          published_at: string | null
          readiness_report: NonNullable<Json>
          service_area_id: string
          service_area_procedure_id: string
          source_manifest: NonNullable<Json>
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          base_contract_id?: string | null
          base_contract_version?: number | null
          change_summary?: NonNullable<Json>
          compile_run_id?: string | null
          contract?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          draft_hash: string
          id?: string
          information_plan?: NonNullable<Json>
          organization_id: string
          presentation?: NonNullable<Json>
          provenance?: NonNullable<Json>
          published_at?: string | null
          readiness_report?: NonNullable<Json>
          service_area_id: string
          service_area_procedure_id: string
          source_manifest?: NonNullable<Json>
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          base_contract_id?: string | null
          base_contract_version?: number | null
          change_summary?: NonNullable<Json>
          compile_run_id?: string | null
          contract?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          draft_hash?: string
          id?: string
          information_plan?: NonNullable<Json>
          organization_id?: string
          presentation?: NonNullable<Json>
          provenance?: NonNullable<Json>
          published_at?: string | null
          readiness_report?: NonNullable<Json>
          service_area_id?: string
          service_area_procedure_id?: string
          source_manifest?: NonNullable<Json>
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resident_experience_drafts_base_contract_id_fkey"
            columns: ["base_contract_id"]
            isOneToOne: false
            referencedRelation: "procedure_invocation_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_drafts_compile_run_id_fkey"
            columns: ["compile_run_id"]
            isOneToOne: false
            referencedRelation: "resident_experience_compile_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_drafts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_drafts_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_experience_drafts_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_experience_item_reviews: {
        Row: {
          created_at: string
          draft_id: string
          id: string
          item_key: string
          item_kind: string
          lock_scope: string | null
          overrides: NonNullable<Json>
          proposal: NonNullable<Json>
          rationale: string | null
          review_state: string
          reviewed_at: string | null
          reviewed_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_id: string
          id?: string
          item_key: string
          item_kind: string
          lock_scope?: string | null
          overrides?: NonNullable<Json>
          proposal?: NonNullable<Json>
          rationale?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          draft_id?: string
          id?: string
          item_key?: string
          item_kind?: string
          lock_scope?: string | null
          overrides?: NonNullable<Json>
          proposal?: NonNullable<Json>
          rationale?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_experience_item_reviews_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "resident_experience_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_key: string
          role: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          permission_key: string
          role: string
          scope: string
        }
        Update: {
          permission_key?: string
          role?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
        ]
      }
      routine_library: {
        Row: {
          category: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_locked: boolean
          latest_version: number
          name: string
          organization_id: string
          published_at: string | null
          routine_data: NonNullable<Json>
          tags: string[] | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_locked?: boolean
          latest_version?: number
          name: string
          organization_id: string
          published_at?: string | null
          routine_data?: NonNullable<Json>
          tags?: string[] | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_locked?: boolean
          latest_version?: number
          name?: string
          organization_id?: string
          published_at?: string | null
          routine_data?: NonNullable<Json>
          tags?: string[] | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_library_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      routine_versions: {
        Row: {
          changelog: string | null
          id: string
          published_at: string
          published_by: string
          routine_data: NonNullable<Json>
          routine_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changelog?: string | null
          id?: string
          published_at?: string
          published_by: string
          routine_data?: NonNullable<Json>
          routine_id: string
          version: number
        }
        Update: {
          changelog?: string | null
          id?: string
          published_at?: string
          published_by?: string
          routine_data?: NonNullable<Json>
          routine_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "routine_versions_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routine_library"
            referencedColumns: ["id"]
          },
        ]
      }
      runtime_capability_access_audit: {
        Row: {
          autonomy_service_id: string | null
          capability_key: string
          connector_key: string | null
          correlation_id: string | null
          evaluated_at: string
          filtered_output_fields: string[]
          id: string
          missing_requirements: NonNullable<Json>
          organization_id: string
          permitted_output_fields: string[]
          policy_id: string | null
          policy_version: number | null
          procedure_id: string | null
          purpose: string | null
          requested_input_fields: string[]
          requested_output_fields: string[]
          result: string
          runtime_scope: string
          service_area_id: string | null
          service_release_id: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          autonomy_service_id?: string | null
          capability_key: string
          connector_key?: string | null
          correlation_id?: string | null
          evaluated_at?: string
          filtered_output_fields?: string[]
          id?: string
          missing_requirements?: NonNullable<Json>
          organization_id: string
          permitted_output_fields?: string[]
          policy_id?: string | null
          policy_version?: number | null
          procedure_id?: string | null
          purpose?: string | null
          requested_input_fields?: string[]
          requested_output_fields?: string[]
          result: string
          runtime_scope: string
          service_area_id?: string | null
          service_release_id?: string | null
          session_id?: string | null
        }
        Update: {
          autonomy_service_id?: string | null
          capability_key?: string
          connector_key?: string | null
          correlation_id?: string | null
          evaluated_at?: string
          filtered_output_fields?: string[]
          id?: string
          missing_requirements?: NonNullable<Json>
          organization_id?: string
          permitted_output_fields?: string[]
          policy_id?: string | null
          policy_version?: number | null
          procedure_id?: string | null
          purpose?: string | null
          requested_input_fields?: string[]
          requested_output_fields?: string[]
          result?: string
          runtime_scope?: string
          service_area_id?: string | null
          service_release_id?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "runtime_capability_access_audit_autonomy_service_id_fkey"
            columns: ["autonomy_service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_audit_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_audit_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "runtime_capability_access_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_audit_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      runtime_capability_access_policies: {
        Row: {
          accepted_proof_methods: string[]
          action_confirmation_required: boolean
          autonomy_service_id: string | null
          capability_key: string | null
          connector_key: string | null
          created_at: string
          created_by: string | null
          dataset_key: string | null
          effect: string
          fallback: string
          id: string
          minimum_identity_assurance: string
          organization_id: string
          owner_role: string
          permitted_input_fields: string[]
          permitted_output_fields: string[]
          policy_hash: string | null
          procedure_id: string | null
          prohibited_output_fields: string[]
          published_at: string | null
          published_by: string | null
          purpose: string
          required_relationships: string[]
          required_resource_bindings: NonNullable<Json>
          runtime_scopes: string[]
          service_area_id: string | null
          source_requirement_id: string | null
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_proof_methods?: string[]
          action_confirmation_required?: boolean
          autonomy_service_id?: string | null
          capability_key?: string | null
          connector_key?: string | null
          created_at?: string
          created_by?: string | null
          dataset_key?: string | null
          effect?: string
          fallback?: string
          id?: string
          minimum_identity_assurance?: string
          organization_id: string
          owner_role: string
          permitted_input_fields?: string[]
          permitted_output_fields?: string[]
          policy_hash?: string | null
          procedure_id?: string | null
          prohibited_output_fields?: string[]
          published_at?: string | null
          published_by?: string | null
          purpose?: string
          required_relationships?: string[]
          required_resource_bindings?: NonNullable<Json>
          runtime_scopes?: string[]
          service_area_id?: string | null
          source_requirement_id?: string | null
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          accepted_proof_methods?: string[]
          action_confirmation_required?: boolean
          autonomy_service_id?: string | null
          capability_key?: string | null
          connector_key?: string | null
          created_at?: string
          created_by?: string | null
          dataset_key?: string | null
          effect?: string
          fallback?: string
          id?: string
          minimum_identity_assurance?: string
          organization_id?: string
          owner_role?: string
          permitted_input_fields?: string[]
          permitted_output_fields?: string[]
          policy_hash?: string | null
          procedure_id?: string | null
          prohibited_output_fields?: string[]
          published_at?: string | null
          published_by?: string | null
          purpose?: string
          required_relationships?: string[]
          required_resource_bindings?: NonNullable<Json>
          runtime_scopes?: string[]
          service_area_id?: string | null
          source_requirement_id?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "runtime_capability_access_policies_autonomy_service_id_fkey"
            columns: ["autonomy_service_id"]
            isOneToOne: false
            referencedRelation: "autonomy_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_policies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_policies_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_policies_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_capability_access_policies_source_requirement_id_fkey"
            columns: ["source_requirement_id"]
            isOneToOne: false
            referencedRelation: "autonomy_service_access_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      runtime_tool_invocations: {
        Row: {
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          error_code: string | null
          id: string
          idempotency_key: string | null
          organization_id: string
          request_payload: NonNullable<Json>
          response_payload: Json | null
          session_id: string | null
          status: string
          task_id: string | null
          tool_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          id?: string
          idempotency_key?: string | null
          organization_id: string
          request_payload?: NonNullable<Json>
          response_payload?: Json | null
          session_id?: string | null
          status: string
          task_id?: string | null
          tool_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_code?: string | null
          id?: string
          idempotency_key?: string | null
          organization_id?: string
          request_payload?: NonNullable<Json>
          response_payload?: Json | null
          session_id?: string | null
          status?: string
          task_id?: string | null
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "runtime_tool_invocations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_tool_invocations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conversation_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_tool_invocations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "runtime_tool_invocations_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "runtime_tools"
            referencedColumns: ["id"]
          },
        ]
      }
      runtime_tools: {
        Row: {
          cache_ttl_seconds: number
          connector_key: string
          created_at: string
          description: string | null
          effect: string
          enabled: boolean
          id: string
          input_schema: NonNullable<Json>
          name: string
          organization_id: string
          output_schema: NonNullable<Json>
          required_assurance: string
          required_scopes: string[]
          retry_policy: NonNullable<Json>
          timeout_ms: number
          tool_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_ttl_seconds?: number
          connector_key: string
          created_at?: string
          description?: string | null
          effect: string
          enabled?: boolean
          id?: string
          input_schema?: NonNullable<Json>
          name: string
          organization_id: string
          output_schema?: NonNullable<Json>
          required_assurance?: string
          required_scopes?: string[]
          retry_policy?: NonNullable<Json>
          timeout_ms?: number
          tool_key: string
          updated_at?: string
        }
        Update: {
          cache_ttl_seconds?: number
          connector_key?: string
          created_at?: string
          description?: string | null
          effect?: string
          enabled?: boolean
          id?: string
          input_schema?: NonNullable<Json>
          name?: string
          organization_id?: string
          output_schema?: NonNullable<Json>
          required_assurance?: string
          required_scopes?: string[]
          retry_policy?: NonNullable<Json>
          timeout_ms?: number
          tool_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "runtime_tools_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_enquiries: {
        Row: {
          company: string
          created_at: string
          id: string
          name: string
          plan: string
          source: string | null
          team_size: string | null
          use_case: string | null
          work_email: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          id?: string
          name: string
          plan: string
          source?: string | null
          team_size?: string | null
          use_case?: string | null
          work_email: string
        }
        Update: {
          company?: string
          created_at?: string
          id?: string
          name?: string
          plan?: string
          source?: string | null
          team_size?: string | null
          use_case?: string | null
          work_email?: string
        }
        Relationships: []
      }
      scim_group_members: {
        Row: {
          added_at: string
          scim_group_id: string
          scim_user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          scim_group_id: string
          scim_user_id: string
        }
        Update: {
          added_at?: string
          scim_group_id?: string
          scim_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_group_members_scim_group_id_fkey"
            columns: ["scim_group_id"]
            isOneToOne: false
            referencedRelation: "scim_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_group_members_scim_user_id_fkey"
            columns: ["scim_user_id"]
            isOneToOne: false
            referencedRelation: "scim_users"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_group_role_mappings: {
        Row: {
          created_at: string
          created_by: string
          id: string
          organization_id: string
          scim_group_id: string
          team_id: string | null
          team_role: Database["public"]["Enums"]["team_role"] | null
          workspace_role: Database["public"]["Enums"]["workspace_role"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          organization_id: string
          scim_group_id: string
          team_id?: string | null
          team_role?: Database["public"]["Enums"]["team_role"] | null
          workspace_role?: Database["public"]["Enums"]["workspace_role"] | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          organization_id?: string
          scim_group_id?: string
          team_id?: string | null
          team_role?: Database["public"]["Enums"]["team_role"] | null
          workspace_role?: Database["public"]["Enums"]["workspace_role"] | null
        }
        Relationships: [
          {
            foreignKeyName: "scim_group_role_mappings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_group_role_mappings_scim_group_id_fkey"
            columns: ["scim_group_id"]
            isOneToOne: false
            referencedRelation: "scim_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scim_group_role_mappings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_groups: {
        Row: {
          created_at: string
          display_name: string
          external_id: string
          id: string
          organization_id: string
          raw: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          external_id: string
          id?: string
          organization_id: string
          raw?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          external_id?: string
          id?: string
          organization_id?: string
          raw?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_groups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      scim_users: {
        Row: {
          active: boolean
          clerk_user_id: string | null
          created_at: string
          display_name: string | null
          email: string | null
          external_id: string
          id: string
          organization_id: string
          raw: Json | null
          updated_at: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          clerk_user_id?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          external_id: string
          id?: string
          organization_id: string
          raw?: Json | null
          updated_at?: string
          user_name: string
        }
        Update: {
          active?: boolean
          clerk_user_id?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          external_id?: string
          id?: string
          organization_id?: string
          raw?: Json | null
          updated_at?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "scim_users_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sendgrid_senders: {
        Row: {
          created_at: string
          from_email: string
          from_name: string | null
          id: string
          integration_id: string
          raw: Json | null
          sender_type: string
          sendgrid_sender_id: string | null
          updated_at: string
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_email: string
          from_name?: string | null
          id?: string
          integration_id: string
          raw?: Json | null
          sender_type: string
          sendgrid_sender_id?: string | null
          updated_at?: string
          verified?: boolean | null
        }
        Update: {
          created_at?: string
          from_email?: string
          from_name?: string | null
          id?: string
          integration_id?: string
          raw?: Json | null
          sender_type?: string
          sendgrid_sender_id?: string | null
          updated_at?: string
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "sendgrid_senders_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sendgrid_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          integration_id?: string
          records_created?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string
          status?: string
          sync_source?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "sendgrid_sync_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sendgrid_templates: {
        Row: {
          active_version_id: string | null
          active_version_subject: string | null
          created_at: string
          generation: string | null
          id: string
          integration_id: string
          name: string | null
          raw: Json | null
          sendgrid_template_id: string
          updated_at: string
          updated_at_remote: string | null
          variables: string[] | null
        }
        ComputedFields: never
        Insert: {
          active_version_id?: string | null
          active_version_subject?: string | null
          created_at?: string
          generation?: string | null
          id?: string
          integration_id: string
          name?: string | null
          raw?: Json | null
          sendgrid_template_id: string
          updated_at?: string
          updated_at_remote?: string | null
          variables?: string[] | null
        }
        Update: {
          active_version_id?: string | null
          active_version_subject?: string | null
          created_at?: string
          generation?: string | null
          id?: string
          integration_id?: string
          name?: string | null
          raw?: Json | null
          sendgrid_template_id?: string
          updated_at?: string
          updated_at_remote?: string | null
          variables?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "sendgrid_templates_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_area_policy_bindings: {
        Row: {
          created_at: string
          id: string
          policy_rule_id: string
          service_area_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          policy_rule_id: string
          service_area_id: string
        }
        Update: {
          created_at?: string
          id?: string
          policy_rule_id?: string
          service_area_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_area_policy_bindings_policy_rule_id_fkey"
            columns: ["policy_rule_id"]
            isOneToOne: false
            referencedRelation: "policy_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_area_policy_bindings_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      service_area_procedures: {
        Row: {
          created_at: string
          discoverable: boolean
          evidence_kinds: string[] | null
          exclusion_examples: string[]
          featured: boolean
          icon_key: string | null
          id: string
          intent: string | null
          intent_examples: string[]
          owner_role: string | null
          policy_bindings: Json | null
          procedure_key: string
          resident_description: string | null
          resident_label: string | null
          service_area_id: string
          signals: Json | null
          sla_hours: number | null
          sort_order: number
          star_definition_id: string
          status: string
          supported_channels: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discoverable?: boolean
          evidence_kinds?: string[] | null
          exclusion_examples?: string[]
          featured?: boolean
          icon_key?: string | null
          id?: string
          intent?: string | null
          intent_examples?: string[]
          owner_role?: string | null
          policy_bindings?: Json | null
          procedure_key: string
          resident_description?: string | null
          resident_label?: string | null
          service_area_id: string
          signals?: Json | null
          sla_hours?: number | null
          sort_order?: number
          star_definition_id: string
          status?: string
          supported_channels?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          discoverable?: boolean
          evidence_kinds?: string[] | null
          exclusion_examples?: string[]
          featured?: boolean
          icon_key?: string | null
          id?: string
          intent?: string | null
          intent_examples?: string[]
          owner_role?: string | null
          policy_bindings?: Json | null
          procedure_key?: string
          resident_description?: string | null
          resident_label?: string | null
          service_area_id?: string
          signals?: Json | null
          sla_hours?: number | null
          sort_order?: number
          star_definition_id?: string
          status?: string
          supported_channels?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_area_procedures_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_area_procedures_star_definition_id_fkey"
            columns: ["star_definition_id"]
            isOneToOne: true
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      service_areas: {
        Row: {
          accent: string | null
          channels: string[] | null
          connected_systems: string[] | null
          created_at: string
          created_by: string | null
          deployment_posture: string | null
          description: string | null
          domain: string
          domain_pack: string | null
          escalation_routes: string[] | null
          guidance: Json | null
          id: string
          name: string
          organisation_label: string | null
          organization_id: string
          outcome_metrics: string[] | null
          ready: boolean
          slug: string
          tenant_overlay: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent?: string | null
          channels?: string[] | null
          connected_systems?: string[] | null
          created_at?: string
          created_by?: string | null
          deployment_posture?: string | null
          description?: string | null
          domain: string
          domain_pack?: string | null
          escalation_routes?: string[] | null
          guidance?: Json | null
          id?: string
          name: string
          organisation_label?: string | null
          organization_id: string
          outcome_metrics?: string[] | null
          ready?: boolean
          slug: string
          tenant_overlay?: string | null
          updated_at?: string
        }
        Update: {
          accent?: string | null
          channels?: string[] | null
          connected_systems?: string[] | null
          created_at?: string
          created_by?: string | null
          deployment_posture?: string | null
          description?: string | null
          domain?: string
          domain_pack?: string | null
          escalation_routes?: string[] | null
          guidance?: Json | null
          id?: string
          name?: string
          organisation_label?: string | null
          organization_id?: string
          outcome_metrics?: string[] | null
          ready?: boolean
          slug?: string
          tenant_overlay?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_areas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_cases: {
        Row: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at?: string | null
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          id?: string
          next_action_at?: string | null
          opened_at?: string
          organization_id: string
          owning_team_id?: string | null
          primary_location_id?: string | null
          primary_party_id?: string | null
          priority_key?: string
          properties?: NonNullable<Json>
          record_version?: number
          reference: string
          service_area_id: string
          sla_state?: string
          source_channel?: string
          status_key: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string | null
          case_type_id?: string
          case_type_version_id?: string
          closed_at?: string | null
          created_at?: string
          created_by_actor_id?: string | null
          created_by_actor_type?: string
          id?: string
          next_action_at?: string | null
          opened_at?: string
          organization_id?: string
          owning_team_id?: string | null
          primary_location_id?: string | null
          primary_party_id?: string | null
          priority_key?: string
          properties?: NonNullable<Json>
          record_version?: number
          reference?: string
          service_area_id?: string
          sla_state?: string
          source_channel?: string
          status_key?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_cases_case_type_id_fkey"
            columns: ["case_type_id"]
            isOneToOne: false
            referencedRelation: "case_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cases_case_type_version_id_fkey"
            columns: ["case_type_version_id"]
            isOneToOne: false
            referencedRelation: "case_type_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cases_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cases_owning_team_id_fkey"
            columns: ["owning_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_cases_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      service_decision_models: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          compilation_report: NonNullable<Json>
          compiled_at: string | null
          compiled_from_hash: string | null
          compiler_model: string | null
          compiler_prompt_version: string | null
          compiler_version: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          model: NonNullable<Json>
          model_hash: string | null
          model_key: string
          name: string
          organization_id: string
          policy_pack_id: string | null
          published_at: string | null
          schema_version: string
          service_area_id: string
          source_manifest: NonNullable<Json>
          status: string
          supersedes_model_id: string | null
          updated_at: string
          validation_report: NonNullable<Json>
          validation_status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          compilation_report?: NonNullable<Json>
          compiled_at?: string | null
          compiled_from_hash?: string | null
          compiler_model?: string | null
          compiler_prompt_version?: string | null
          compiler_version?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          model?: NonNullable<Json>
          model_hash?: string | null
          model_key: string
          name: string
          organization_id: string
          policy_pack_id?: string | null
          published_at?: string | null
          schema_version?: string
          service_area_id: string
          source_manifest?: NonNullable<Json>
          status?: string
          supersedes_model_id?: string | null
          updated_at?: string
          validation_report?: NonNullable<Json>
          validation_status?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          compilation_report?: NonNullable<Json>
          compiled_at?: string | null
          compiled_from_hash?: string | null
          compiler_model?: string | null
          compiler_prompt_version?: string | null
          compiler_version?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          model?: NonNullable<Json>
          model_hash?: string | null
          model_key?: string
          name?: string
          organization_id?: string
          policy_pack_id?: string | null
          published_at?: string | null
          schema_version?: string
          service_area_id?: string
          source_manifest?: NonNullable<Json>
          status?: string
          supersedes_model_id?: string | null
          updated_at?: string
          validation_report?: NonNullable<Json>
          validation_status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_decision_models_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_decision_models_policy_pack_id_fkey"
            columns: ["policy_pack_id"]
            isOneToOne: false
            referencedRelation: "policy_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_decision_models_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      session_assurance_claims: {
        Row: {
          claim_scope: string
          claim_type: string
          conversation_id: string | null
          created_at: string
          evidence_reference: string | null
          expires_at: string | null
          id: string
          issued_at: string
          issuer: string | null
          metadata: NonNullable<Json>
          method_key: string
          method_version: number | null
          organization_id: string
          resource_key: string | null
          resource_type: string | null
          revocation_reason: string | null
          revoked_at: string | null
          service_area_id: string | null
          session_id: string
          strength: string
          subject_key: string | null
        }
        ComputedFields: never
        Insert: {
          claim_scope: string
          claim_type: string
          conversation_id?: string | null
          created_at?: string
          evidence_reference?: string | null
          expires_at?: string | null
          id?: string
          issued_at?: string
          issuer?: string | null
          metadata?: NonNullable<Json>
          method_key: string
          method_version?: number | null
          organization_id: string
          resource_key?: string | null
          resource_type?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          service_area_id?: string | null
          session_id: string
          strength?: string
          subject_key?: string | null
        }
        Update: {
          claim_scope?: string
          claim_type?: string
          conversation_id?: string | null
          created_at?: string
          evidence_reference?: string | null
          expires_at?: string | null
          id?: string
          issued_at?: string
          issuer?: string | null
          metadata?: NonNullable<Json>
          method_key?: string
          method_version?: number | null
          organization_id?: string
          resource_key?: string | null
          resource_type?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          service_area_id?: string | null
          session_id?: string
          strength?: string
          subject_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_assurance_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_assurance_claims_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      siem_export_configs: {
        Row: {
          created_at: string
          created_by: string
          endpoint_url: string
          event_filter: string[] | null
          failure_count: number
          format: Database["public"]["Enums"]["siem_format"]
          id: string
          is_active: boolean
          label: string
          last_error: string | null
          last_failure_at: string | null
          last_success_at: string | null
          organization_id: string
          signing_secret: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          endpoint_url: string
          event_filter?: string[] | null
          failure_count?: number
          format?: Database["public"]["Enums"]["siem_format"]
          id?: string
          is_active?: boolean
          label: string
          last_error?: string | null
          last_failure_at?: string | null
          last_success_at?: string | null
          organization_id: string
          signing_secret: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          endpoint_url?: string
          event_filter?: string[] | null
          failure_count?: number
          format?: Database["public"]["Enums"]["siem_format"]
          id?: string
          is_active?: boolean
          label?: string
          last_error?: string | null
          last_failure_at?: string | null
          last_success_at?: string | null
          organization_id?: string
          signing_secret?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "siem_export_configs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      siem_export_outbox: {
        Row: {
          attempts: number
          audit_log_id: string
          claim_token: string | null
          claimed_at: string | null
          config_id: string
          created_at: string
          delivered_at: string | null
          id: string
          last_error: string | null
          next_attempt_at: string
          organization_id: string
          payload: NonNullable<Json>
          poisoned_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          audit_log_id: string
          claim_token?: string | null
          claimed_at?: string | null
          config_id: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          organization_id: string
          payload: NonNullable<Json>
          poisoned_at?: string | null
        }
        Update: {
          attempts?: number
          audit_log_id?: string
          claim_token?: string | null
          claimed_at?: string | null
          config_id?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          organization_id?: string
          payload?: NonNullable<Json>
          poisoned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "siem_export_outbox_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "siem_export_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      slack_users: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          integration_id: string
          is_bot: boolean
          is_deleted: boolean
          profile: NonNullable<Json>
          slack_user_id: string
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          integration_id: string
          is_bot?: boolean
          is_deleted?: boolean
          profile?: NonNullable<Json>
          slack_user_id: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          integration_id?: string
          is_bot?: boolean
          is_deleted?: boolean
          profile?: NonNullable<Json>
          slack_user_id?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slack_users_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sso_connections: {
        Row: {
          acs_url: string | null
          clerk_connection_id: string | null
          created_at: string
          created_by: string
          disabled_at: string | null
          enforce_sso: boolean
          id: string
          issuer: string | null
          label: string
          metadata_url: string | null
          organization_id: string
          protocol: Database["public"]["Enums"]["sso_protocol"]
          scim_token_hash: string | null
          scim_token_prefix: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acs_url?: string | null
          clerk_connection_id?: string | null
          created_at?: string
          created_by: string
          disabled_at?: string | null
          enforce_sso?: boolean
          id?: string
          issuer?: string | null
          label: string
          metadata_url?: string | null
          organization_id: string
          protocol?: Database["public"]["Enums"]["sso_protocol"]
          scim_token_hash?: string | null
          scim_token_prefix?: string | null
          updated_at?: string
        }
        Update: {
          acs_url?: string | null
          clerk_connection_id?: string | null
          created_at?: string
          created_by?: string
          disabled_at?: string | null
          enforce_sso?: boolean
          id?: string
          issuer?: string | null
          label?: string
          metadata_url?: string | null
          organization_id?: string
          protocol?: Database["public"]["Enums"]["sso_protocol"]
          scim_token_hash?: string | null
          scim_token_prefix?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sso_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      star_definitions: {
        Row: {
          action_chain: Json | null
          autonomy_level: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk: boolean
          canvas_data: Json | null
          context_scope: Json | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          delivery_channels: string[] | null
          description: string | null
          direction: Database["public"]["Enums"]["star_direction"]
          enabled: boolean
          from_library_id: string | null
          id: string
          is_locked: boolean
          latest_version: number
          name: string
          next_run_at: string | null
          organization_id: string
          product_id: string | null
          trigger_config: Json | null
          trigger_type: Database["public"]["Enums"]["star_trigger_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_chain?: Json | null
          autonomy_level?: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk?: boolean
          canvas_data?: Json | null
          context_scope?: Json | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          delivery_channels?: string[] | null
          description?: string | null
          direction?: Database["public"]["Enums"]["star_direction"]
          enabled?: boolean
          from_library_id?: string | null
          id?: string
          is_locked?: boolean
          latest_version?: number
          name: string
          next_run_at?: string | null
          organization_id: string
          product_id?: string | null
          trigger_config?: Json | null
          trigger_type?: Database["public"]["Enums"]["star_trigger_type"]
          updated_at?: string
        }
        Update: {
          action_chain?: Json | null
          autonomy_level?: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk?: boolean
          canvas_data?: Json | null
          context_scope?: Json | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          delivery_channels?: string[] | null
          description?: string | null
          direction?: Database["public"]["Enums"]["star_direction"]
          enabled?: boolean
          from_library_id?: string | null
          id?: string
          is_locked?: boolean
          latest_version?: number
          name?: string
          next_run_at?: string | null
          organization_id?: string
          product_id?: string | null
          trigger_config?: Json | null
          trigger_type?: Database["public"]["Enums"]["star_trigger_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "star_definitions_from_library_id_fkey"
            columns: ["from_library_id"]
            isOneToOne: false
            referencedRelation: "star_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_definitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_definitions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      star_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          matched_star_id: string | null
          organization_id: string
          product_id: string | null
          source: string
          status: Database["public"]["Enums"]["star_event_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          matched_star_id?: string | null
          organization_id: string
          product_id?: string | null
          source: string
          status?: Database["public"]["Enums"]["star_event_status"]
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          matched_star_id?: string | null
          organization_id?: string
          product_id?: string | null
          source?: string
          status?: Database["public"]["Enums"]["star_event_status"]
        }
        Relationships: [
          {
            foreignKeyName: "star_events_matched_star_id_fkey"
            columns: ["matched_star_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      star_executions: {
        Row: {
          approval_decision: string | null
          approved_by: string | null
          awaiting_async_node: string | null
          budget_usd: number | null
          canvas_snapshot: Json | null
          completed_at: string | null
          created_at: string
          credits_used: number
          id: string
          outputs: Json | null
          primary_case_id: string | null
          procedure_version: string | null
          rejection_reason: string | null
          service_area_id: string | null
          service_area_procedure_id: string | null
          star_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["star_execution_status"]
          total_cost_usd: number | null
          trigger_event_id: string | null
          trigger_payload: Json | null
          trigger_type: string | null
        }
        ComputedFields: never
        Insert: {
          approval_decision?: string | null
          approved_by?: string | null
          awaiting_async_node?: string | null
          budget_usd?: number | null
          canvas_snapshot?: Json | null
          completed_at?: string | null
          created_at?: string
          credits_used?: number
          id?: string
          outputs?: Json | null
          primary_case_id?: string | null
          procedure_version?: string | null
          rejection_reason?: string | null
          service_area_id?: string | null
          service_area_procedure_id?: string | null
          star_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["star_execution_status"]
          total_cost_usd?: number | null
          trigger_event_id?: string | null
          trigger_payload?: Json | null
          trigger_type?: string | null
        }
        Update: {
          approval_decision?: string | null
          approved_by?: string | null
          awaiting_async_node?: string | null
          budget_usd?: number | null
          canvas_snapshot?: Json | null
          completed_at?: string | null
          created_at?: string
          credits_used?: number
          id?: string
          outputs?: Json | null
          primary_case_id?: string | null
          procedure_version?: string | null
          rejection_reason?: string | null
          service_area_id?: string | null
          service_area_procedure_id?: string | null
          star_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["star_execution_status"]
          total_cost_usd?: number | null
          trigger_event_id?: string | null
          trigger_payload?: Json | null
          trigger_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "star_executions_primary_case_id_fkey"
            columns: ["primary_case_id"]
            isOneToOne: false
            referencedRelation: "service_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_executions_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_executions_service_area_procedure_id_fkey"
            columns: ["service_area_procedure_id"]
            isOneToOne: false
            referencedRelation: "service_area_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_executions_star_id_fkey"
            columns: ["star_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "star_executions_trigger_event_id_fkey"
            columns: ["trigger_event_id"]
            isOneToOne: false
            referencedRelation: "star_events"
            referencedColumns: ["id"]
          },
        ]
      }
      star_library: {
        Row: {
          action_chain: Json | null
          agent_id: string
          builder: string
          canvas_data: Json | null
          category: string
          collection: string | null
          context_scope: Json | null
          cost_of_inaction: string | null
          cover_image_url: string | null
          created_at: string
          delivery_channels: string[] | null
          description: string | null
          direction: string
          id: string
          is_featured: boolean
          jtbd_intent: string | null
          jtbd_role: string | null
          name: string
          primary_beneficiary: string | null
          semantic_synonyms: string[] | null
          setup_complexity: string | null
          target_metrics: string[] | null
          target_roles: string[] | null
          trigger_type: string
          value_score: number
        }
        ComputedFields: never
        Insert: {
          action_chain?: Json | null
          agent_id: string
          builder?: string
          canvas_data?: Json | null
          category: string
          collection?: string | null
          context_scope?: Json | null
          cost_of_inaction?: string | null
          cover_image_url?: string | null
          created_at?: string
          delivery_channels?: string[] | null
          description?: string | null
          direction: string
          id?: string
          is_featured?: boolean
          jtbd_intent?: string | null
          jtbd_role?: string | null
          name: string
          primary_beneficiary?: string | null
          semantic_synonyms?: string[] | null
          setup_complexity?: string | null
          target_metrics?: string[] | null
          target_roles?: string[] | null
          trigger_type: string
          value_score?: number
        }
        Update: {
          action_chain?: Json | null
          agent_id?: string
          builder?: string
          canvas_data?: Json | null
          category?: string
          collection?: string | null
          context_scope?: Json | null
          cost_of_inaction?: string | null
          cover_image_url?: string | null
          created_at?: string
          delivery_channels?: string[] | null
          description?: string | null
          direction?: string
          id?: string
          is_featured?: boolean
          jtbd_intent?: string | null
          jtbd_role?: string | null
          name?: string
          primary_beneficiary?: string | null
          semantic_synonyms?: string[] | null
          setup_complexity?: string | null
          target_metrics?: string[] | null
          target_roles?: string[] | null
          trigger_type?: string
          value_score?: number
        }
        Relationships: []
      }
      star_versions: {
        Row: {
          action_chain_snapshot: Json | null
          canvas_data: NonNullable<Json>
          changelog: string | null
          content_hash: string | null
          description_snapshot: string | null
          id: string
          is_autosave: boolean
          is_locked: boolean
          name_snapshot: string | null
          published_at: string
          published_by: string | null
          star_definition_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action_chain_snapshot?: Json | null
          canvas_data?: NonNullable<Json>
          changelog?: string | null
          content_hash?: string | null
          description_snapshot?: string | null
          id?: string
          is_autosave?: boolean
          is_locked?: boolean
          name_snapshot?: string | null
          published_at?: string
          published_by?: string | null
          star_definition_id: string
          version: number
        }
        Update: {
          action_chain_snapshot?: Json | null
          canvas_data?: NonNullable<Json>
          changelog?: string | null
          content_hash?: string | null
          description_snapshot?: string | null
          id?: string
          is_autosave?: boolean
          is_locked?: boolean
          name_snapshot?: string | null
          published_at?: string
          published_by?: string | null
          star_definition_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "star_versions_star_definition_id_fkey"
            columns: ["star_definition_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          received_at?: string
        }
        Relationships: []
      }
      subscription_credit_balances: {
        Row: {
          created_at: string
          credit_period_end: string
          credit_period_start: string
          credits_used: number
          id: string
          included_credits: number
          organization_id: string
          overage_credits: number
          topup_credits: number
          trial_credits: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_period_end: string
          credit_period_start: string
          credits_used?: number
          id?: string
          included_credits?: number
          organization_id: string
          overage_credits?: number
          topup_credits?: number
          trial_credits?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_period_end?: string
          credit_period_start?: string
          credits_used?: number
          id?: string
          included_credits?: number
          organization_id?: string
          overage_credits?: number
          topup_credits?: number
          trial_credits?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_credit_balances_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_credit_ledger: {
        Row: {
          action_type: string
          agent_id: string | null
          billing_cadence: string | null
          created_at: string
          credits_consumed: number
          id: string
          metadata: Json | null
          model: string | null
          organization_id: string
          plan_key: string | null
          provider: string | null
          team_id: string | null
          user_id: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          agent_id?: string | null
          billing_cadence?: string | null
          created_at?: string
          credits_consumed: number
          id?: string
          metadata?: Json | null
          model?: string | null
          organization_id: string
          plan_key?: string | null
          provider?: string | null
          team_id?: string | null
          user_id?: string | null
          workflow_id?: string | null
        }
        Update: {
          action_type?: string
          agent_id?: string | null
          billing_cadence?: string | null
          created_at?: string
          credits_consumed?: number
          id?: string
          metadata?: Json | null
          model?: string | null
          organization_id?: string
          plan_key?: string | null
          provider?: string | null
          team_id?: string | null
          user_id?: string | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_credit_ledger_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_credit_ledger_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      support_impersonation_grants: {
        Row: {
          created_at: string
          expires_at: string
          granted_by: string
          id: string
          organization_id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          support_agent_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          granted_by: string
          id?: string
          organization_id: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          support_agent_email: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          granted_by?: string
          id?: string
          organization_id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          support_agent_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_impersonation_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["team_role"]
          team_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["team_role"]
          team_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["team_role"]
          team_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      token_usage_logs: {
        Row: {
          created_at: string | null
          execution_id: string | null
          id: string
          input_tokens: number | null
          metadata: Json | null
          model_id: string | null
          node_id: string | null
          output_tokens: number | null
          total_cost_usd: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          execution_id?: string | null
          id?: string
          input_tokens?: number | null
          metadata?: Json | null
          model_id?: string | null
          node_id?: string | null
          output_tokens?: number | null
          total_cost_usd?: number | null
        }
        Update: {
          created_at?: string | null
          execution_id?: string | null
          id?: string
          input_tokens?: number | null
          metadata?: Json | null
          model_id?: string | null
          node_id?: string | null
          output_tokens?: number | null
          total_cost_usd?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "token_usage_logs_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      twilio_messages: {
        Row: {
          body: string | null
          channel: string
          created_at: string | null
          direction: string
          error_code: string | null
          from_number: string
          id: string
          integration_id: string | null
          media_urls: string[] | null
          message_sid: string
          metadata: Json | null
          organization_id: string | null
          status: string | null
          to_number: string
          triggered_star_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          channel: string
          created_at?: string | null
          direction: string
          error_code?: string | null
          from_number: string
          id?: string
          integration_id?: string | null
          media_urls?: string[] | null
          message_sid: string
          metadata?: Json | null
          organization_id?: string | null
          status?: string | null
          to_number: string
          triggered_star_id?: string | null
        }
        Update: {
          body?: string | null
          channel?: string
          created_at?: string | null
          direction?: string
          error_code?: string | null
          from_number?: string
          id?: string
          integration_id?: string | null
          media_urls?: string[] | null
          message_sid?: string
          metadata?: Json | null
          organization_id?: string | null
          status?: string | null
          to_number?: string
          triggered_star_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "twilio_messages_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_messages_triggered_star_id_fkey"
            columns: ["triggered_star_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      twilio_number_subscriptions: {
        Row: {
          channel_filter: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          phone_number_id: string
          star_id: string
        }
        ComputedFields: never
        Insert: {
          channel_filter?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          phone_number_id: string
          star_id: string
        }
        Update: {
          channel_filter?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          phone_number_id?: string
          star_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "twilio_number_subscriptions_phone_number_id_fkey"
            columns: ["phone_number_id"]
            isOneToOne: false
            referencedRelation: "twilio_phone_numbers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twilio_number_subscriptions_star_id_fkey"
            columns: ["star_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      twilio_phone_numbers: {
        Row: {
          capabilities: string[] | null
          created_at: string | null
          friendly_name: string | null
          id: string
          integration_id: string
          is_active: boolean | null
          is_default: boolean | null
          phone_number: string
          purpose: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capabilities?: string[] | null
          created_at?: string | null
          friendly_name?: string | null
          id?: string
          integration_id: string
          is_active?: boolean | null
          is_default?: boolean | null
          phone_number: string
          purpose?: string | null
          updated_at?: string | null
        }
        Update: {
          capabilities?: string[] | null
          created_at?: string | null
          friendly_name?: string | null
          id?: string
          integration_id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          phone_number?: string
          purpose?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "twilio_phone_numbers_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      value_propositions: {
        Row: {
          created_at: string
          customer_gains: string[] | null
          customer_pains: string[] | null
          description: string | null
          gain_creators: string[] | null
          id: string
          name: string
          pain_relievers: string[] | null
          product_features: string[] | null
          product_id: string
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_gains?: string[] | null
          customer_pains?: string[] | null
          description?: string | null
          gain_creators?: string[] | null
          id?: string
          name: string
          pain_relievers?: string[] | null
          product_features?: string[] | null
          product_id: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_gains?: string[] | null
          customer_pains?: string[] | null
          description?: string | null
          gain_creators?: string[] | null
          id?: string
          name?: string
          pain_relievers?: string[] | null
          product_features?: string[] | null
          product_id?: string
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          company: string
          created_at: string
          id: string
          name: string
          work_email: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          id?: string
          name: string
          work_email: string
        }
        Update: {
          company?: string
          created_at?: string
          id?: string
          name?: string
          work_email?: string
        }
        Relationships: []
      }
      website_source_pages: {
        Row: {
          canonical_url: string | null
          content_hash: string | null
          created_at: string
          error_message: string | null
          etag: string | null
          id: string
          knowledge_document_id: string | null
          last_modified: string | null
          last_seen_at: string | null
          removed_at: string | null
          status: string
          title: string | null
          updated_at: string
          url: string
          website_source_id: string
        }
        ComputedFields: never
        Insert: {
          canonical_url?: string | null
          content_hash?: string | null
          created_at?: string
          error_message?: string | null
          etag?: string | null
          id?: string
          knowledge_document_id?: string | null
          last_modified?: string | null
          last_seen_at?: string | null
          removed_at?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          url: string
          website_source_id: string
        }
        Update: {
          canonical_url?: string | null
          content_hash?: string | null
          created_at?: string
          error_message?: string | null
          etag?: string | null
          id?: string
          knowledge_document_id?: string | null
          last_modified?: string | null
          last_seen_at?: string | null
          removed_at?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          url?: string
          website_source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_source_pages_knowledge_document_id_fkey"
            columns: ["knowledge_document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_source_pages_website_source_id_fkey"
            columns: ["website_source_id"]
            isOneToOne: false
            referencedRelation: "website_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      website_sources: {
        Row: {
          allowed_domains: string[]
          crawl_depth: number
          created_at: string
          created_by: string | null
          default_governance: NonNullable<Json>
          exclude_patterns: string[]
          id: string
          include_patterns: string[]
          last_error: string | null
          last_success_at: string | null
          last_sync_at: string | null
          max_pages: number
          name: string
          next_sync_at: string | null
          on_change: string
          organization_id: string
          page_count: number
          schedule: string
          scope_type: string
          service_area_id: string | null
          start_url: string
          sync_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_domains?: string[]
          crawl_depth?: number
          created_at?: string
          created_by?: string | null
          default_governance?: NonNullable<Json>
          exclude_patterns?: string[]
          id?: string
          include_patterns?: string[]
          last_error?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          max_pages?: number
          name: string
          next_sync_at?: string | null
          on_change?: string
          organization_id: string
          page_count?: number
          schedule?: string
          scope_type?: string
          service_area_id?: string | null
          start_url: string
          sync_status?: string
          updated_at?: string
        }
        Update: {
          allowed_domains?: string[]
          crawl_depth?: number
          created_at?: string
          created_by?: string | null
          default_governance?: NonNullable<Json>
          exclude_patterns?: string[]
          id?: string
          include_patterns?: string[]
          last_error?: string | null
          last_success_at?: string | null
          last_sync_at?: string | null
          max_pages?: number
          name?: string
          next_sync_at?: string | null
          on_change?: string
          organization_id?: string
          page_count?: number
          schedule?: string
          scope_type?: string
          service_area_id?: string | null
          start_url?: string
          sync_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "website_sources_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "website_sources_service_area_id_fkey"
            columns: ["service_area_id"]
            isOneToOne: false
            referencedRelation: "service_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_waits: {
        Row: {
          conversation_task_id: string | null
          correlation_key: string
          created_at: string
          expires_at: string | null
          id: string
          request_payload: NonNullable<Json>
          response_payload: Json | null
          resumed_at: string | null
          star_execution_id: string
          status: string
          wait_type: string
        }
        ComputedFields: never
        Insert: {
          conversation_task_id?: string | null
          correlation_key: string
          created_at?: string
          expires_at?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          response_payload?: Json | null
          resumed_at?: string | null
          star_execution_id: string
          status?: string
          wait_type: string
        }
        Update: {
          conversation_task_id?: string | null
          correlation_key?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          response_payload?: Json | null
          resumed_at?: string | null
          star_execution_id?: string
          status?: string
          wait_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_waits_conversation_task_id_fkey"
            columns: ["conversation_task_id"]
            isOneToOne: false
            referencedRelation: "conversation_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_waits_star_execution_id_fkey"
            columns: ["star_execution_id"]
            isOneToOne: false
            referencedRelation: "star_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_credit_ledger: {
        Row: {
          actor_user_id: string | null
          amount_usd: number
          balance_after_usd: number
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["credit_ledger_kind"]
          note: string | null
          organization_id: string
          source_execution_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          amount_usd: number
          balance_after_usd: number
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["credit_ledger_kind"]
          note?: string | null
          organization_id: string
          source_execution_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          amount_usd?: number
          balance_after_usd?: number
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["credit_ledger_kind"]
          note?: string | null
          organization_id?: string
          source_execution_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_credit_ledger_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_credits: {
        Row: {
          balance_usd: number
          created_at: string
          exhausted_at: string | null
          last_spend_at: string | null
          last_topup_at: string | null
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string | null
          low_threshold_usd: number
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_usd?: number
          created_at?: string
          exhausted_at?: string | null
          last_spend_at?: string | null
          last_topup_at?: string | null
          lifetime_spend_usd?: number
          lifetime_topup_usd?: number
          low_alert_sent_at?: string | null
          low_threshold_usd?: number
          organization_id: string
          updated_at?: string
        }
        Update: {
          balance_usd?: number
          created_at?: string
          exhausted_at?: string | null
          last_spend_at?: string | null
          last_topup_at?: string | null
          lifetime_spend_usd?: number
          lifetime_topup_usd?: number
          low_alert_sent_at?: string | null
          low_threshold_usd?: number
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_credits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          clerk_invitation_id: string | null
          created_at: string
          email: string
          id: string
          invited_by: string
          organization_id: string
          revoked_at: string | null
          status: string
          workspace_role: Database["public"]["Enums"]["workspace_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          clerk_invitation_id?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by: string
          organization_id: string
          revoked_at?: string | null
          status?: string
          workspace_role: Database["public"]["Enums"]["workspace_role"]
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          clerk_invitation_id?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          organization_id?: string
          revoked_at?: string | null
          status?: string
          workspace_role?: Database["public"]["Enums"]["workspace_role"]
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          parts: Json | null
          role: string
          session_id: string
          tool_calls: Json | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          parts?: Json | null
          role: string
          session_id: string
          tool_calls?: Json | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parts?: Json | null
          role?: string
          session_id?: string
          tool_calls?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workspace_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_role_assignments: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          organization_id: string
          persona: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          suspended: boolean
          suspended_at: string | null
          suspended_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          organization_id: string
          persona?: string | null
          role: Database["public"]["Enums"]["workspace_role"]
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          organization_id?: string
          persona?: string | null
          role?: Database["public"]["Enums"]["workspace_role"]
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_role_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_sessions: {
        Row: {
          apps_used: string[]
          canvas_data: Json | null
          created_at: string
          credits_used: number
          id: string
          is_pinned: boolean
          latest_answer_preview: string | null
          message_count: number
          organization_id: string | null
          star_id: string | null
          title: string
          updated_at: string
          user_id: string
          workspace_mode: string
        }
        ComputedFields: never
        Insert: {
          apps_used?: string[]
          canvas_data?: Json | null
          created_at?: string
          credits_used?: number
          id?: string
          is_pinned?: boolean
          latest_answer_preview?: string | null
          message_count?: number
          organization_id?: string | null
          star_id?: string | null
          title?: string
          updated_at?: string
          user_id: string
          workspace_mode?: string
        }
        Update: {
          apps_used?: string[]
          canvas_data?: Json | null
          created_at?: string
          credits_used?: number
          id?: string
          is_pinned?: boolean
          latest_answer_preview?: string | null
          message_count?: number
          organization_id?: string | null
          star_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          workspace_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_sessions_star_id_fkey"
            columns: ["star_id"]
            isOneToOne: false
            referencedRelation: "star_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      agent_operational_metrics: {
        Row: {
          action_count: number | null
          agent_contract_id: string | null
          average_duration_seconds: number | null
          capability_call_count: number | null
          cost_usd: number | null
          credits_used: number | null
          metric_day: string | null
          organization_id: string | null
          run_count: number | null
          status: string | null
          write_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "agent_runs_agent_contract_id_fkey"
            columns: ["agent_contract_id"]
            isOneToOne: false
            referencedRelation: "agent_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      product_context_view: {
        Row: {
          description: string | null
          entity_type: string | null
          incoming_relationships: string[] | null
          name: string | null
          outgoing_relationships: string[] | null
          product_id: string | null
          properties: Json | null
          search_vector: unknown
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _normalise_resident_experience_context: {
        Args: { p_context: Json }
        Returns: Json
      }
      _policy_pack_assert_member: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: string
      }
      _refresh_resident_experience_draft_for_preview: {
        Args: { p_draft_id: string; p_user_id: string }
        Returns: {
          base_contract_id: string | null
          base_contract_version: number | null
          change_summary: NonNullable<Json>
          compile_run_id: string | null
          contract: NonNullable<Json>
          created_at: string
          created_by: string | null
          draft_hash: string
          id: string
          information_plan: NonNullable<Json>
          organization_id: string
          presentation: NonNullable<Json>
          provenance: NonNullable<Json>
          published_at: string | null
          readiness_report: NonNullable<Json>
          service_area_id: string
          service_area_procedure_id: string
          source_manifest: NonNullable<Json>
          status: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "resident_experience_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _resident_experience_assert_member: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: {
          organization_id: string
          service_area_id: string
        }[]
      }
      _resident_experience_current_contract: {
        Args: { p_contract: Json }
        Returns: Json
      }
      _resident_experience_current_readiness: {
        Args: { p_readiness: Json }
        Returns: Json
      }
      _resident_experience_deterministic_errors: {
        Args: { p_contract: Json; p_presentation: Json }
        Returns: Json
      }
      _resident_experience_is_review_control_fact: {
        Args: { p_fact: Json }
        Returns: boolean
      }
      _tier_credits_for_model: { Args: { p_model: string }; Returns: number }
      accept_policy_control_proposal: {
        Args: { p_overrides?: Json; p_proposal_id: string; p_user_id: string }
        Returns: string
      }
      accept_recommended_policy_controls: {
        Args: {
          p_min_confidence?: number
          p_policy_pack_id: string
          p_user_id: string
        }
        Returns: number
      }
      ack_siem_outbox: {
        Args: { p_id: string; p_token: string }
        Returns: boolean
      }
      activate_policy_pack_model: {
        Args: {
          p_decision_model_id: string
          p_policy_pack_id: string
          p_user_id: string
        }
        Returns: string
      }
      add_policy_pack_document: {
        Args: {
          p_knowledge_document_id: string
          p_policy_pack_id: string
          p_precedence: number
          p_purpose: string
          p_user_id: string
        }
        Returns: string
      }
      add_service_case_note: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_body: string
          p_case_id: string
          p_execution_id?: string
          p_node_id?: string
          p_note_kind: string
        }
        Returns: {
          actor_id: string | null
          actor_type: string
          body: string
          case_id: string
          created_at: string
          execution_id: string | null
          id: string
          node_id: string | null
          note_kind: string
          redacted_at: string | null
          redacted_by: string | null
          redaction_reason: string | null
        }
        SetofOptions: {
          from: "*"
          to: "case_notes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      agent_runtime_block_reason: {
        Args: {
          p_agent_contract_id?: string
          p_capability_definition_id?: string
          p_for_capability?: boolean
          p_organization_id: string
        }
        Returns: string
      }
      apply_topup_credits: {
        Args: { p_credit_amount: number; p_organization_id: string }
        Returns: undefined
      }
      assign_service_case: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_assigned_team_id: string
          p_assigned_user_id: string
          p_case_id: string
          p_execution_id?: string
          p_expected_version: number
          p_node_id?: string
          p_reason?: string
        }
        Returns: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_cases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attach_procedure_to_autonomy_service: {
        Args: {
          p_is_primary?: boolean
          p_procedure_id: string
          p_purpose?: string
          p_service_id: string
          p_user_id?: string
        }
        Returns: undefined
      }
      attach_service_case_evidence: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_case_id: string
          p_classification: string
          p_evidence_id: string
          p_evidence_kind: string
          p_execution_id?: string
          p_node_id?: string
          p_purpose: string
          p_source: string
        }
        Returns: {
          case_id: string
          classification: string
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          evidence_id: string
          evidence_kind: string
          execution_id: string | null
          id: string
          node_id: string | null
          purpose: string | null
          source: string
        }
        SetofOptions: {
          from: "*"
          to: "case_evidence_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      authenticate_scim_request: {
        Args: { p_token_hash: string }
        Returns: {
          organization_id: string
          sso_connection_id: string
        }[]
      }
      autonomy_user_is_org_member: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: boolean
      }
      bootstrap_workspace: {
        Args: { p_user_id: string }
        Returns: {
          current_product_description: string
          current_product_id: string
          current_product_name: string
          onboarding_completed: boolean
          onboarding_document_upload: boolean
          onboarding_integration_setup: boolean
          onboarding_organization_setup: boolean
          onboarding_prompt_execution: boolean
          organization_id: string
          organization_name: string
          portfolio_id: string
          portfolio_name: string
          team_id: string
          team_name: string
        }[]
      }
      build_autonomy_service_release_snapshot: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: Json
      }
      build_autonomy_service_release_snapshot_v1: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: Json
      }
      build_autonomy_service_release_snapshot_v2_core: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: Json
      }
      case_reference_for_execution: {
        Args: { p_execution_id: string }
        Returns: {
          case_id: string
          case_type_id: string
          reference: string
          relationship: string
          status_key: string
          title: string
        }[]
      }
      claim_siem_outbox_batch: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          audit_log_id: string
          claim_token: string
          config_id: string
          id: string
          organization_id: string
          payload: Json
        }[]
      }
      clear_impersonation_real_actor: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      clone_case_type_draft: {
        Args: { p_actor_id?: string; p_case_type_id: string }
        Returns: {
          case_type_id: string
          created_at: string
          id: string
          layout: NonNullable<Json>
          permissions: NonNullable<Json>
          published_at: string | null
          published_by: string | null
          schema: NonNullable<Json>
          schema_hash: string | null
          sla_model: NonNullable<Json>
          status: string
          status_model: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "case_type_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      compile_policy_pack_draft_model: {
        Args: {
          p_model_key?: string
          p_name?: string
          p_policy_pack_id: string
          p_user_id: string
        }
        Returns: Json
      }
      compile_service_area_draft_model: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: Json
      }
      complete_autonomy_service_design: {
        Args: {
          p_decisions?: Json
          p_model_name?: string
          p_model_provider?: string
          p_prompt_version?: string
          p_proposed_changes?: Json
          p_run_id: string
          p_service_plan: Json
          p_warnings?: Json
        }
        Returns: undefined
      }
      complete_case_human_task: {
        Args: {
          p_actor_id: string
          p_outcome_key: string
          p_rationale: string
          p_task_id: string
        }
        Returns: {
          assigned_team_id: string | null
          assigned_user_id: string | null
          case_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          decision_contract: NonNullable<Json>
          description: string
          due_at: string | null
          escalation_at: string | null
          evidence_context: NonNullable<Json>
          execution_id: string | null
          id: string
          node_execution_id: string | null
          node_id: string | null
          organization_id: string
          outcome_key: string | null
          policy_context: NonNullable<Json>
          rationale: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "case_tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_case_review_and_prepare_resume: {
        Args: {
          p_actor_id: string
          p_outcome_key: string
          p_rationale: string
          p_task_id: string
        }
        Returns: {
          case_id: string
          execution_id: string
          node_id: string
          outcome_key: string
          resume_mode: string
          task_id: string
        }[]
      }
      complete_onboarding: {
        Args: {
          p_organization_name?: string
          p_product_name?: string
          p_user_id: string
        }
        Returns: {
          onboarding_completed: boolean
          organization_id: string
          portfolio_id: string
          product_id: string
          team_id: string
        }[]
      }
      complete_resident_experience_compile: {
        Args: {
          p_change_summary?: Json
          p_compile_run_id: string
          p_contract: Json
          p_information_plan: Json
          p_item_reviews?: Json
          p_presentation: Json
          p_provenance: Json
          p_readiness_report: Json
          p_user_id: string
        }
        Returns: Json
      }
      consume_credits: {
        Args: {
          p_action_type: string
          p_agent_id?: string
          p_credits_consumed: number
          p_metadata?: Json
          p_model?: string
          p_organization_id: string
          p_provider?: string
          p_team_id: string
          p_user_id: string
          p_workflow_id?: string
        }
        Returns: Json
      }
      consume_rate_limit: {
        Args: { p_cost?: number; p_key: string; p_subject_id: string }
        Returns: Json
      }
      create_api_key: {
        Args: {
          p_expires_at?: string
          p_key_hash: string
          p_label: string
          p_organization_id: string
          p_prefix: string
          p_scopes: string[]
          p_user_id: string
        }
        Returns: {
          id: string
        }[]
      }
      create_autonomy_service: {
        Args: {
          p_audience?: string
          p_channels?: string[]
          p_description?: string
          p_name: string
          p_outcome?: string
          p_owner_role?: string
          p_service_area_id: string
          p_user_id?: string
        }
        Returns: {
          audience: string
          channels: string[]
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          organization_id: string
          outcome: string
          owner_role: string
          readiness: NonNullable<Json>
          service_area_id: string
          setup_state: NonNullable<Json>
          slug: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_services"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_case_human_task: {
        Args: {
          p_actor_id?: string
          p_actor_type?: string
          p_assigned_team_id?: string
          p_assigned_user_id?: string
          p_case_id: string
          p_decision_contract: Json
          p_description: string
          p_due_at?: string
          p_escalation_at?: string
          p_evidence_context: Json
          p_execution_id: string
          p_node_execution_id: string
          p_node_id: string
          p_organization_id: string
          p_policy_context: Json
          p_title: string
        }
        Returns: {
          assigned_team_id: string | null
          assigned_user_id: string | null
          case_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          decision_contract: NonNullable<Json>
          description: string
          due_at: string | null
          escalation_at: string | null
          evidence_context: NonNullable<Json>
          execution_id: string | null
          id: string
          node_execution_id: string | null
          node_id: string | null
          organization_id: string
          outcome_key: string | null
          policy_context: NonNullable<Json>
          rationale: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "case_tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_case_type_draft: {
        Args: {
          p_actor_id?: string
          p_case_type_key: string
          p_description?: string
          p_name: string
          p_organization_id: string
          p_service_area_id: string
        }
        Returns: {
          case_type_id: string
          created_at: string
          id: string
          layout: NonNullable<Json>
          permissions: NonNullable<Json>
          published_at: string | null
          published_by: string | null
          schema: NonNullable<Json>
          schema_hash: string | null
          sla_model: NonNullable<Json>
          status: string
          status_model: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "case_type_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_configured_service_area_procedure: {
        Args: {
          p_intent: string
          p_name: string
          p_organization_id: string
          p_relationship?: string
          p_service_area_id: string
          p_service_id?: string
          p_trigger_config?: Json
          p_trigger_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      create_impersonation_grant: {
        Args: {
          p_duration_minutes: number
          p_organization_id: string
          p_reason: string
          p_support_agent_email: string
          p_user_id: string
        }
        Returns: string
      }
      create_knowledge_source: {
        Args: {
          p_authority_level?: number
          p_binding_status?: string
          p_citation_behaviour?: string
          p_document_type: string
          p_effective_from?: string
          p_effective_to?: string
          p_jurisdiction?: string
          p_metadata?: Json
          p_ontology_mappings?: string[]
          p_organization_id: string
          p_owner_role?: string
          p_review_cycle?: string
          p_service_area_id: string
          p_source_method?: string
          p_source_publisher?: string
          p_source_url?: string
          p_title: string
          p_user_id?: string
          p_version_label?: string
        }
        Returns: {
          authority_level: number
          binding_status: string
          checksum: string | null
          chunk_count: number
          citation_behaviour: string
          content_type: string | null
          created_at: string
          created_by: string | null
          document_key: string
          document_type: string
          effective_from: string | null
          effective_to: string | null
          error_message: string | null
          id: string
          indexed_at: string | null
          indexing_status: string
          jurisdiction: string | null
          metadata: NonNullable<Json>
          ontology_mappings: string[]
          organization_id: string
          owner_role: string | null
          review_cycle: string | null
          service_area_id: string | null
          source_method: string | null
          source_publisher: string | null
          source_url: string | null
          title: string
          updated_at: string
          version_label: string | null
        }
        SetofOptions: {
          from: "*"
          to: "knowledge_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_org_with_team_and_member: {
        Args: { org_name: string; product_name: string; user_id: string }
        Returns: {
          organization_id: string
          team_id: string
        }[]
      }
      create_org_with_team_and_member_clerk: {
        Args: { org_name: string; product_name: string; user_id: string }
        Returns: {
          organization_id: string
          team_id: string
        }[]
      }
      create_organization_safe: {
        Args: { org_name: string }
        Returns: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }[]
      }
      create_policy_pack: {
        Args: {
          p_description: string
          p_name: string
          p_pack_key: string
          p_service_area_id: string
          p_user_id: string
        }
        Returns: string
      }
      create_product_for_team: {
        Args: {
          p_category?: string
          p_description?: string
          p_gtm_hq_enabled?: boolean
          p_name: string
          p_owner_id?: string
          p_status?: string
          p_team_id: string
          p_type?: string
          p_user_id: string
        }
        Returns: {
          brand_logo_url: string | null
          brand_primary_hex: string | null
          brand_secondary_hex: string | null
          category: string | null
          created_at: string
          description: string | null
          gtm_hq_enabled: boolean
          id: string
          name: string
          owner_id: string | null
          portfolio_id: string | null
          status: string
          team_id: string | null
          type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_service_area: {
        Args: {
          p_channels?: string[]
          p_description?: string
          p_domain: string
          p_name: string
          p_organisation_label?: string
          p_organization_id: string
          p_slug: string
          p_user_id?: string
        }
        Returns: {
          accent: string | null
          channels: string[] | null
          connected_systems: string[] | null
          created_at: string
          created_by: string | null
          deployment_posture: string | null
          description: string | null
          domain: string
          domain_pack: string | null
          escalation_routes: string[] | null
          guidance: Json | null
          id: string
          name: string
          organisation_label: string | null
          organization_id: string
          outcome_metrics: string[] | null
          ready: boolean
          slug: string
          tenant_overlay: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_areas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_service_area_procedure: {
        Args: {
          p_intent?: string
          p_name: string
          p_organization_id: string
          p_service_area_id: string
          p_user_id?: string
        }
        Returns: {
          created_at: string
          discoverable: boolean
          evidence_kinds: string[] | null
          exclusion_examples: string[]
          featured: boolean
          icon_key: string | null
          id: string
          intent: string | null
          intent_examples: string[]
          owner_role: string | null
          policy_bindings: Json | null
          procedure_key: string
          resident_description: string | null
          resident_label: string | null
          service_area_id: string
          signals: Json | null
          sla_hours: number | null
          sort_order: number
          star_definition_id: string
          status: string
          supported_channels: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_area_procedures"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_service_case: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_case_type_id: string
          p_execution_id?: string
          p_idempotency_key: string
          p_initial_status?: string
          p_node_id?: string
          p_organization_id: string
          p_primary_location_id?: string
          p_primary_party_id?: string
          p_priority?: string
          p_properties: Json
          p_reference?: string
          p_service_area_id: string
          p_source_channel: string
          p_summary: string
          p_title: string
        }
        Returns: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_cases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_service_case_manual: {
        Args: {
          p_case_type_id: string
          p_idempotency_key?: string
          p_initial_status?: string
          p_priority: string
          p_properties: Json
          p_service_area_id: string
          p_summary: string
          p_title: string
          p_user_id: string
        }
        Returns: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_cases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_star_definition: {
        Args: {
          p_action_chain?: Json
          p_autonomy_level?: Database["public"]["Enums"]["star_autonomy_level"]
          p_canvas_data?: Json
          p_context_scope?: Json
          p_delivery_channels?: string[]
          p_description?: string
          p_direction?: Database["public"]["Enums"]["star_direction"]
          p_from_library_id?: string
          p_name: string
          p_organization_id: string
          p_product_id?: string
          p_trigger_config?: Json
          p_trigger_type?: Database["public"]["Enums"]["star_trigger_type"]
          p_user_id: string
        }
        Returns: {
          action_chain: Json | null
          autonomy_level: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk: boolean
          canvas_data: Json | null
          context_scope: Json | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          delivery_channels: string[] | null
          description: string | null
          direction: Database["public"]["Enums"]["star_direction"]
          enabled: boolean
          from_library_id: string | null
          id: string
          is_locked: boolean
          latest_version: number
          name: string
          next_run_at: string | null
          organization_id: string
          product_id: string | null
          trigger_config: Json | null
          trigger_type: Database["public"]["Enums"]["star_trigger_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "star_definitions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_team: {
        Args: { p_name: string; p_organization_id: string; p_user_id: string }
        Returns: string
      }
      create_team_member_safe: {
        Args: {
          role_param: string
          team_id_param: string
          user_id_param: string
        }
        Returns: {
          created_at: string
          id: string
          role: string
          team_id: string
          updated_at: string
          user_id: string
        }[]
      }
      create_team_safe: {
        Args: { org_id: string; team_name: string }
        Returns: {
          created_at: string
          id: string
          name: string
          organization_id: string
          updated_at: string
        }[]
      }
      create_website_source: {
        Args: {
          p_allowed_domains?: string[]
          p_crawl_depth?: number
          p_default_governance?: Json
          p_exclude_patterns?: string[]
          p_include_patterns?: string[]
          p_max_pages?: number
          p_name: string
          p_on_change?: string
          p_organization_id: string
          p_schedule?: string
          p_scope_type?: string
          p_service_area_id: string
          p_start_url: string
          p_user_id?: string
        }
        Returns: {
          allowed_domains: string[]
          crawl_depth: number
          created_at: string
          created_by: string | null
          default_governance: NonNullable<Json>
          exclude_patterns: string[]
          id: string
          include_patterns: string[]
          last_error: string | null
          last_success_at: string | null
          last_sync_at: string | null
          max_pages: number
          name: string
          next_sync_at: string | null
          on_change: string
          organization_id: string
          page_count: number
          schedule: string
          scope_type: string
          service_area_id: string | null
          start_url: string
          sync_status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "website_sources"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      debit_workspace_credits: {
        Args: {
          p_amount_usd: number
          p_note?: string
          p_organization_id: string
          p_source_execution_id?: string
        }
        Returns: {
          balance_usd: number
          created_at: string
          exhausted_at: string | null
          last_spend_at: string | null
          last_topup_at: string | null
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string | null
          low_threshold_usd: number
          organization_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      debug_auth_context: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_role_name: string
          current_user_id: string
          session_user_name: string
        }[]
      }
      debug_user_access: {
        Args: { user_id_param: string }
        Returns: {
          has_profile: boolean
          team_count: number
          team_names: string[]
        }[]
      }
      delete_autonomy_service: {
        Args: { p_service_id: string; p_user_id?: string }
        Returns: boolean
      }
      delete_autonomy_service_experience_requirement: {
        Args: { p_id: string; p_kind: string; p_user_id?: string }
        Returns: undefined
      }
      delete_case_type: {
        Args: { p_case_type_id: string; p_user_id?: string }
        Returns: boolean
      }
      delete_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_knowledge_source: {
        Args: { p_id: string; p_user_id?: string }
        Returns: undefined
      }
      delete_mission_element_with_rls: {
        Args: { p_element_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_persona_with_rls: {
        Args: { p_persona_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_policy_pack: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_policy_pack_control: {
        Args: { p_control_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_scim_group_role_mapping: {
        Args: { p_id: string; p_user_id: string }
        Returns: boolean
      }
      delete_service_area_procedure: {
        Args: { p_procedure_id: string; p_user_id?: string }
        Returns: undefined
      }
      delete_siem_config: {
        Args: { p_id: string; p_user_id: string }
        Returns: boolean
      }
      delete_star_definition: {
        Args: { p_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_team: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: boolean
      }
      ensure_case_review_task_for_execution: {
        Args: { p_execution_id: string }
        Returns: {
          assigned_team_id: string | null
          assigned_user_id: string | null
          case_id: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          decision_contract: NonNullable<Json>
          description: string
          due_at: string | null
          escalation_at: string | null
          evidence_context: NonNullable<Json>
          execution_id: string | null
          id: string
          node_execution_id: string | null
          node_id: string | null
          organization_id: string
          outcome_key: string | null
          policy_context: NonNullable<Json>
          rationale: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "case_tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_service_area_policy_pack: {
        Args: {
          p_organization_id: string
          p_service_area_id: string
          p_user_id?: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          effective_from: string | null
          effective_to: string | null
          id: string
          is_active: boolean
          jurisdiction: string | null
          name: string
          organization_id: string
          owner_role: string | null
          pack_key: string
          service_area_id: string
          status: string
          updated_at: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "policy_packs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_workspace_credits: {
        Args: { p_organization_id: string }
        Returns: {
          balance_usd: number
          created_at: string
          exhausted_at: string | null
          last_spend_at: string | null
          last_topup_at: string | null
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string | null
          low_threshold_usd: number
          organization_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_workspace_for_user_clerk: {
        Args: { org_name: string; product_name: string; user_id: string }
        Returns: {
          organization_id: string
          portfolio_id: string
          product_id: string
          team_id: string
        }[]
      }
      expire_pending_agent_approvals: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fail_autonomy_service_design: {
        Args: { p_error_message: string; p_run_id: string }
        Returns: undefined
      }
      get_active_policy_decision_model: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          approved_at: string
          decision_model_id: string
          model: Json
          model_hash: string
          model_key: string
          model_name: string
          model_version: number
          pack_key: string
          pack_name: string
          pack_version: number
          policy_pack_id: string
          schema_version: string
          validation_report: Json
        }[]
      }
      get_active_policy_pack: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          approved_at: string
          authority_level: number
          binding_status: string
          document_id: string
          document_title: string
          document_type: string
          name: string
          pack_id: string
          pack_key: string
          precedence: number
          purpose: string
          source_url: string
          version: number
        }[]
      }
      get_active_positioning_canvas: {
        Args: { p_product_id: string; p_user_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          description: string | null
          id: string
          name: string | null
          product_id: string
          status: Database["public"]["Enums"]["positioning_status"]
          updated_at: string
          updated_by: string | null
          version: number
        }[]
        SetofOptions: {
          from: "*"
          to: "positioning_canvas_versions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_autonomy_service_builder_context: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: Json
      }
      get_autonomy_service_experience_design: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: Json
      }
      get_billing_summary:
        | { Args: { p_organization_id: string }; Returns: Json }
        | {
            Args: { p_organization_id: string; p_user_id: string }
            Returns: Json
          }
      get_canny_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_case_type_change_impact:
        | { Args: { p_version_id: string }; Returns: Json }
        | { Args: { p_actor_id?: string; p_version_id: string }; Returns: Json }
      get_case_workspace_bundle: {
        Args: { p_case_id: string; p_user_id?: string }
        Returns: Json
      }
      get_current_clerk_user_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_execution_canvas_for_user: {
        Args: { p_execution_id: string; p_user_id: string }
        Returns: {
          canvas_data: Json
          star_id: string
        }[]
      }
      get_heygen_org_settings: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          allowed_avatar_ids: string[]
          created_at: string
          default_avatar_id: string | null
          default_locale: string
          id: string
          organization_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "heygen_org_settings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_hubspot_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_integrations_for_product: {
        Args: { p_product_id: string; p_user_id: string }
        Returns: {
          access_token: string | null
          account_name: string | null
          connection_data: Json | null
          created_at: string
          expires_at: string | null
          id: string
          integration_type: string
          last_synced_at: string | null
          metadata_json: Json | null
          oauth_access_token_enc: string | null
          oauth_refresh_token_enc: string | null
          portal_id: string | null
          product_id: string
          refresh_token: string | null
          scopes: string[] | null
          token_expires_at: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "integrations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_jira_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_launch_by_id: {
        Args: { p_launch_id: string; p_user_id: string }
        Returns: {
          created_at: string
          description: string | null
          id: string
          launch_date: string | null
          launch_owner_id: string | null
          metadata: Json | null
          name: string
          product_id: string
          source_id: string | null
          source_system: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "launches"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_launches_by_product: {
        Args: { p_product_id: string; p_user_id: string }
        Returns: {
          created_at: string
          description: string
          id: string
          launch_date: string
          launch_owner_id: string
          metadata: Json
          name: string
          product_id: string
          source_id: string
          source_system: string
          status: string
          updated_at: string
        }[]
      }
      get_lightfield_record_counts: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          accounts: number
          contacts: number
          meetings: number
          notes: number
          opportunities: number
          tasks: number
          transcripts: number
        }[]
      }
      get_lightfield_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          integration_id: string
          records_created: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string
          status: string
          sync_run_id: string | null
          sync_source: string
          sync_type: string
        }[]
        SetofOptions: {
          from: "*"
          to: "lightfield_sync_logs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_linear_issues_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          assignee_email: string | null
          assignee_name: string | null
          created_at: string | null
          creator_name: string | null
          cycle_id: string | null
          description: string | null
          due_date: string | null
          estimate: number | null
          id: string
          integration_id: string
          labels: string[] | null
          linear_created_at: string | null
          linear_id: string
          linear_updated_at: string | null
          number: number
          priority: number | null
          project_id: string | null
          release_id: string | null
          state_type: string | null
          status: string | null
          team_id: string | null
          title: string
          updated_at: string | null
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "linear_issues"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_linear_projects_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string | null
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          linear_id: string
          name: string
          start_date: string | null
          status: string | null
          target_date: string | null
          team_id: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "linear_projects"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_linear_releases_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          linear_id: string
          name: string
          number: number | null
          progress: number | null
          project_id: string | null
          released_at: string | null
          start_date: string | null
          status: string | null
          target_date: string | null
          team_id: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "linear_releases"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_linear_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_linear_teams_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          key: string
          linear_id: string
          name: string
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "linear_teams"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_mission_data_for_product: {
        Args: { p_product_id: string; p_user_id: string }
        Returns: Json
      }
      get_node_executions_for_user: {
        Args: { p_execution_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          input_snapshot: Json
          node_id: string
          node_type: string
          output_snapshot: Json
          parent_node_id: string
          started_at: string
          status: string
        }[]
      }
      get_personas_for_product: {
        Args: { p_product_id: string; p_user_id: string }
        Returns: {
          buyer_type: string | null
          company_size: string | null
          created_at: string
          description: string | null
          experience_years: number | null
          goals: string[] | null
          id: string
          image_url: string | null
          industry: string | null
          name: string
          pain_points: string[] | null
          preferred_channels: string[] | null
          product_id: string
          responsibilities: string[] | null
          role_title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "personas"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_pipedrive_object_counts: {
        Args: { p_integration_id: string }
        Returns: {
          activities: number
          deals: number
          files: number
          leads: number
          notes: number
          organizations: number
          persons: number
          pipelines: number
          products: number
          stages: number
        }[]
      }
      get_pipedrive_pipelines: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          active: boolean
          name: string
          order_nr: number
          pipedrive_pipeline_id: string
        }[]
      }
      get_pipedrive_stages: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          deal_probability: number
          name: string
          order_nr: number
          pipedrive_pipeline_id: string
          pipedrive_stage_id: string
        }[]
      }
      get_pipedrive_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_pipedrive_webhook_events: {
        Args: { p_integration_id: string; p_limit?: number }
        Returns: {
          event_action: string | null
          event_object: string | null
          event_payload: Json | null
          id: string
          integration_id: string
          object_id: string | null
          pipedrive_webhook_id: string | null
          processed: boolean
          processing_error: string | null
          received_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pipedrive_webhook_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_pipedrive_webhook_subscriptions: {
        Args: { p_integration_id: string }
        Returns: {
          created_at: string
          event_action: string
          event_object: string
          http_auth_user: string | null
          id: string
          integration_id: string
          is_active: boolean
          last_delivery_at: string | null
          last_delivery_status: string | null
          last_error_message: string | null
          pipedrive_webhook_id: string
          raw: Json | null
          subscription_url: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pipedrive_webhooks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_policy_pack_analysis: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: Json
      }
      get_procedure_experience_context: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: Json
      }
      get_procedure_resident_experience: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: Json
      }
      get_procedure_resident_experience_editor: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: Json
      }
      get_procedure_service_experience_design: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: Json
      }
      get_prodpad_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_product_integrations: {
        Args: { p_product_id: string; p_types: string[]; p_user_id: string }
        Returns: {
          access_token: string | null
          account_name: string | null
          connection_data: Json | null
          created_at: string
          expires_at: string | null
          id: string
          integration_type: string
          last_synced_at: string | null
          metadata_json: Json | null
          oauth_access_token_enc: string | null
          oauth_refresh_token_enc: string | null
          portal_id: string | null
          product_id: string
          refresh_token: string | null
          scopes: string[] | null
          token_expires_at: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "integrations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_productboard_components_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string | null
          description: string | null
          hierarchy_level: number | null
          id: string
          integration_id: string
          name: string
          parent_id: string | null
          productboard_id: string
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "productboard_components"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_productboard_features_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          component_id: string | null
          created_at: string | null
          custom_fields: Json | null
          description: string | null
          effort: string | null
          feature_type: string | null
          id: string
          integration_id: string
          name: string
          owner_email: string | null
          owner_name: string | null
          parent_feature_id: string | null
          priority: number | null
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          release_id: string | null
          score: number | null
          status: string | null
          tags: Json | null
          timeframe_end: string | null
          timeframe_start: string | null
          updated_at: string | null
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "productboard_features"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_productboard_initiatives: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string
          description: string
          id: string
          integration_id: string
          name: string
          objective_ids: Json
          owner_email: string
          productboard_created_at: string
          productboard_id: string
          productboard_updated_at: string
          status: string
          timeframe_end: string
          timeframe_granularity: string
          timeframe_start: string
          updated_at: string
          url: string
        }[]
      }
      get_productboard_notes: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          company_id: string
          content: string
          created_at: string
          feature_id: string
          id: string
          integration_id: string
          productboard_created_at: string
          productboard_id: string
          productboard_updated_at: string
          sentiment: string
          source_origin: string
          tags: Json
          title: string
          updated_at: string
          url: string
          user_email: string
        }[]
      }
      get_productboard_objectives: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string
          description: string
          id: string
          integration_id: string
          name: string
          owner_email: string
          owner_name: string
          parent_objective_id: string
          productboard_created_at: string
          productboard_id: string
          productboard_updated_at: string
          progress: number
          status: string
          timeframe_end: string
          timeframe_start: string
          updated_at: string
          url: string
        }[]
      }
      get_productboard_releases_for_integration: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          created_at: string | null
          description: string | null
          id: string
          integration_id: string
          name: string
          productboard_created_at: string | null
          productboard_id: string
          productboard_updated_at: string | null
          release_date: string | null
          shipped_at: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "productboard_releases"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_productboard_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_real_actor_user_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_resident_experience_change_impact: {
        Args: { p_procedure_id: string; p_user_id: string }
        Returns: Json
      }
      get_resident_journey_performance: {
        Args: {
          p_days?: number
          p_procedure_key: string
          p_service_area_id: string
        }
        Returns: Json
      }
      get_sendgrid_senders: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          from_email: string
          from_name: string
          id: string
          integration_id: string
          sender_type: string
          sendgrid_sender_id: string
          verified: boolean
        }[]
      }
      get_sendgrid_sync_logs: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          completed_at: string
          error_message: string
          id: string
          integration_id: string
          records_created: number
          records_processed: number
          records_updated: number
          started_at: string
          status: string
          sync_source: string
          sync_type: string
        }[]
      }
      get_sendgrid_templates: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          active_version_id: string
          active_version_subject: string
          generation: string
          id: string
          integration_id: string
          name: string
          sendgrid_template_id: string
          updated_at: string
          updated_at_remote: string
          variables: string[]
        }[]
      }
      get_service_case_bundle: { Args: { p_case_id: string }; Returns: Json }
      get_siem_config_secret: { Args: { p_id: string }; Returns: string }
      get_sso_connection: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          acs_url: string
          clerk_connection_id: string
          created_at: string
          disabled_at: string
          enforce_sso: boolean
          has_scim_token: boolean
          id: string
          issuer: string
          label: string
          metadata_url: string
          protocol: Database["public"]["Enums"]["sso_protocol"]
          scim_token_prefix: string
          updated_at: string
        }[]
      }
      get_star_definitions_for_org: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: {
          action_chain: Json | null
          autonomy_level: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk: boolean
          canvas_data: Json | null
          context_scope: Json | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          delivery_channels: string[] | null
          description: string | null
          direction: Database["public"]["Enums"]["star_direction"]
          enabled: boolean
          from_library_id: string | null
          id: string
          is_locked: boolean
          latest_version: number
          name: string
          next_run_at: string | null
          organization_id: string
          product_id: string | null
          trigger_config: Json | null
          trigger_type: Database["public"]["Enums"]["star_trigger_type"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "star_definitions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_star_executions_for_user: {
        Args: { p_star_id?: string; p_user_id: string }
        Returns: {
          approval_decision: string
          approved_by: string
          awaiting_async_node: string
          completed_at: string
          created_at: string
          credits_used: number
          id: string
          outputs: Json
          rejection_reason: string
          star_direction: string
          star_id: string
          star_name: string
          started_at: string
          status: string
          total_cost_usd: number
          trigger_payload: Json
          trigger_type: string
        }[]
      }
      get_user_roles: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: Json
      }
      get_user_team_ids: { Args: { p_user_id: string }; Returns: string[] }
      get_workspace_credits_status: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          balance_usd: number
          exhausted_at: string
          last_spend_at: string
          last_topup_at: string
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string
          low_threshold_usd: number
          state: string
        }[]
      }
      get_workspace_extras: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: Json
      }
      get_xflow_execution_for_user: {
        Args: { p_execution_id: string; p_user_id: string }
        Returns: Json
      }
      has_permission: {
        Args: {
          p_organization_id: string
          p_permission_key: string
          p_team_id?: string
          p_user_id: string
        }
        Returns: boolean
      }
      increment_execution_credits: {
        Args: { p_credits: number; p_execution_id: string }
        Returns: undefined
      }
      insert_mission_element_with_link: {
        Args: {
          p_activity_type?: string
          p_cost?: number
          p_current_value?: number
          p_date_established?: string
          p_description?: string
          p_due_date?: string
          p_element_type: string
          p_event_date?: string
          p_event_type?: string
          p_owner_id?: string
          p_parent_element_id?: string
          p_product_id: string
          p_progress_percentage?: number
          p_status?: string
          p_target_audience?: string
          p_target_metric?: string
          p_target_value?: number
          p_title: string
          p_user_id: string
        }
        Returns: {
          activity_type: string | null
          blockers: string[] | null
          cost: number | null
          created_at: string
          current_value: number | null
          date_established: string | null
          dependencies: string[] | null
          description: string | null
          due_date: string | null
          element_type: string
          event_date: string | null
          event_type: string | null
          id: string
          linear_project_id: string | null
          linear_synced_at: string | null
          metadata: Json | null
          owner_id: string | null
          prep_sessions: Json | null
          product_id: string
          progress_percentage: number | null
          status: string | null
          target_audience: string | null
          target_metric: string | null
          target_value: number | null
          team_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "mission_elements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      insert_persona_with_rls: {
        Args: {
          p_buyer_type?: string
          p_company_size?: string
          p_description?: string
          p_experience_years?: number
          p_goals?: string[]
          p_image_url?: string
          p_industry?: string
          p_name: string
          p_pain_points?: string[]
          p_preferred_channels?: string[]
          p_product_id: string
          p_responsibilities?: string[]
          p_role_title: string
          p_user_id: string
        }
        Returns: {
          buyer_type: string | null
          company_size: string | null
          created_at: string
          description: string | null
          experience_years: number | null
          goals: string[] | null
          id: string
          image_url: string | null
          industry: string | null
          name: string
          pain_points: string[] | null
          preferred_channels: string[] | null
          product_id: string
          responsibilities: string[] | null
          role_title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "personas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      insert_value_proposition_with_rls: {
        Args: {
          p_customer_gains?: string[]
          p_customer_pains?: string[]
          p_description?: string
          p_gain_creators?: string[]
          p_name: string
          p_pain_relievers?: string[]
          p_product_features?: string[]
          p_product_id: string
          p_tagline?: string
          p_user_id: string
        }
        Returns: {
          created_at: string
          customer_gains: string[] | null
          customer_pains: string[] | null
          description: string | null
          gain_creators: string[] | null
          id: string
          name: string
          pain_relievers: string[] | null
          product_features: string[] | null
          product_id: string
          tagline: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "value_propositions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      inspect_rate_limit_buckets: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          capacity: number
          key: string
          last_consumed_at: string
          last_refill_at: string
          subject_id: string
          tokens: number
        }[]
      }
      is_autonomy_service_member: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: boolean
      }
      is_current_user_org_member: {
        Args: { p_organization_id: string }
        Returns: boolean
      }
      is_service_role_request: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      link_autonomy_service_source: {
        Args: {
          p_applicability?: string
          p_knowledge_document_id: string
          p_service_id: string
          p_user_id?: string
        }
        Returns: undefined
      }
      link_case_conversation: {
        Args: {
          p_case_id: string
          p_relationship?: string
          p_session_id: string
          p_task_id?: string
        }
        Returns: {
          case_id: string
          created_at: string
          id: string
          relationship: string
          session_id: string
          task_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "case_conversation_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      link_service_case_execution: {
        Args: {
          p_case_id: string
          p_execution_id: string
          p_relationship?: string
        }
        Returns: {
          case_id: string
          created_at: string
          execution_id: string
          id: string
          relationship: string
        }
        SetofOptions: {
          from: "*"
          to: "case_execution_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      list_api_keys: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          label: string
          last_used_at: string
          last_used_ip: string
          prefix: string
          revoked_at: string
          scopes: string[]
          state: string
        }[]
      }
      list_autonomy_service_releases: {
        Args: { p_service_id: string; p_user_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }[]
        SetofOptions: {
          from: "*"
          to: "autonomy_service_releases"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_autonomy_services: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          audience: string
          channels: string[]
          created_at: string
          created_by: string
          description: string
          id: string
          name: string
          organization_id: string
          outcome: string
          owner_role: string
          procedures: Json
          readiness: Json
          service_area_id: string
          setup_state: Json
          slug: string
          source_count: number
          status: string
          system_count: number
          unresolved_decision_count: number
          updated_at: string
          updated_by: string
        }[]
      }
      list_case_types: {
        Args: { p_service_area_id: string; p_user_id?: string }
        Returns: {
          case_count: number
          case_type_key: string
          created_at: string
          description: string
          id: string
          is_enabled: boolean
          name: string
          organization_id: string
          service_area_id: string
          updated_at: string
          versions: Json
        }[]
      }
      list_impersonation_grants: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          created_at: string
          expires_at: string
          granted_by: string
          id: string
          reason: string
          revoked_at: string
          revoked_by: string
          state: string
          support_agent_email: string
        }[]
      }
      list_knowledge_sources: {
        Args: {
          p_organization_id: string
          p_service_area_id: string
          p_user_id: string
        }
        Returns: {
          authority_level: number
          binding_status: string
          checksum: string | null
          chunk_count: number
          citation_behaviour: string
          content_type: string | null
          created_at: string
          created_by: string | null
          document_key: string
          document_type: string
          effective_from: string | null
          effective_to: string | null
          error_message: string | null
          id: string
          indexed_at: string | null
          indexing_status: string
          jurisdiction: string | null
          metadata: NonNullable<Json>
          ontology_mappings: string[]
          organization_id: string
          owner_role: string | null
          review_cycle: string | null
          service_area_id: string | null
          source_method: string | null
          source_publisher: string | null
          source_url: string | null
          title: string
          updated_at: string
          version_label: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "knowledge_documents"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_policy_gate_decisions: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          decision_key: string
          source: string
        }[]
      }
      list_policy_pack_controls: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: {
          approved_at: string
          approved_by: string
          conditions: Json
          control_key: string
          created_at: string
          created_by: string
          effective_from: string
          effective_to: string
          id: string
          on_violation: string
          origin: string
          owner_role: string
          policy_pack_id: string
          rationale: string
          required_facts: string[]
          result: Json
          severity: string
          source_refs: Json
          statement: string
          statement_type: string
          status: string
          target_decisions: string[]
          updated_at: string
        }[]
      }
      list_policy_pack_documents: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: {
          authority_level: number
          binding_id: string
          binding_status: string
          chunk_count: number
          document_id: string
          document_type: string
          indexing_status: string
          precedence: number
          purpose: string
          source_url: string
          title: string
        }[]
      }
      list_policy_packs: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          approved_at: string
          approved_by: string
          created_at: string
          created_by: string
          description: string
          document_count: number
          effective_from: string
          effective_to: string
          id: string
          is_active: boolean
          jurisdiction: string
          name: string
          organization_id: string
          owner_role: string
          pack_key: string
          service_area_id: string
          status: string
          updated_at: string
          version: number
        }[]
      }
      list_preview_resident_capabilities: {
        Args: {
          p_channel: string
          p_procedure_id: string
          p_release_id: string
          p_service_area_id: string
          p_service_id: string
          p_user_id: string
        }
        Returns: {
          contract_id: string
          contract_version: number
          featured: boolean
          icon_key: string
          intent_examples: string[]
          procedure_key: string
          resident_description: string
          resident_label: string
          sort_order: number
          star_definition: Json
          supported_channels: string[]
        }[]
      }
      list_procedure_authoring_profiles: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          procedure_id: string
          relationship: string
          service_id: string
          service_name: string
          trigger_config: Json
          trigger_type: string
        }[]
      }
      list_products_for_user: { Args: { p_user_id: string }; Returns: Json }
      list_public_sector_connector_connections: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          connected_by: string | null
          connection_data: NonNullable<Json>
          connection_name: string
          connector_id: string
          created_at: string
          environment: string
          id: string
          is_default: boolean
          last_error: string | null
          last_validated_at: string | null
          organization_id: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "public_sector_connector_connections"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_public_sector_integrations: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          account_name: string | null
          connected_by: string | null
          connection_data: NonNullable<Json>
          created_at: string
          id: string
          integration_type: string
          last_validated_at: string | null
          organization_id: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "public_sector_integrations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_published_case_types_for_service: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          case_type_id: string
          case_type_key: string
          case_type_version_id: string
          description: string
          name: string
          schema: Json
          schema_hash: string
          status_model: Json
          version: number
        }[]
      }
      list_rate_limit_policies: {
        Args: Record<PropertyKey, never>
        Returns: {
          capacity: number
          description: string
          key: string
          refill_per_minute: number
          scope: Database["public"]["Enums"]["rate_limit_scope"]
        }[]
      }
      list_runnable_resident_capabilities: {
        Args: {
          p_channel: string
          p_service_area_id: string
          p_user_id: string
        }
        Returns: {
          contract_id: string
          contract_version: number
          featured: boolean
          icon_key: string
          intent_examples: string[]
          procedure_key: string
          resident_description: string
          resident_label: string
          sort_order: number
          star_definition: Json
          supported_channels: string[]
        }[]
      }
      list_scim_group_role_mappings: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          created_at: string
          id: string
          scim_group_id: string
          scim_group_name: string
          team_id: string
          team_role: Database["public"]["Enums"]["team_role"]
          workspace_role: Database["public"]["Enums"]["workspace_role"]
        }[]
      }
      list_scim_groups: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          display_name: string
          external_id: string
          id: string
          member_count: number
          updated_at: string
        }[]
      }
      list_service_area_executions_for_user: {
        Args: { p_limit?: number; p_service_area_id: string; p_user_id: string }
        Returns: {
          case_reference: string
          case_title: string
          completed_at: string
          created_at: string
          id: string
          primary_case_id: string
          procedure_version: string
          star_id: string
          star_name: string
          started_at: string
          status: string
        }[]
      }
      list_service_area_procedure_counts: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          service_area_id: string
          status: string
        }[]
      }
      list_service_area_procedures: {
        Args: { p_service_area_id: string; p_user_id: string }
        Returns: {
          created_at: string
          evidence_kinds: string[]
          id: string
          intent: string
          owner_role: string
          policy_bindings: Json
          procedure_key: string
          service_area_id: string
          signals: Json
          sla_hours: number
          star_definition_id: string
          star_definitions: Json
          status: string
          updated_at: string
        }[]
      }
      list_service_areas: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          accent: string | null
          channels: string[] | null
          connected_systems: string[] | null
          created_at: string
          created_by: string | null
          deployment_posture: string | null
          description: string | null
          domain: string
          domain_pack: string | null
          escalation_routes: string[] | null
          guidance: Json | null
          id: string
          name: string
          organisation_label: string | null
          organization_id: string
          outcome_metrics: string[] | null
          ready: boolean
          slug: string
          tenant_overlay: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "service_areas"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_service_cases: {
        Args: { p_service_area_id: string; p_user_id?: string }
        Returns: Json
      }
      list_siem_configs: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          created_at: string
          created_by: string
          endpoint_url: string
          event_filter: string[]
          failure_count: number
          format: Database["public"]["Enums"]["siem_format"]
          id: string
          is_active: boolean
          label: string
          last_error: string
          last_failure_at: string
          last_success_at: string
          updated_at: string
        }[]
      }
      list_team_members: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          email: string
          joined_at: string
          role: Database["public"]["Enums"]["team_role"]
          user_id: string
        }[]
      }
      list_workspace_credit_ledger: {
        Args: { p_limit?: number; p_organization_id: string; p_user_id: string }
        Returns: {
          actor_user_id: string
          amount_usd: number
          balance_after_usd: number
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["credit_ledger_kind"]
          note: string
          source_execution_id: string
        }[]
      }
      log_audit_event:
        | {
            Args: {
              p_action: string
              p_metadata?: Json
              p_resource_id?: string
              p_resource_type?: string
            }
            Returns: string
          }
        | {
            Args: {
              p_action: string
              p_actor_user_id: string
              p_metadata?: Json
              p_resource_id?: string
              p_resource_type?: string
            }
            Returns: string
          }
      match_chat_cache: {
        Args: {
          p_organization_id: string
          p_query_embedding: string
          p_threshold?: number
        }
        Returns: {
          id: string
          model_used: string
          query_text: string
          response_text: string
          similarity: number
        }[]
      }
      match_internal_knowledge:
        | {
            Args: {
              p_match_count?: number
              p_organization_id: string
              p_product_id?: string
              p_query_embedding: string
            }
            Returns: {
              content: string
              document_id: string
              id: string
              similarity: number
              source: string
              title: string
              uri: string
            }[]
          }
        | {
            Args: {
              p_match_count?: number
              p_organization_id: string
              p_product_id?: string
              p_query_embedding: string
              p_service_area_id?: string
            }
            Returns: {
              content: string
              document_id: string
              id: string
              similarity: number
              source: string
              title: string
              uri: string
            }[]
          }
      nack_siem_outbox: {
        Args: { p_error: string; p_id: string; p_token: string }
        Returns: boolean
      }
      next_pptx_template_version: {
        Args: { p_template_id: string }
        Returns: number
      }
      next_service_case_reference: {
        Args: { p_case_type_key: string }
        Returns: string
      }
      pptx_archive_template: {
        Args: { p_template_id: string; p_user_id: string }
        Returns: boolean
      }
      pptx_get_template_profile: {
        Args: { p_template_version_id: string; p_user_id: string }
        Returns: {
          created_at: string
          error: string | null
          id: string
          profile_json: NonNullable<Json>
          profiled_at: string | null
          profiler_version: string
          status: string
          template_version_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pptx_template_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pptx_list_generations: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_organization_id: string
          p_user_id: string
        }
        Returns: {
          anthropic_tokens_in: number | null
          anthropic_tokens_out: number | null
          content_brief: Json | null
          created_at: string
          deck_plan: Json | null
          deck_type: string | null
          error: string | null
          generation_ms: number | null
          id: string
          input_payload: NonNullable<Json>
          map_tokens_in: number | null
          map_tokens_out: number | null
          narrative_plan: Json | null
          organization_id: string
          output_storage_path: string | null
          pipeline_version: string | null
          plan_tokens_in: number | null
          plan_tokens_out: number | null
          prompt: string
          qa_defect_report: Json | null
          qa_iterations: number | null
          qa_status: string | null
          slide_count: number | null
          slide_manifest: Json | null
          source_node_ids: string[] | null
          star_execution_id: string | null
          status: string
          template_version_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pptx_generations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pptx_list_layout_classifications: {
        Args: { p_template_version_id: string; p_user_id: string }
        Returns: {
          archetype: string | null
          avoid_when: string[] | null
          created_at: string
          exclude_reason: string | null
          excluded: boolean
          fit_scores: Json | null
          friendly_label: string | null
          id: string
          layout_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          template_version_id: string
          updated_at: string
          use_when: string[] | null
        }[]
        SetofOptions: {
          from: "*"
          to: "pptx_layout_classifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pptx_list_layout_hints: {
        Args: { p_template_version_id: string; p_user_id: string }
        Returns: {
          created_at: string
          display_label: string | null
          id: string
          layout_id: string
          template_version_id: string
          updated_at: string
          usage_hint: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "pptx_layout_hints"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pptx_list_template_versions: {
        Args: { p_template_ids: string[]; p_user_id: string }
        Returns: {
          file_size_bytes: number
          id: string
          parsed_metadata: NonNullable<Json>
          storage_path: string
          template_id: string
          uploaded_at: string
          uploaded_by: string
          version_number: number
        }[]
        SetofOptions: {
          from: "*"
          to: "pptx_template_versions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      pptx_list_templates: {
        Args: {
          p_include_archived?: boolean
          p_organization_id: string
          p_user_id: string
        }
        Returns: Json[]
      }
      pptx_upsert_layout_classification: {
        Args: {
          p_archetype?: string
          p_avoid_when?: string[]
          p_exclude_reason?: string
          p_excluded?: boolean
          p_fit_scores?: Json
          p_friendly_label?: string
          p_layout_id: string
          p_template_version_id: string
          p_use_when?: string[]
          p_user_id: string
        }
        Returns: {
          archetype: string | null
          avoid_when: string[] | null
          created_at: string
          exclude_reason: string | null
          excluded: boolean
          fit_scores: Json | null
          friendly_label: string | null
          id: string
          layout_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          template_version_id: string
          updated_at: string
          use_when: string[] | null
        }
        SetofOptions: {
          from: "*"
          to: "pptx_layout_classifications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pptx_upsert_layout_hint: {
        Args: {
          p_display_label: string
          p_layout_id: string
          p_template_version_id: string
          p_usage_hint: string
          p_user_id: string
        }
        Returns: {
          created_at: string
          display_label: string | null
          id: string
          layout_id: string
          template_version_id: string
          updated_at: string
          usage_hint: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pptx_layout_hints"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      preflight_check_workspace_credits: {
        Args: { p_estimated_cost?: number; p_organization_id: string }
        Returns: {
          allowed: boolean
          balance_usd: number
          message: string
          state: string
        }[]
      }
      prepare_autonomy_service_preview: {
        Args: {
          p_release_name?: string
          p_service_id: string
          p_user_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      prepare_autonomy_service_release: {
        Args: {
          p_release_name?: string
          p_service_id: string
          p_user_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      procedure_capability_cycle_exists: {
        Args: { p_parent_agent_run_id: string; p_star_definition_id: string }
        Returns: boolean
      }
      publish_autonomy_service_access_policies: {
        Args: { p_service_id: string; p_user_id?: string }
        Returns: Json
      }
      publish_autonomy_service_preview: {
        Args: { p_release_id: string; p_user_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_autonomy_service_release: {
        Args: { p_release_id: string; p_user_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          manifest: NonNullable<Json>
          manifest_hash: string
          organization_id: string
          published_at: string | null
          published_by: string | null
          release_name: string
          scenario_summary: NonNullable<Json>
          service_area_id: string
          service_id: string
          status: string
          updated_at: string
          updated_by: string | null
          validation_report: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_case_type_version: {
        Args: { p_actor_id?: string; p_version_id: string }
        Returns: {
          case_type_id: string
          created_at: string
          id: string
          layout: NonNullable<Json>
          permissions: NonNullable<Json>
          published_at: string | null
          published_by: string | null
          schema: NonNullable<Json>
          schema_hash: string | null
          sla_model: NonNullable<Json>
          status: string
          status_model: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "case_type_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      publish_policy_pack: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: undefined
      }
      publish_policy_pack_runtime: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: Json
      }
      publish_procedure_resident_experience: {
        Args: {
          p_contract: Json
          p_discoverable: boolean
          p_exclusion_examples: string[]
          p_featured: boolean
          p_intent_examples: string[]
          p_procedure_id: string
          p_resident_description: string
          p_resident_label: string
          p_sort_order: number
          p_supported_channels: string[]
          p_user_id: string
        }
        Returns: Json
      }
      publish_procedure_resident_experience_v2: {
        Args: { p_draft_id: string; p_user_id: string }
        Returns: Json
      }
      publish_star_version: {
        Args: {
          p_action_chain: Json
          p_canvas_data: Json
          p_changelog: string
          p_content_hash: string
          p_description: string
          p_is_autosave: boolean
          p_name: string
          p_published_by: string
          p_star_id: string
        }
        Returns: {
          action_chain_snapshot: Json | null
          canvas_data: NonNullable<Json>
          changelog: string | null
          content_hash: string | null
          description_snapshot: string | null
          id: string
          is_autosave: boolean
          is_locked: boolean
          name_snapshot: string | null
          published_at: string
          published_by: string | null
          star_definition_id: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "star_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reassign_user_assets_in_org: {
        Args: {
          p_new_owner_id: string
          p_organization_id: string
          p_user_id: string
        }
        Returns: Json
      }
      record_chat_cache_hit: { Args: { p_id: string }; Returns: undefined }
      refresh_product_context_view: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reject_policy_control_proposal: {
        Args: { p_proposal_id: string; p_reason?: string; p_user_id: string }
        Returns: undefined
      }
      remove_autonomy_service_system: {
        Args: {
          p_connector_id: string
          p_service_id: string
          p_user_id?: string
        }
        Returns: undefined
      }
      remove_policy_pack_document: {
        Args: {
          p_knowledge_document_id: string
          p_policy_pack_id: string
          p_user_id: string
        }
        Returns: undefined
      }
      rename_team: {
        Args: { p_name: string; p_team_id: string; p_user_id: string }
        Returns: boolean
      }
      resident_review_before_submit_enabled: {
        Args: { p_review: Json }
        Returns: boolean
      }
      resolve_autonomy_service_decision: {
        Args: {
          p_decision_id: string
          p_resolution: Json
          p_status?: string
          p_user_id?: string
        }
        Returns: {
          confidence: number | null
          created_at: string
          decision_class: string
          decision_key: string
          id: string
          label: string
          owner_role: string
          question: string
          rationale: string
          recommendation: NonNullable<Json>
          resolution: Json | null
          service_id: string
          source_refs: NonNullable<Json>
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resolve_lightfield_option_labels: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: {
          field_key: string
          object_type: string
          rows_resolved: number
        }[]
      }
      resolve_node_tier: {
        Args: { p_node_data: Json; p_node_type: string }
        Returns: {
          node_key: string
          tier: string
        }[]
      }
      retire_policy_pack: {
        Args: { p_policy_pack_id: string; p_user_id: string }
        Returns: undefined
      }
      revoke_api_key: {
        Args: { p_id: string; p_user_id: string }
        Returns: boolean
      }
      revoke_impersonation_grant: {
        Args: { p_grant_id: string; p_user_id: string }
        Returns: boolean
      }
      save_case_type_draft:
        | {
            Args: {
              p_layout: Json
              p_mark_for_review?: boolean
              p_permissions: Json
              p_schema: Json
              p_sla_model: Json
              p_status_model: Json
              p_version_id: string
            }
            Returns: {
              case_type_id: string
              created_at: string
              id: string
              layout: NonNullable<Json>
              permissions: NonNullable<Json>
              published_at: string | null
              published_by: string | null
              schema: NonNullable<Json>
              schema_hash: string | null
              sla_model: NonNullable<Json>
              status: string
              status_model: NonNullable<Json>
              version: number
            }
            SetofOptions: {
              from: "*"
              to: "case_type_versions"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_actor_id?: string
              p_layout: Json
              p_mark_for_review?: boolean
              p_permissions: Json
              p_schema: Json
              p_sla_model: Json
              p_status_model: Json
              p_version_id: string
            }
            Returns: {
              case_type_id: string
              created_at: string
              id: string
              layout: NonNullable<Json>
              permissions: NonNullable<Json>
              published_at: string | null
              published_by: string | null
              schema: NonNullable<Json>
              schema_hash: string | null
              sla_model: NonNullable<Json>
              status: string
              status_model: NonNullable<Json>
              version: number
            }
            SetofOptions: {
              from: "*"
              to: "case_type_versions"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      save_policy_pack_control: {
        Args: {
          p_conditions?: Json
          p_control_id?: string
          p_control_key?: string
          p_effective_from?: string
          p_effective_to?: string
          p_on_violation?: string
          p_owner_role?: string
          p_policy_pack_id: string
          p_rationale?: string
          p_required_facts?: string[]
          p_result?: Json
          p_severity?: string
          p_source_refs?: Json
          p_statement?: string
          p_statement_type?: string
          p_status?: string
          p_target_decisions?: string[]
          p_user_id: string
        }
        Returns: string
      }
      save_resident_experience_draft: {
        Args: {
          p_draft_id: string
          p_item_reviews?: Json
          p_patch: Json
          p_user_id: string
        }
        Returns: Json
      }
      scim_deactivate_user: {
        Args: { p_external_id: string; p_organization_id: string }
        Returns: boolean
      }
      scim_set_group_members: {
        Args: {
          p_group_external_id: string
          p_organization_id: string
          p_user_external_ids: string[]
        }
        Returns: number
      }
      scim_sync_group: {
        Args: {
          p_display_name: string
          p_external_id: string
          p_organization_id: string
          p_raw: Json
        }
        Returns: string
      }
      scim_sync_user: {
        Args: {
          p_active: boolean
          p_display_name: string
          p_email: string
          p_external_id: string
          p_organization_id: string
          p_raw: Json
          p_user_name: string
        }
        Returns: string
      }
      seed_autonomy_demo_content: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          procedure_key: string
          service_area_id: string
          star_definition_id: string
        }[]
      }
      seed_autonomy_policy_library: {
        Args: { p_organization_id: string; p_user_id: string }
        Returns: {
          policy_key: string
          policy_rule_id: string
        }[]
      }
      set_case_type_archived: {
        Args: {
          p_archived: boolean
          p_case_type_id: string
          p_user_id?: string
        }
        Returns: {
          case_type_key: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_enabled: boolean
          name: string
          organization_id: string
          service_area_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "case_types"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_change_impact_review: {
        Args: { p_impact_id: string; p_status: string; p_user_id?: string }
        Returns: {
          after_text: string | null
          before_text: string | null
          created_at: string
          created_by: string | null
          id: string
          impact_type: string
          knowledge_document_id: string | null
          organization_id: string
          procedure_key: string | null
          procedure_name: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_area_id: string | null
          service_area_procedure_id: string | null
          service_decision_model_id: string | null
          severity: string
          source_ref: string | null
          summary: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "knowledge_change_impacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_clerk_user_context: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      set_credits_low_threshold: {
        Args: {
          p_organization_id: string
          p_threshold_usd: number
          p_user_id: string
        }
        Returns: {
          balance_usd: number
          created_at: string
          exhausted_at: string | null
          last_spend_at: string | null
          last_topup_at: string | null
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string | null
          low_threshold_usd: number
          organization_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_current_clerk_user_id: {
        Args: { user_id: string }
        Returns: undefined
      }
      set_impersonation_real_actor: {
        Args: { p_real_actor: string }
        Returns: undefined
      }
      set_member_suspended: {
        Args: {
          p_organization_id: string
          p_suspended: boolean
          p_target_user_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      set_member_teams: {
        Args: {
          p_default_role?: Database["public"]["Enums"]["team_role"]
          p_organization_id: string
          p_target_user_id: string
          p_team_ids: string[]
          p_user_id: string
        }
        Returns: number
      }
      set_service_area_procedure_status: {
        Args: { p_procedure_id: string; p_status: string; p_user_id?: string }
        Returns: {
          created_at: string
          discoverable: boolean
          evidence_kinds: string[] | null
          exclusion_examples: string[]
          featured: boolean
          icon_key: string | null
          id: string
          intent: string | null
          intent_examples: string[]
          owner_role: string | null
          policy_bindings: Json | null
          procedure_key: string
          resident_description: string | null
          resident_label: string | null
          service_area_id: string
          signals: Json | null
          sla_hours: number | null
          sort_order: number
          star_definition_id: string
          status: string
          supported_channels: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_area_procedures"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sso_jit_link_and_apply_roles: {
        Args: {
          p_clerk_user_id: string
          p_email: string
          p_organization_id: string
        }
        Returns: {
          roles_applied: number
          scim_user_id: string
        }[]
      }
      sso_upsert_connection: {
        Args: {
          p_acs_url?: string
          p_clerk_connection_id?: string
          p_enforce_sso?: boolean
          p_id?: string
          p_issuer?: string
          p_label?: string
          p_metadata_url?: string
          p_organization_id: string
          p_protocol?: Database["public"]["Enums"]["sso_protocol"]
          p_scim_token_hash?: string
          p_scim_token_prefix?: string
          p_user_id: string
        }
        Returns: {
          id: string
        }[]
      }
      start_autonomy_service_design: {
        Args: {
          p_input_manifest: Json
          p_service_id: string
          p_user_id: string
        }
        Returns: string
      }
      start_policy_pack_analysis: {
        Args: { p_force?: boolean; p_policy_pack_id: string; p_user_id: string }
        Returns: string
      }
      start_resident_experience_compile: {
        Args: {
          p_force?: boolean
          p_procedure_id: string
          p_trigger?: string
          p_user_id: string
        }
        Returns: Json
      }
      swap_mission_elements_order: {
        Args: {
          p_element_id_a: string
          p_element_id_b: string
          p_user_id: string
        }
        Returns: undefined
      }
      top_up_workspace_credits: {
        Args: {
          p_amount_usd: number
          p_note?: string
          p_organization_id: string
          p_user_id: string
        }
        Returns: {
          balance_usd: number
          created_at: string
          exhausted_at: string | null
          last_spend_at: string | null
          last_topup_at: string | null
          lifetime_spend_usd: number
          lifetime_topup_usd: number
          low_alert_sent_at: string | null
          low_threshold_usd: number
          organization_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      touch_last_seen: { Args: { p_user_id: string }; Returns: undefined }
      transition_service_case: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_case_id: string
          p_execution_id?: string
          p_expected_version: number
          p_node_id?: string
          p_reason?: string
          p_transition_key: string
        }
        Returns: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_cases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      trigger_canny_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_hubspot_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_jira_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_lightfield_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_linear_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_pipedrive_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_prodpad_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_productboard_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_release_detection: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      trigger_sendgrid_nightly_sync: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      unlink_autonomy_service_source: {
        Args: {
          p_knowledge_document_id: string
          p_service_id: string
          p_user_id?: string
        }
        Returns: undefined
      }
      update_autonomy_service: {
        Args: { p_patch: Json; p_service_id: string; p_user_id?: string }
        Returns: {
          audience: string
          channels: string[]
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          organization_id: string
          outcome: string
          owner_role: string
          readiness: NonNullable<Json>
          service_area_id: string
          setup_state: NonNullable<Json>
          slug: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_services"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_knowledge_source: {
        Args: {
          p_authority_level?: number
          p_binding_status?: string
          p_citation_behaviour?: string
          p_document_type?: string
          p_effective_from?: string
          p_effective_to?: string
          p_id: string
          p_jurisdiction?: string
          p_metadata?: Json
          p_ontology_mappings?: string[]
          p_owner_role?: string
          p_review_cycle?: string
          p_source_publisher?: string
          p_source_url?: string
          p_title?: string
          p_user_id?: string
          p_version_label?: string
        }
        Returns: {
          authority_level: number
          binding_status: string
          checksum: string | null
          chunk_count: number
          citation_behaviour: string
          content_type: string | null
          created_at: string
          created_by: string | null
          document_key: string
          document_type: string
          effective_from: string | null
          effective_to: string | null
          error_message: string | null
          id: string
          indexed_at: string | null
          indexing_status: string
          jurisdiction: string | null
          metadata: NonNullable<Json>
          ontology_mappings: string[]
          organization_id: string
          owner_role: string | null
          review_cycle: string | null
          service_area_id: string | null
          source_method: string | null
          source_publisher: string | null
          source_url: string | null
          title: string
          updated_at: string
          version_label: string | null
        }
        SetofOptions: {
          from: "*"
          to: "knowledge_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_member_persona: {
        Args: {
          p_organization_id: string
          p_persona: string
          p_user_id: string
        }
        Returns: Json
      }
      update_member_profile: {
        Args: {
          p_email?: string
          p_full_name?: string
          p_organization_id: string
          p_target_user_id: string
          p_user_id: string
          p_username?: string
        }
        Returns: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          updated_at: string
          username: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_mission_element_with_rls: {
        Args: { p_element_id: string; p_patch: Json; p_user_id: string }
        Returns: {
          activity_type: string | null
          blockers: string[] | null
          cost: number | null
          created_at: string
          current_value: number | null
          date_established: string | null
          dependencies: string[] | null
          description: string | null
          due_date: string | null
          element_type: string
          event_date: string | null
          event_type: string | null
          id: string
          linear_project_id: string | null
          linear_synced_at: string | null
          metadata: Json | null
          owner_id: string | null
          prep_sessions: Json | null
          product_id: string
          progress_percentage: number | null
          status: string | null
          target_audience: string | null
          target_metric: string | null
          target_value: number | null
          team_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "mission_elements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_persona_with_rls: {
        Args: { p_patch: Json; p_persona_id: string; p_user_id: string }
        Returns: {
          buyer_type: string | null
          company_size: string | null
          created_at: string
          description: string | null
          experience_years: number | null
          goals: string[] | null
          id: string
          image_url: string | null
          industry: string | null
          name: string
          pain_points: string[] | null
          preferred_channels: string[] | null
          product_id: string
          responsibilities: string[] | null
          role_title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "personas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_procedure_authoring_profile: {
        Args: {
          p_procedure_id: string
          p_relationship: string
          p_service_id: string
          p_trigger_config?: Json
          p_trigger_type: string
          p_user_id: string
        }
        Returns: Json
      }
      update_procedure_meta: {
        Args: {
          p_canvas_data?: Json
          p_description?: string
          p_name?: string
          p_star_definition_id: string
          p_user_id?: string
        }
        Returns: {
          action_chain: Json | null
          autonomy_level: Database["public"]["Enums"]["star_autonomy_level"]
          brand_voice_uk: boolean
          canvas_data: Json | null
          context_scope: Json | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          delivery_channels: string[] | null
          description: string | null
          direction: Database["public"]["Enums"]["star_direction"]
          enabled: boolean
          from_library_id: string | null
          id: string
          is_locked: boolean
          latest_version: number
          name: string
          next_run_at: string | null
          organization_id: string
          product_id: string | null
          trigger_config: Json | null
          trigger_type: Database["public"]["Enums"]["star_trigger_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "star_definitions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_service_area: {
        Args: {
          p_channels?: string[]
          p_description?: string
          p_domain?: string
          p_id: string
          p_name?: string
          p_organisation_label?: string
          p_set_organisation_label?: boolean
          p_user_id?: string
        }
        Returns: {
          accent: string | null
          channels: string[] | null
          connected_systems: string[] | null
          created_at: string
          created_by: string | null
          deployment_posture: string | null
          description: string | null
          domain: string
          domain_pack: string | null
          escalation_routes: string[] | null
          guidance: Json | null
          id: string
          name: string
          organisation_label: string | null
          organization_id: string
          outcome_metrics: string[] | null
          ready: boolean
          slug: string
          tenant_overlay: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_areas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_service_case_properties: {
        Args: {
          p_actor_id: string
          p_actor_type: string
          p_case_id: string
          p_execution_id?: string
          p_expected_version: number
          p_node_id?: string
          p_patch: Json
          p_reason?: string
        }
        Returns: {
          assigned_user_id: string | null
          case_type_id: string
          case_type_version_id: string
          closed_at: string | null
          created_at: string
          created_by_actor_id: string | null
          created_by_actor_type: string
          id: string
          next_action_at: string | null
          opened_at: string
          organization_id: string
          owning_team_id: string | null
          primary_location_id: string | null
          primary_party_id: string | null
          priority_key: string
          properties: NonNullable<Json>
          record_version: number
          reference: string
          service_area_id: string
          sla_state: string
          source_channel: string
          status_key: string
          summary: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "service_cases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_star_definition: {
        Args: {
          p_action_chain?: Json
          p_autonomy_level?: Database["public"]["Enums"]["star_autonomy_level"]
          p_brand_voice_uk?: boolean
          p_canvas_data?: Json
          p_context_scope?: Json
          p_cover_image_url?: string
          p_delivery_channels?: string[]
          p_description?: string
          p_direction?: Database["public"]["Enums"]["star_direction"]
          p_enabled?: boolean
          p_id: string
          p_name?: string
          p_trigger_config?: Json
          p_trigger_type?: Database["public"]["Enums"]["star_trigger_type"]
          p_user_id: string
        }
        Returns: undefined
      }
      update_value_proposition_with_rls: {
        Args: {
          p_patch: Json
          p_user_id: string
          p_value_proposition_id: string
        }
        Returns: {
          created_at: string
          customer_gains: string[] | null
          customer_pains: string[] | null
          description: string | null
          gain_creators: string[] | null
          id: string
          name: string
          pain_relievers: string[] | null
          product_features: string[] | null
          product_id: string
          tagline: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "value_propositions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_workspace_preferences: {
        Args: {
          p_organization_id: string
          p_preferences: Json
          p_user_id: string
        }
        Returns: Json
      }
      upsert_autonomy_service_access_requirement: {
        Args: { p_requirement: Json; p_service_id: string; p_user_id?: string }
        Returns: {
          accepted_proof_methods: string[]
          action_confirmation_required: boolean
          availability: string
          capability_key: string
          connector_key: string
          created_at: string
          created_by: string | null
          dataset_key: string | null
          description: string
          fallback: string
          id: string
          label: string
          minimum_identity_assurance: string
          permitted_output_fields: string[]
          procedure_id: string | null
          prohibited_output_fields: string[]
          published_at: string | null
          published_policy_id: string | null
          purpose: string
          required_relationships: string[]
          required_resource_bindings: NonNullable<Json>
          review_status: string
          runtime_scope: string
          service_id: string
          source: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_access_requirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_autonomy_service_interaction_requirement: {
        Args: { p_requirement: Json; p_service_id: string; p_user_id?: string }
        Returns: {
          accessibility_fallback: NonNullable<Json>
          component_key: string
          configuration: NonNullable<Json>
          created_at: string
          created_by: string | null
          display_order: number
          id: string
          label: string
          minimum_access_requirement_id: string | null
          procedure_id: string | null
          purpose: string
          required: boolean
          requirement_key: string
          review_status: string
          semantic_fact_keys: string[]
          service_id: string
          skippable: boolean
          source: string
          supported_channels: string[]
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_interaction_requirements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_autonomy_service_system: {
        Args: {
          p_connector_id: string
          p_datasets?: Json
          p_procedure_runtime_enabled?: boolean
          p_required_capabilities?: Json
          p_resident_runtime_enabled?: boolean
          p_role_description?: string
          p_service_id: string
          p_staff_runtime_enabled?: boolean
          p_user_id?: string
        }
        Returns: {
          connector_id: string
          created_at: string
          datasets: NonNullable<Json>
          id: string
          mapping_status: string
          procedure_runtime_enabled: boolean
          required_capabilities: NonNullable<Json>
          resident_runtime_enabled: boolean
          role_description: string
          service_id: string
          staff_runtime_enabled: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "autonomy_service_systems"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_heygen_org_settings:
        | {
            Args: {
              p_allowed_avatar_ids: string[]
              p_default_avatar_id?: string
              p_default_locale?: string
              p_organization_id: string
              p_user_id: string
            }
            Returns: {
              allowed_avatar_ids: string[]
              created_at: string
              default_avatar_id: string | null
              default_locale: string
              id: string
              organization_id: string
              updated_at: string
            }
            SetofOptions: {
              from: "*"
              to: "heygen_org_settings"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_allowed_avatar_ids: string[]
              p_default_avatar_id?: string
              p_default_locale?: string
              p_organization_id: string
              p_product_id?: string
              p_user_id: string
            }
            Returns: {
              allowed_avatar_ids: string[]
              created_at: string
              default_avatar_id: string | null
              default_locale: string
              id: string
              organization_id: string
              updated_at: string
            }
            SetofOptions: {
              from: "*"
              to: "heygen_org_settings"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      upsert_procedure_policy_context: {
        Args: {
          p_evidence_strategy?: string
          p_human_review_policy?: Json
          p_minimum_confidence?: number
          p_policy_pack_id?: string
          p_procedure_id: string
          p_question_strategy?: string
          p_target_decisions?: string[]
          p_user_id: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          evidence_strategy: string
          human_review_policy: NonNullable<Json>
          minimum_confidence: number
          organization_id: string
          policy_pack_id: string | null
          question_strategy: string
          service_area_id: string
          service_area_procedure_id: string
          target_decisions: string[]
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "procedure_policy_contexts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_profile_for_user: {
        Args: {
          p_avatar_url?: string
          p_email?: string
          p_full_name?: string
          p_user_id: string
        }
        Returns: undefined
      }
      upsert_scim_group_role_mapping: {
        Args: {
          p_organization_id: string
          p_scim_group_id: string
          p_team_id?: string
          p_team_role?: Database["public"]["Enums"]["team_role"]
          p_user_id: string
          p_workspace_role?: Database["public"]["Enums"]["workspace_role"]
        }
        Returns: string
      }
      upsert_siem_config: {
        Args: {
          p_endpoint_url: string
          p_event_filter: string[]
          p_format: Database["public"]["Enums"]["siem_format"]
          p_id: string
          p_is_active: boolean
          p_label: string
          p_organization_id: string
          p_signing_secret: string
          p_user_id: string
        }
        Returns: string
      }
      validate_agent_contract_capabilities: {
        Args: { p_contract: Json; p_organization_id: string }
        Returns: Json
      }
      validate_agent_contract_shape: {
        Args: { p_contract: Json }
        Returns: Json
      }
      validate_case_properties: {
        Args: { p_case_type_version_id: string; p_properties: Json }
        Returns: undefined
      }
      validate_case_type_definition: {
        Args: { p_schema: Json; p_sla_model: Json; p_status_model: Json }
        Returns: Json
      }
      validate_impersonation_session: {
        Args: { p_grant_id: string; p_support_agent_email: string }
        Returns: {
          expires_at: string
          granted_by: string
          organization_id: string
        }[]
      }
      validate_star_canvas: {
        Args: {
          p_canvas_data: Json
          p_organization_id: string
          p_user_id: string
        }
        Returns: Json
      }
      verify_api_key: {
        Args: { p_ip?: string; p_key_hash: string; p_prefix: string }
        Returns: {
          created_by: string
          id: string
          organization_id: string
          scopes: string[]
        }[]
      }
      workspace_agent_opportunities: {
        Args: { p_user_id: string }
        Returns: {
          apps_used: string[]
          confidence: string
          message_count: number
          preview: string
          reason: string
          session_id: string
          similar_session_count: number
          title: string
          updated_at: string
        }[]
      }
      workspace_chat_stats: {
        Args: { p_user_id: string }
        Returns: {
          chats_last_week: number
          chats_this_week: number
          chats_total: number
          hourly_messages_24h: number[]
          messages_last_week: number
          messages_this_week: number
          most_active_session_id: string
          most_active_session_msgs: number
          pinned_count: number
        }[]
      }
      workspace_create_session: {
        Args: {
          p_canvas_data?: Json
          p_organization_id?: string
          p_star_id?: string
          p_title?: string
          p_user_id: string
          p_workspace_mode?: string
        }
        Returns: {
          apps_used: string[]
          canvas_data: Json | null
          created_at: string
          credits_used: number
          id: string
          is_pinned: boolean
          latest_answer_preview: string | null
          message_count: number
          organization_id: string | null
          star_id: string | null
          title: string
          updated_at: string
          user_id: string
          workspace_mode: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workspace_delete_session: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      workspace_extract_apps: {
        Args: { p_tool_calls: Json }
        Returns: string[]
      }
      workspace_increment_session_credits: {
        Args: { p_credits: number; p_session_id: string }
        Returns: number
      }
      workspace_list_sessions: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          apps_used: string[]
          canvas_data: Json | null
          created_at: string
          credits_used: number
          id: string
          is_pinned: boolean
          latest_answer_preview: string | null
          message_count: number
          organization_id: string | null
          star_id: string | null
          title: string
          updated_at: string
          user_id: string
          workspace_mode: string
        }[]
        SetofOptions: {
          from: "*"
          to: "workspace_sessions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      workspace_load_messages: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          parts: Json | null
          role: string
          session_id: string
          tool_calls: Json | null
        }[]
        SetofOptions: {
          from: "*"
          to: "workspace_messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      workspace_save_message:
        | {
            Args: {
              p_content: string
              p_role: string
              p_session_id: string
              p_tool_calls?: Json
              p_user_id: string
            }
            Returns: {
              content: string
              created_at: string
              id: string
              parts: Json | null
              role: string
              session_id: string
              tool_calls: Json | null
            }
            SetofOptions: {
              from: "*"
              to: "workspace_messages"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_content: string
              p_parts?: Json
              p_role: string
              p_session_id: string
              p_tool_calls?: Json
              p_user_id: string
            }
            Returns: {
              content: string
              created_at: string
              id: string
              parts: Json | null
              role: string
              session_id: string
              tool_calls: Json | null
            }
            SetofOptions: {
              from: "*"
              to: "workspace_messages"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      workspace_search_chats: {
        Args: { p_limit?: number; p_query: string; p_user_id: string }
        Returns: {
          id: string
          is_pinned: boolean
          snippet: string
          title: string
          updated_at: string
          workspace_mode: string
        }[]
      }
      workspace_toggle_session_pin: {
        Args: { p_pinned?: boolean; p_session_id: string; p_user_id: string }
        Returns: {
          apps_used: string[]
          canvas_data: Json | null
          created_at: string
          credits_used: number
          id: string
          is_pinned: boolean
          latest_answer_preview: string | null
          message_count: number
          organization_id: string | null
          star_id: string | null
          title: string
          updated_at: string
          user_id: string
          workspace_mode: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workspace_update_session_title: {
        Args: { p_session_id: string; p_title: string; p_user_id: string }
        Returns: {
          apps_used: string[]
          canvas_data: Json | null
          created_at: string
          credits_used: number
          id: string
          is_pinned: boolean
          latest_answer_preview: string | null
          message_count: number
          organization_id: string | null
          star_id: string | null
          title: string
          updated_at: string
          user_id: string
          workspace_mode: string
        }
        SetofOptions: {
          from: "*"
          to: "workspace_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      competitor_change_type:
        | "pricing"
        | "product"
        | "announcement"
        | "doc_update"
        | "review_trend"
        | "other"
      credit_ledger_kind: "debit" | "topup" | "adjustment"
      positioning_status: "draft" | "active" | "archived"
      rate_limit_scope: "user" | "workspace"
      review_status: "pending" | "reviewed" | "dismissed"
      siem_format: "splunk_hec" | "generic_json" | "datadog"
      sso_protocol: "saml" | "oidc"
      star_autonomy_level: "auto" | "notify" | "approve"
      star_direction:
        | "product_to_sales"
        | "sales_to_product"
        | "marketing_to_product"
        | "product_to_marketing"
        | "cross_functional"
      star_event_status: "pending" | "matched" | "ignored"
      star_execution_status:
        | "queued"
        | "running"
        | "awaiting_approval"
        | "approved"
        | "completed"
        | "failed"
        | "awaiting_async"
      star_trigger_type: "webhook" | "schedule" | "manual" | "event"
      suggestion_status: "pending" | "applied" | "dismissed"
      support_level: "native" | "partial" | "integration" | "none" | "roadmap"
      team_role: "owner" | "admin" | "member" | "guest"
      workspace_role: "owner" | "admin" | "member" | "guest"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      competitor_change_type: [
        "pricing",
        "product",
        "announcement",
        "doc_update",
        "review_trend",
        "other",
      ],
      credit_ledger_kind: ["debit", "topup", "adjustment"],
      positioning_status: ["draft", "active", "archived"],
      rate_limit_scope: ["user", "workspace"],
      review_status: ["pending", "reviewed", "dismissed"],
      siem_format: ["splunk_hec", "generic_json", "datadog"],
      sso_protocol: ["saml", "oidc"],
      star_autonomy_level: ["auto", "notify", "approve"],
      star_direction: [
        "product_to_sales",
        "sales_to_product",
        "marketing_to_product",
        "product_to_marketing",
        "cross_functional",
      ],
      star_event_status: ["pending", "matched", "ignored"],
      star_execution_status: [
        "queued",
        "running",
        "awaiting_approval",
        "approved",
        "completed",
        "failed",
        "awaiting_async",
      ],
      star_trigger_type: ["webhook", "schedule", "manual", "event"],
      suggestion_status: ["pending", "applied", "dismissed"],
      support_level: ["native", "partial", "integration", "none", "roadmap"],
      team_role: ["owner", "admin", "member", "guest"],
      workspace_role: ["owner", "admin", "member", "guest"],
    },
  },
} as const
