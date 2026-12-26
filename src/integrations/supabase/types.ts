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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      article_broadcasts: {
        Row: {
          article_id: string
          broadcast_type: string
          created_at: string
          id: string
          recipient_count: number | null
          sent_by: string | null
          sent_by_email: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          broadcast_type?: string
          created_at?: string
          id?: string
          recipient_count?: number | null
          sent_by?: string | null
          sent_by_email?: string | null
          status?: string
        }
        Update: {
          article_id?: string
          broadcast_type?: string
          created_at?: string
          id?: string
          recipient_count?: number | null
          sent_by?: string | null
          sent_by_email?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_broadcasts_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_email_sends: {
        Row: {
          article_id: string
          id: string
          recipient_email: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          id?: string
          recipient_email: string
          sent_at?: string
        }
        Update: {
          article_id?: string
          id?: string
          recipient_email?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_email_sends_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_feedback: {
        Row: {
          article_id: string
          comment: string
          created_at: string
          customer_name: string | null
          id: string
          stand_number: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          comment: string
          created_at?: string
          customer_name?: string | null
          id?: string
          stand_number?: string | null
          user_id?: string | null
        }
        Update: {
          article_id?: string
          comment?: string
          created_at?: string
          customer_name?: string | null
          id?: string
          stand_number?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_feedback_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_read_status: {
        Row: {
          article_id: string
          created_at: string
          dismissed_ribbon: boolean
          id: string
          is_read: boolean
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          dismissed_ribbon?: boolean
          id?: string
          is_read?: boolean
          read_at?: string | null
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          dismissed_ribbon?: boolean
          id?: string
          is_read?: boolean
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_read_status_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          author_email: string
          author_name: string | null
          category: string
          content: string
          created_at: string
          excerpt: string | null
          id: string
          is_published: boolean
          published_at: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          author_name?: string | null
          category?: string
          content: string
          created_at?: string
          excerpt?: string | null
          id?: string
          is_published?: boolean
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          author_email?: string
          author_name?: string | null
          category?: string
          content?: string
          created_at?: string
          excerpt?: string | null
          id?: string
          is_published?: boolean
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          performed_by: string | null
          performed_by_email: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          performed_by?: string | null
          performed_by_email?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          performed_by?: string | null
          performed_by_email?: string | null
        }
        Relationships: []
      }
      collections_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          follow_up_date: string | null
          id: string
          note_type: string
          stand_number: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          follow_up_date?: string | null
          id?: string
          note_type?: string
          stand_number: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          follow_up_date?: string | null
          id?: string
          note_type?: string
          stand_number?: string
        }
        Relationships: []
      }
      collections_outreach: {
        Row: {
          channel: string
          created_at: string
          customer_name: string | null
          delivery_status: string | null
          id: string
          message_body: string
          outreach_type: string
          provider_message_id: string | null
          sent_by: string | null
          sent_by_email: string | null
          stand_number: string
          tone: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          customer_name?: string | null
          delivery_status?: string | null
          id?: string
          message_body: string
          outreach_type: string
          provider_message_id?: string | null
          sent_by?: string | null
          sent_by_email?: string | null
          stand_number: string
          tone?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          customer_name?: string | null
          delivery_status?: string | null
          id?: string
          message_body?: string
          outreach_type?: string
          provider_message_id?: string | null
          sent_by?: string | null
          sent_by_email?: string | null
          stand_number?: string
          tone?: string | null
        }
        Relationships: []
      }
      contact_stand_mappings: {
        Row: {
          contact_identifier: string
          contact_type: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          id: string
          stand_number: string
        }
        ComputedFields: never
        Insert: {
          contact_identifier: string
          contact_type: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          stand_number: string
        }
        Update: {
          contact_identifier?: string
          contact_type?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          stand_number?: string
        }
        Relationships: []
      }
      conversation_assignments_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_by_email: string | null
          conversation_id: string
          from_user_email: string | null
          from_user_id: string | null
          id: string
          to_user_email: string | null
          to_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_by_email?: string | null
          conversation_id: string
          from_user_email?: string | null
          from_user_id?: string | null
          id?: string
          to_user_email?: string | null
          to_user_id?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_by_email?: string | null
          conversation_id?: string
          from_user_email?: string | null
          from_user_id?: string | null
          id?: string
          to_user_email?: string | null
          to_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_assignments_audit_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_ticket_links: {
        Row: {
          conversation_id: string
          id: string
          linked_at: string
          linked_by: string | null
          linked_by_email: string | null
          support_case_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          linked_at?: string
          linked_by?: string | null
          linked_by_email?: string | null
          support_case_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          linked_at?: string
          linked_by?: string | null
          linked_by_email?: string | null
          support_case_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_ticket_links_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_ticket_links_support_case_id_fkey"
            columns: ["support_case_id"]
            isOneToOne: false
            referencedRelation: "support_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          assigned_to_user_id: string | null
          created_at: string
          customer_category: string | null
          customer_name: string | null
          id: string
          last_message_at: string | null
          primary_email: string | null
          primary_phone: string | null
          stand_number: string | null
          status: Database["public"]["Enums"]["conversation_status"]
          unread_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_user_id?: string | null
          created_at?: string
          customer_category?: string | null
          customer_name?: string | null
          id?: string
          last_message_at?: string | null
          primary_email?: string | null
          primary_phone?: string | null
          stand_number?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          unread_count?: number
          updated_at?: string
        }
        Update: {
          assigned_to_user_id?: string | null
          created_at?: string
          customer_category?: string | null
          customer_name?: string | null
          id?: string
          last_message_at?: string | null
          primary_email?: string | null
          primary_phone?: string | null
          stand_number?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          unread_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_invitations: {
        Row: {
          accepted_at: string | null
          channel: Database["public"]["Enums"]["invitation_channel"]
          created_at: string
          custom_message: string | null
          customer_email: string
          customer_name: string | null
          customer_phone: string | null
          expires_at: string
          id: string
          invitation_token: string
          message_template: string | null
          sent_at: string
          sent_by: string | null
          sent_by_email: string | null
          stand_number: string
          status: Database["public"]["Enums"]["invitation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          channel?: Database["public"]["Enums"]["invitation_channel"]
          created_at?: string
          custom_message?: string | null
          customer_email: string
          customer_name?: string | null
          customer_phone?: string | null
          expires_at?: string
          id?: string
          invitation_token: string
          message_template?: string | null
          sent_at?: string
          sent_by?: string | null
          sent_by_email?: string | null
          stand_number: string
          status?: Database["public"]["Enums"]["invitation_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          channel?: Database["public"]["Enums"]["invitation_channel"]
          created_at?: string
          custom_message?: string | null
          customer_email?: string
          customer_name?: string | null
          customer_phone?: string | null
          expires_at?: string
          id?: string
          invitation_token?: string
          message_template?: string | null
          sent_at?: string
          sent_by?: string | null
          sent_by_email?: string | null
          stand_number?: string
          status?: Database["public"]["Enums"]["invitation_status"]
          updated_at?: string
        }
        Relationships: []
      }
      customer_onboarding: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          current_step: number
          id: string
          skipped: boolean
          steps_completed: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          current_step?: number
          id?: string
          skipped?: boolean
          steps_completed?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          current_step?: number
          id?: string
          skipped?: boolean
          steps_completed?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_otp_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          max_attempts: number
          salt: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          max_attempts?: number
          salt: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          max_attempts?: number
          salt?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      internal_notes: {
        Row: {
          conversation_id: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          note: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_notes_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_users: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          force_password_change: boolean | null
          full_name: string | null
          id: string
          is_override_approver: boolean
          role: Database["public"]["Enums"]["internal_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          force_password_change?: boolean | null
          full_name?: string | null
          id?: string
          is_override_approver?: boolean
          role?: Database["public"]["Enums"]["internal_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          force_password_change?: boolean | null
          full_name?: string | null
          id?: string
          is_override_approver?: boolean
          role?: Database["public"]["Enums"]["internal_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      iveri_portal_test_runs: {
        Row: {
          ai_amount_cents: number | null
          ai_auth_code: string | null
          ai_bank_reference: string | null
          ai_checked_at: string | null
          ai_currency: string | null
          ai_description: string | null
          ai_fields: Json | null
          ai_merchant_reference: string | null
          ai_status: string | null
          ai_transaction_date: string | null
          ai_transaction_index: string | null
          amount_cents: number
          application_id: string
          created_at: string
          currency: string
          environment: string
          is_test: boolean
          nonce: string
          nonce_matched: boolean | null
          posted_auth_code: string | null
          posted_bank_reference: string | null
          posted_description: string | null
          posted_masked_pan: string | null
          posted_merchant_reference: string | null
          posted_status: string | null
          posted_trace: string | null
          posted_transaction_date: string | null
          posted_transaction_index: string | null
          reference: string
          return_kind: string | null
          return_origin: string | null
          returned_at: string | null
          stand_number: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          ai_amount_cents?: number | null
          ai_auth_code?: string | null
          ai_bank_reference?: string | null
          ai_checked_at?: string | null
          ai_currency?: string | null
          ai_description?: string | null
          ai_fields?: Json | null
          ai_merchant_reference?: string | null
          ai_status?: string | null
          ai_transaction_date?: string | null
          ai_transaction_index?: string | null
          amount_cents: number
          application_id: string
          created_at?: string
          currency?: string
          environment?: string
          is_test?: boolean
          nonce: string
          nonce_matched?: boolean | null
          posted_auth_code?: string | null
          posted_bank_reference?: string | null
          posted_description?: string | null
          posted_masked_pan?: string | null
          posted_merchant_reference?: string | null
          posted_status?: string | null
          posted_trace?: string | null
          posted_transaction_date?: string | null
          posted_transaction_index?: string | null
          reference: string
          return_kind?: string | null
          return_origin?: string | null
          returned_at?: string | null
          stand_number: string
          verdict?: string | null
        }
        Update: {
          ai_amount_cents?: number | null
          ai_auth_code?: string | null
          ai_bank_reference?: string | null
          ai_checked_at?: string | null
          ai_currency?: string | null
          ai_description?: string | null
          ai_fields?: Json | null
          ai_merchant_reference?: string | null
          ai_status?: string | null
          ai_transaction_date?: string | null
          ai_transaction_index?: string | null
          amount_cents?: number
          application_id?: string
          created_at?: string
          currency?: string
          environment?: string
          is_test?: boolean
          nonce?: string
          nonce_matched?: boolean | null
          posted_auth_code?: string | null
          posted_bank_reference?: string | null
          posted_description?: string | null
          posted_masked_pan?: string | null
          posted_merchant_reference?: string | null
          posted_status?: string | null
          posted_trace?: string | null
          posted_transaction_date?: string | null
          posted_transaction_index?: string | null
          reference?: string
          return_kind?: string | null
          return_origin?: string | null
          returned_at?: string | null
          stand_number?: string
          verdict?: string | null
        }
        Relationships: []
      }
      knowledge_base: {
        Row: {
          category: string
          content: string
          created_at: string
          created_by: string | null
          id: string
          tags: string[] | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          tags?: string[] | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          conversation_id: string
          created_at: string
          created_by_user_id: string | null
          delivery_status: Database["public"]["Enums"]["delivery_status"] | null
          direction: Database["public"]["Enums"]["message_direction"]
          id: string
          provider_message_id: string | null
          raw_payload: Json | null
          received_at: string | null
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          conversation_id: string
          created_at?: string
          created_by_user_id?: string | null
          delivery_status?:
            | Database["public"]["Enums"]["delivery_status"]
            | null
          direction: Database["public"]["Enums"]["message_direction"]
          id?: string
          provider_message_id?: string | null
          raw_payload?: Json | null
          received_at?: string | null
          sent_at?: string | null
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          conversation_id?: string
          created_at?: string
          created_by_user_id?: string | null
          delivery_status?:
            | Database["public"]["Enums"]["delivery_status"]
            | null
          direction?: Database["public"]["Enums"]["message_direction"]
          id?: string
          provider_message_id?: string | null
          raw_payload?: Json | null
          received_at?: string | null
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_statements: {
        Row: {
          closing_balance: number
          created_at: string
          customer_email: string
          days_overdue: number | null
          generated_at: string
          id: string
          is_overdue: boolean | null
          opening_balance: number
          payments_received: Json | null
          stand_number: string
          statement_month: string
          total_payments: number
        }
        ComputedFields: never
        Insert: {
          closing_balance?: number
          created_at?: string
          customer_email: string
          days_overdue?: number | null
          generated_at?: string
          id?: string
          is_overdue?: boolean | null
          opening_balance?: number
          payments_received?: Json | null
          stand_number: string
          statement_month: string
          total_payments?: number
        }
        Update: {
          closing_balance?: number
          created_at?: string
          customer_email?: string
          days_overdue?: number | null
          generated_at?: string
          id?: string
          is_overdue?: boolean | null
          opening_balance?: number
          payments_received?: Json | null
          stand_number?: string
          statement_month?: string
          total_payments?: number
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          attempts: number
          created_at: string
          expires_at: string
          id: string
          max_attempts: number
          phone_number: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          expires_at?: string
          id?: string
          max_attempts?: number
          phone_number: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          expires_at?: string
          id?: string
          max_attempts?: number
          phone_number?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_receipts: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          gateway: string
          gateway_metadata: Json | null
          gateway_reference: string | null
          id: string
          odoo_payment_id: number | null
          odoo_sync_status: string | null
          payment_date: string
          qc_notes: string | null
          qc_reviewed_at: string | null
          qc_reviewer_id: string | null
          qc_status: string
          receipt_file_url: string | null
          stand_number: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          gateway?: string
          gateway_metadata?: Json | null
          gateway_reference?: string | null
          id?: string
          odoo_payment_id?: number | null
          odoo_sync_status?: string | null
          payment_date: string
          qc_notes?: string | null
          qc_reviewed_at?: string | null
          qc_reviewer_id?: string | null
          qc_status?: string
          receipt_file_url?: string | null
          stand_number: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          gateway?: string
          gateway_metadata?: Json | null
          gateway_reference?: string | null
          id?: string
          odoo_payment_id?: number | null
          odoo_sync_status?: string | null
          payment_date?: string
          qc_notes?: string | null
          qc_reviewed_at?: string | null
          qc_reviewer_id?: string | null
          qc_status?: string
          receipt_file_url?: string | null
          stand_number?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "internal_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_qc_reviewer_id_fkey"
            columns: ["qc_reviewer_id"]
            isOneToOne: false
            referencedRelation: "internal_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_local: number | null
          amount_usd: number
          completed_at: string | null
          created_at: string
          customer_email: string | null
          customer_name: string | null
          error_message: string | null
          gateway: string
          gateway_checkout_url: string | null
          gateway_reference: string | null
          id: string
          ledger_cell: string | null
          ledger_written_at: string | null
          local_currency: string | null
          metadata: Json | null
          settlement_status: string | null
          stand_number: string
          status: string
          tenant_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_local?: number | null
          amount_usd: number
          completed_at?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          error_message?: string | null
          gateway?: string
          gateway_checkout_url?: string | null
          gateway_reference?: string | null
          id?: string
          ledger_cell?: string | null
          ledger_written_at?: string | null
          local_currency?: string | null
          metadata?: Json | null
          settlement_status?: string | null
          stand_number: string
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_local?: number | null
          amount_usd?: number
          completed_at?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          error_message?: string | null
          gateway?: string
          gateway_checkout_url?: string | null
          gateway_reference?: string | null
          id?: string
          ledger_cell?: string | null
          ledger_written_at?: string | null
          local_currency?: string | null
          metadata?: Json | null
          settlement_status?: string | null
          stand_number?: string
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          payment_plan_months: number | null
          payment_start_date: string
          phone_number: string | null
          phone_number_2: string | null
          stand_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          payment_plan_months?: number | null
          payment_start_date?: string
          phone_number?: string | null
          phone_number_2?: string | null
          stand_number?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          payment_plan_months?: number | null
          payment_start_date?: string
          phone_number?: string | null
          phone_number_2?: string | null
          stand_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stand_inventory: {
        Row: {
          agreement_requested: string | null
          agreement_signed_by_client: string | null
          agreement_signed_warwickshire: string | null
          area_sqm: number | null
          campaign_stand: boolean
          created_at: string
          estate: string
          id: string
          land_use: string | null
          odoo_product_id: number | null
          odoo_product_tmpl_id: number | null
          odoo_synced_at: string | null
          phase: string | null
          price_per_sqm_usd: number | null
          purchase_price: number | null
          rights: string | null
          stand_number: string
          status: string | null
          tenant_id: string
          updated_at: string
          wizard_sale_status: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_requested?: string | null
          agreement_signed_by_client?: string | null
          agreement_signed_warwickshire?: string | null
          area_sqm?: number | null
          campaign_stand?: boolean
          created_at?: string
          estate?: string
          id?: string
          land_use?: string | null
          odoo_product_id?: number | null
          odoo_product_tmpl_id?: number | null
          odoo_synced_at?: string | null
          phase?: string | null
          price_per_sqm_usd?: number | null
          purchase_price?: number | null
          rights?: string | null
          stand_number: string
          status?: string | null
          tenant_id: string
          updated_at?: string
          wizard_sale_status?: string | null
        }
        Update: {
          agreement_requested?: string | null
          agreement_signed_by_client?: string | null
          agreement_signed_warwickshire?: string | null
          area_sqm?: number | null
          campaign_stand?: boolean
          created_at?: string
          estate?: string
          id?: string
          land_use?: string | null
          odoo_product_id?: number | null
          odoo_product_tmpl_id?: number | null
          odoo_synced_at?: string | null
          phase?: string | null
          price_per_sqm_usd?: number | null
          purchase_price?: number | null
          rights?: string | null
          stand_number?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string
          wizard_sale_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stand_inventory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_portal_settings: {
        Row: {
          created_at: string
          deposit_amount: number | null
          deposit_date_1: string | null
          deposit_date_2: string | null
          deposit_date_3: string | null
          deposit_due_date: string | null
          deposit_required: boolean
          deposit_split_three: boolean
          id: string
          odoo_contract_id: number | null
          payment_start_date: string | null
          portal_enrolled: boolean
          stand_number: string
          synced_at: string
          tenant_id: string
          term_months: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deposit_amount?: number | null
          deposit_date_1?: string | null
          deposit_date_2?: string | null
          deposit_date_3?: string | null
          deposit_due_date?: string | null
          deposit_required?: boolean
          deposit_split_three?: boolean
          id?: string
          odoo_contract_id?: number | null
          payment_start_date?: string | null
          portal_enrolled?: boolean
          stand_number: string
          synced_at?: string
          tenant_id: string
          term_months?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deposit_amount?: number | null
          deposit_date_1?: string | null
          deposit_date_2?: string | null
          deposit_date_3?: string | null
          deposit_due_date?: string | null
          deposit_required?: boolean
          deposit_split_three?: boolean
          id?: string
          odoo_contract_id?: number | null
          payment_start_date?: string | null
          portal_enrolled?: boolean
          stand_number?: string
          synced_at?: string
          tenant_id?: string
          term_months?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stand_portal_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_sales_applications: {
        Row: {
          access_token_hash: string
          created_at: string
          email: string
          full_name: string
          id: string
          offer: Json | null
          offer_submitted_at: string | null
          paid_at: string | null
          payment_amount_cents: number | null
          payment_reference: string | null
          phone: string
          portal_user_id: string | null
          stage: string
          stand_inventory_id: string
          stand_number: string
          tenant_id: string
          updated_at: string
          wizard_draft: Json | null
        }
        ComputedFields: never
        Insert: {
          access_token_hash: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          offer?: Json | null
          offer_submitted_at?: string | null
          paid_at?: string | null
          payment_amount_cents?: number | null
          payment_reference?: string | null
          phone: string
          portal_user_id?: string | null
          stage?: string
          stand_inventory_id: string
          stand_number: string
          tenant_id: string
          updated_at?: string
          wizard_draft?: Json | null
        }
        Update: {
          access_token_hash?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          offer?: Json | null
          offer_submitted_at?: string | null
          paid_at?: string | null
          payment_amount_cents?: number | null
          payment_reference?: string | null
          phone?: string
          portal_user_id?: string | null
          stage?: string
          stand_inventory_id?: string
          stand_number?: string
          tenant_id?: string
          updated_at?: string
          wizard_draft?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "stand_sales_applications_stand_inventory_id_fkey"
            columns: ["stand_inventory_id"]
            isOneToOne: false
            referencedRelation: "stand_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stand_sales_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_sales_email_outbox: {
        Row: {
          application_id: string
          created_at: string
          html: string
          id: string
          status: string
          subject: string
          template: string
          to_email: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          html: string
          id?: string
          status?: string
          subject: string
          template: string
          to_email: string
        }
        Update: {
          application_id?: string
          created_at?: string
          html?: string
          id?: string
          status?: string
          subject?: string
          template?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "stand_sales_email_outbox_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "stand_sales_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_sales_payment_attempts: {
        Row: {
          amount_cents: number
          application_id: string
          card_status: number | null
          created_at: string
          dismissed_at: string | null
          dismissed_by: string | null
          merchant_reference: string
          nonce: string
          reference: string
          stand_number: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          application_id: string
          card_status?: number | null
          created_at?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          merchant_reference: string
          nonce: string
          reference: string
          stand_number: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          application_id?: string
          card_status?: number | null
          created_at?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          merchant_reference?: string
          nonce?: string
          reference?: string
          stand_number?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stand_sales_payment_attempts_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "stand_sales_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_sales_payment_confirmations: {
        Row: {
          action: string
          actor_name: string | null
          actor_phone: string | null
          actor_user_id: string | null
          amount_cents: number | null
          application_id: string | null
          channel: string
          created_at: string
          id: string
          message_sid: string | null
          method: string | null
          note: string | null
          reference: string | null
          stand_number: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_name?: string | null
          actor_phone?: string | null
          actor_user_id?: string | null
          amount_cents?: number | null
          application_id?: string | null
          channel: string
          created_at?: string
          id?: string
          message_sid?: string | null
          method?: string | null
          note?: string | null
          reference?: string | null
          stand_number?: string | null
        }
        Update: {
          action?: string
          actor_name?: string | null
          actor_phone?: string | null
          actor_user_id?: string | null
          amount_cents?: number | null
          application_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          message_sid?: string | null
          method?: string | null
          note?: string | null
          reference?: string | null
          stand_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stand_sales_payment_confirmations_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "stand_sales_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      stand_sales_payment_events: {
        Row: {
          amount_cents: number
          application_id: string | null
          created_at: string
          outcome: string
          reason: string | null
          reference: string
          source: string
          stand_number: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          application_id?: string | null
          created_at?: string
          outcome: string
          reason?: string | null
          reference: string
          source: string
          stand_number: string
        }
        Update: {
          amount_cents?: number
          application_id?: string | null
          created_at?: string
          outcome?: string
          reason?: string | null
          reference?: string
          source?: string
          stand_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "stand_sales_payment_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "stand_sales_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      support_cases: {
        Row: {
          case_number: string
          created_at: string
          description: string
          email: string
          first_name: string
          id: string
          issue_type: string
          last_name: string
          preferred_contact_method: string
          status: string
          sub_issue: string
          updated_at: string
          user_id: string | null
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          case_number: string
          created_at?: string
          description: string
          email: string
          first_name: string
          id?: string
          issue_type: string
          last_name: string
          preferred_contact_method?: string
          status?: string
          sub_issue: string
          updated_at?: string
          user_id?: string | null
          whatsapp_number?: string | null
        }
        Update: {
          case_number?: string
          created_at?: string
          description?: string
          email?: string
          first_name?: string
          id?: string
          issue_type?: string
          last_name?: string
          preferred_contact_method?: string
          status?: string
          sub_issue?: string
          updated_at?: string
          user_id?: string | null
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      tenants: {
        Row: {
          created_at: string
          crm_provider: string | null
          id: string
          is_active: boolean
          name: string
          payment_gateway: string | null
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crm_provider?: string | null
          id?: string
          is_active?: boolean
          name: string
          payment_gateway?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          crm_provider?: string | null
          id?: string
          is_active?: boolean
          name?: string
          payment_gateway?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      training_chat_history: {
        Row: {
          content: string
          created_at: string
          id: string
          module_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          module_id: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          module_id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      training_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          module_id: string
          quiz_passed: boolean | null
          quiz_score: number | null
          started_at: string | null
          status: string
          training_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          module_id: string
          quiz_passed?: boolean | null
          quiz_score?: number | null
          started_at?: string | null
          status?: string
          training_path?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          module_id?: string
          quiz_passed?: boolean | null
          quiz_score?: number | null
          started_at?: string | null
          status?: string
          training_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      training_questions: {
        Row: {
          content: string
          created_at: string
          id: string
          module_id: string
          question_type: string
          status: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          module_id: string
          question_type?: string
          status?: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          module_id?: string
          question_type?: string
          status?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      twofa_bypass_codes: {
        Row: {
          bypass_code: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          customer_name: string | null
          expires_at: string
          id: string
          is_reusable: boolean
          phone_number: string
          stand_number: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          bypass_code: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          customer_name?: string | null
          expires_at?: string
          id?: string
          is_reusable?: boolean
          phone_number: string
          stand_number: string
          used_at?: string | null
        }
        Update: {
          bypass_code?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          customer_name?: string | null
          expires_at?: string
          id?: string
          is_reusable?: boolean
          phone_number?: string
          stand_number?: string
          used_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_stand_sales_payment: {
        Args: {
          p_amount_cents: number
          p_application_id: string
          p_email_html: string
          p_email_subject: string
          p_email_to: string
          p_merchant_reference: string
          p_nonce: string
          p_paid_at: string
          p_reference: string
          p_source: string
          p_stand_number: string
        }
        Returns: string
      }
      cleanup_expired_bypass_codes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_email_otp_codes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_password_reset_tokens: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      confirm_stand_sales_payment_by_staff: {
        Args: {
          p_actor_name: string
          p_actor_phone: string
          p_actor_user_id: string
          p_amount_cents: number
          p_application_id: string
          p_channel: string
          p_email_html: string
          p_email_subject: string
          p_email_to: string
          p_message_sid: string
          p_method: string
          p_nonce: string
          p_paid_at: string
          p_reference: string
          p_staff_reference: string
        }
        Returns: string
      }
      get_internal_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["internal_role"]
      }
      get_user_stand_number: { Args: { user_id: string }; Returns: string }
      is_internal_user: { Args: { _user_id: string }; Returns: boolean }
      is_override_approver: { Args: { _user_id: string }; Returns: boolean }
      jwt_tenant_id: { Args: Record<PropertyKey, never>; Returns: string }
      vault_read_secret: { Args: { secret_name: string }; Returns: string }
    }
    Enums: {
      conversation_status:
        | "open"
        | "pending_customer"
        | "pending_internal"
        | "closed"
      delivery_status: "queued" | "sent" | "delivered" | "read" | "failed"
      internal_role: "helpdesk" | "admin" | "super_admin" | "director"
      invitation_channel: "email" | "sms" | "whatsapp"
      invitation_status: "pending" | "accepted" | "expired"
      message_channel: "whatsapp" | "sms" | "email"
      message_direction: "inbound" | "outbound"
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
      conversation_status: [
        "open",
        "pending_customer",
        "pending_internal",
        "closed",
      ],
      delivery_status: ["queued", "sent", "delivered", "read", "failed"],
      internal_role: ["helpdesk", "admin", "super_admin", "director"],
      invitation_channel: ["email", "sms", "whatsapp"],
      invitation_status: ["pending", "accepted", "expired"],
      message_channel: ["whatsapp", "sms", "email"],
      message_direction: ["inbound", "outbound"],
    },
  },
} as const
