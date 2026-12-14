export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: Json
          production_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: Json
          production_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: Json
          production_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      call_sheet_cast: {
        Row: {
          call_sheet_id: string
          call_time: string
          casting_actor_id: string
          confirmation_status: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at: string
          hair_makeup_wardrobe_time: string | null
          id: string
          on_set_time: string | null
          production_id: string
          updated_at: string
        }
        Insert: {
          call_sheet_id: string
          call_time: string
          casting_actor_id: string
          confirmation_status?: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at?: string
          hair_makeup_wardrobe_time?: string | null
          id?: string
          on_set_time?: string | null
          production_id: string
          updated_at?: string
        }
        Update: {
          call_sheet_id?: string
          call_time?: string
          casting_actor_id?: string
          confirmation_status?: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at?: string
          hair_makeup_wardrobe_time?: string | null
          id?: string
          on_set_time?: string | null
          production_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_sheet_cast_call_sheet_id_production_id_fkey"
            columns: ["call_sheet_id", "production_id"]
            isOneToOne: false
            referencedRelation: "call_sheets"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "call_sheet_cast_casting_actor_id_production_id_fkey"
            columns: ["casting_actor_id", "production_id"]
            isOneToOne: false
            referencedRelation: "casting_actors"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "call_sheet_cast_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      call_sheet_crew: {
        Row: {
          call_sheet_id: string
          call_time: string
          confirmation_status: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at: string
          crew_member_id: string
          hair_makeup_wardrobe_time: string | null
          id: string
          on_set_time: string | null
          production_id: string
          updated_at: string
        }
        Insert: {
          call_sheet_id: string
          call_time: string
          confirmation_status?: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at?: string
          crew_member_id: string
          hair_makeup_wardrobe_time?: string | null
          id?: string
          on_set_time?: string | null
          production_id: string
          updated_at?: string
        }
        Update: {
          call_sheet_id?: string
          call_time?: string
          confirmation_status?: Database["public"]["Enums"]["call_sheet_confirmation_status"]
          created_at?: string
          crew_member_id?: string
          hair_makeup_wardrobe_time?: string | null
          id?: string
          on_set_time?: string | null
          production_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_sheet_crew_call_sheet_id_production_id_fkey"
            columns: ["call_sheet_id", "production_id"]
            isOneToOne: false
            referencedRelation: "call_sheets"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "call_sheet_crew_crew_member_id_production_id_fkey"
            columns: ["crew_member_id", "production_id"]
            isOneToOne: false
            referencedRelation: "crew_members"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "call_sheet_crew_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      call_sheet_scenes: {
        Row: {
          call_sheet_id: string
          cast_requirements: string[]
          completion_status: Database["public"]["Enums"]["call_sheet_completion_status"]
          created_at: string
          crew_requirements: string[]
          description: string | null
          id: string
          position: number
          production_id: string
          scene_id: string
          scheduled_time: string | null
          updated_at: string
        }
        Insert: {
          call_sheet_id: string
          cast_requirements?: string[]
          completion_status?: Database["public"]["Enums"]["call_sheet_completion_status"]
          created_at?: string
          crew_requirements?: string[]
          description?: string | null
          id?: string
          position?: number
          production_id: string
          scene_id: string
          scheduled_time?: string | null
          updated_at?: string
        }
        Update: {
          call_sheet_id?: string
          cast_requirements?: string[]
          completion_status?: Database["public"]["Enums"]["call_sheet_completion_status"]
          created_at?: string
          crew_requirements?: string[]
          description?: string | null
          id?: string
          position?: number
          production_id?: string
          scene_id?: string
          scheduled_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_sheet_scenes_call_sheet_id_production_id_fkey"
            columns: ["call_sheet_id", "production_id"]
            isOneToOne: false
            referencedRelation: "call_sheets"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "call_sheet_scenes_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_sheet_scenes_scene_id_production_id_fkey"
            columns: ["scene_id", "production_id"]
            isOneToOne: false
            referencedRelation: "scenes"
            referencedColumns: ["id", "production_id"]
          },
        ]
      }
      call_sheets: {
        Row: {
          basecamp_location: string | null
          created_at: string
          created_by: string
          crew_call: string
          day_label: string
          estimated_wrap: string | null
          first_ad_notes: string | null
          first_shot: string | null
          id: string
          nearest_hospital: string | null
          production_id: string
          shooting_date: string
          status: Database["public"]["Enums"]["call_sheet_status"]
          sunset: string | null
          updated_at: string
          weather: string | null
        }
        Insert: {
          basecamp_location?: string | null
          created_at?: string
          created_by: string
          crew_call: string
          day_label: string
          estimated_wrap?: string | null
          first_ad_notes?: string | null
          first_shot?: string | null
          id?: string
          nearest_hospital?: string | null
          production_id: string
          shooting_date: string
          status?: Database["public"]["Enums"]["call_sheet_status"]
          sunset?: string | null
          updated_at?: string
          weather?: string | null
        }
        Update: {
          basecamp_location?: string | null
          created_at?: string
          created_by?: string
          crew_call?: string
          day_label?: string
          estimated_wrap?: string | null
          first_ad_notes?: string | null
          first_shot?: string | null
          id?: string
          nearest_hospital?: string | null
          production_id?: string
          shooting_date?: string
          status?: Database["public"]["Enums"]["call_sheet_status"]
          sunset?: string | null
          updated_at?: string
          weather?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "call_sheets_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      casting_actors: {
        Row: {
          age: number | null
          audition_notes: string | null
          character_role: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          instagram_url: string | null
          languages: string[]
          photo_mime_type: string | null
          photo_path: string | null
          photo_size_bytes: number | null
          photo_uploaded_at: string | null
          production_id: string
          status: Database["public"]["Enums"]["casting_status"]
          updated_at: string
        }
        Insert: {
          age?: number | null
          audition_notes?: string | null
          character_role?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by: string
          full_name: string
          id?: string
          instagram_url?: string | null
          languages?: string[]
          photo_mime_type?: string | null
          photo_path?: string | null
          photo_size_bytes?: number | null
          photo_uploaded_at?: string | null
          production_id: string
          status?: Database["public"]["Enums"]["casting_status"]
          updated_at?: string
        }
        Update: {
          age?: number | null
          audition_notes?: string | null
          character_role?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string
          full_name?: string
          id?: string
          instagram_url?: string | null
          languages?: string[]
          photo_mime_type?: string | null
          photo_path?: string | null
          photo_size_bytes?: number | null
          photo_uploaded_at?: string | null
          production_id?: string
          status?: Database["public"]["Enums"]["casting_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "casting_actors_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          channel_type: Database["public"]["Enums"]["channel_type"]
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        Insert: {
          channel_type?: Database["public"]["Enums"]["channel_type"]
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          production_id: string
          updated_at?: string
        }
        Update: {
          channel_type?: Database["public"]["Enums"]["channel_type"]
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          production_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channels_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      crew_members: {
        Row: {
          availability: Database["public"]["Enums"]["crew_availability"]
          avatar_path: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          currency: string | null
          day_rate: number | null
          department: Database["public"]["Enums"]["crew_department"]
          id: string
          name: string
          notes: string | null
          production_id: string
          production_member_id: string | null
          project_rate: number | null
          role_title: string
          updated_at: string
        }
        Insert: {
          availability?: Database["public"]["Enums"]["crew_availability"]
          avatar_path?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by: string
          currency?: string | null
          day_rate?: number | null
          department: Database["public"]["Enums"]["crew_department"]
          id?: string
          name: string
          notes?: string | null
          production_id: string
          production_member_id?: string | null
          project_rate?: number | null
          role_title: string
          updated_at?: string
        }
        Update: {
          availability?: Database["public"]["Enums"]["crew_availability"]
          avatar_path?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string
          currency?: string | null
          day_rate?: number | null
          department?: Database["public"]["Enums"]["crew_department"]
          id?: string
          name?: string
          notes?: string | null
          production_id?: string
          production_member_id?: string | null
          project_rate?: number | null
          role_title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crew_members_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crew_members_production_member_id_production_id_fkey"
            columns: ["production_member_id", "production_id"]
            isOneToOne: false
            referencedRelation: "production_members"
            referencedColumns: ["id", "production_id"]
          },
        ]
      }
      departments: {
        Row: {
          allocated_amount: number
          code: string
          created_at: string
          created_by: string
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        Insert: {
          allocated_amount?: number
          code: string
          created_at?: string
          created_by: string
          id?: string
          name: string
          production_id: string
          updated_at?: string
        }
        Update: {
          allocated_amount?: number
          code?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          production_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      edit_entries: {
        Row: {
          created_at: string
          created_by: string
          id: string
          notes: string | null
          production_id: string
          record_in: string | null
          record_out: string | null
          reel: string | null
          shot_id: string
          sort_order: number
          source_in: string | null
          source_out: string | null
          status: Database["public"]["Enums"]["edit_entry_status"]
          take_id: string | null
          transition: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          production_id: string
          record_in?: string | null
          record_out?: string | null
          reel?: string | null
          shot_id: string
          sort_order?: number
          source_in?: string | null
          source_out?: string | null
          status?: Database["public"]["Enums"]["edit_entry_status"]
          take_id?: string | null
          transition?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          production_id?: string
          record_in?: string | null
          record_out?: string | null
          reel?: string | null
          shot_id?: string
          sort_order?: number
          source_in?: string | null
          source_out?: string | null
          status?: Database["public"]["Enums"]["edit_entry_status"]
          take_id?: string | null
          transition?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "edit_entries_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edit_entries_shot_id_fkey"
            columns: ["shot_id"]
            isOneToOne: false
            referencedRelation: "shots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edit_entries_take_id_fkey"
            columns: ["take_id"]
            isOneToOne: false
            referencedRelation: "takes"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_claims: {
        Row: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        Insert: {
          amount: number
          category: string
          claimant_user_id: string
          created_at?: string
          department_id: string
          description: string
          id?: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename?: string | null
          receipt_mime_type?: string | null
          receipt_path?: string | null
          receipt_size_bytes?: number | null
          reimbursed_at?: string | null
          reimbursed_by?: string | null
          reimbursement_reference?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["expense_claim_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          claimant_user_id?: string
          created_at?: string
          department_id?: string
          description?: string
          id?: string
          payment_mode?: Database["public"]["Enums"]["expense_payment_mode"]
          production_id?: string
          receipt_filename?: string | null
          receipt_mime_type?: string | null
          receipt_path?: string | null
          receipt_size_bytes?: number | null
          reimbursed_at?: string | null
          reimbursed_by?: string | null
          reimbursement_reference?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["expense_claim_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_claims_department_id_production_id_fkey"
            columns: ["department_id", "production_id"]
            isOneToOne: false
            referencedRelation: "department_budget_totals"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "expense_claims_department_id_production_id_fkey"
            columns: ["department_id", "production_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "expense_claims_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          created_by: string
          email: string
          expires_at: string
          id: string
          production_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["production_role"]
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by: string
          email: string
          expires_at: string
          id?: string
          production_id: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["production_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          created_by?: string
          email?: string
          expires_at?: string
          id?: string
          production_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["production_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          author_id: string
          body: string
          channel_id: string
          created_at: string
          edited_at: string | null
          id: string
          parent_message_id: string | null
          production_id: string
          reply_count: number
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          channel_id: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_message_id?: string | null
          production_id: string
          reply_count?: number
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          channel_id?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          parent_message_id?: string | null
          production_id?: string
          reply_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_channel_id_production_id_fkey"
            columns: ["channel_id", "production_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "messages_parent_message_id_channel_id_fkey"
            columns: ["parent_message_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "channel_id"]
          },
          {
            foreignKeyName: "messages_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      moodboard_cards: {
        Row: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value: string | null
          content: string | null
          created_at: string
          created_by: string
          height: number
          id: string
          image_filename: string | null
          image_mime_type: string | null
          image_path: string | null
          image_size_bytes: number | null
          moodboard_id: string
          position_x: number
          position_y: number
          production_id: string
          updated_at: string
          version: number
          width: number
          z_index: number
        }
        Insert: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value?: string | null
          content?: string | null
          created_at?: string
          created_by: string
          height?: number
          id?: string
          image_filename?: string | null
          image_mime_type?: string | null
          image_path?: string | null
          image_size_bytes?: number | null
          moodboard_id: string
          position_x?: number
          position_y?: number
          production_id: string
          updated_at?: string
          version?: number
          width?: number
          z_index?: number
        }
        Update: {
          card_type?: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value?: string | null
          content?: string | null
          created_at?: string
          created_by?: string
          height?: number
          id?: string
          image_filename?: string | null
          image_mime_type?: string | null
          image_path?: string | null
          image_size_bytes?: number | null
          moodboard_id?: string
          position_x?: number
          position_y?: number
          production_id?: string
          updated_at?: string
          version?: number
          width?: number
          z_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "moodboard_cards_moodboard_id_production_id_fkey"
            columns: ["moodboard_id", "production_id"]
            isOneToOne: false
            referencedRelation: "moodboards"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "moodboard_cards_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      moodboards: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          production_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          production_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          production_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "moodboards_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          id: string
          in_app_notifications: boolean
          message_notifications: boolean
          production_id: string
          push_notifications: boolean
          unit_alert_notifications: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          in_app_notifications?: boolean
          message_notifications?: boolean
          production_id: string
          push_notifications?: boolean
          unit_alert_notifications?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          in_app_notifications?: boolean
          message_notifications?: boolean
          production_id?: string
          push_notifications?: boolean
          unit_alert_notifications?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string
          channel_id: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          message_id: string | null
          production_id: string
          pushed_at: string | null
          read_at: string | null
          recipient_id: string
          title: string
          unit_alert_id: string | null
        }
        Insert: {
          actor_id?: string | null
          body: string
          channel_id?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          message_id?: string | null
          production_id: string
          pushed_at?: string | null
          read_at?: string | null
          recipient_id: string
          title: string
          unit_alert_id?: string | null
        }
        Update: {
          actor_id?: string | null
          body?: string
          channel_id?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          message_id?: string | null
          production_id?: string
          pushed_at?: string | null
          read_at?: string | null
          recipient_id?: string
          title?: string
          unit_alert_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_unit_alert_id_fkey"
            columns: ["unit_alert_id"]
            isOneToOne: false
            referencedRelation: "unit_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      production_budgets: {
        Row: {
          created_at: string
          id: string
          production_id: string
          updated_at: string
          vfx_cap: number
          vfx_contingency_percent: number
        }
        Insert: {
          created_at?: string
          id?: string
          production_id: string
          updated_at?: string
          vfx_cap?: number
          vfx_contingency_percent?: number
        }
        Update: {
          created_at?: string
          id?: string
          production_id?: string
          updated_at?: string
          vfx_cap?: number
          vfx_contingency_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_budgets_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: true
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      production_events: {
        Row: {
          actor_id: string | null
          event_type: string
          id: string
          occurred_at: string
          payload: Json
          production_id: string | null
        }
        Insert: {
          actor_id?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          payload?: Json
          production_id?: string | null
        }
        Update: {
          actor_id?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          payload?: Json
          production_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_events_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      production_members: {
        Row: {
          created_at: string
          created_by: string
          id: string
          joined_at: string
          production_id: string
          role: Database["public"]["Enums"]["production_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          joined_at?: string
          production_id: string
          role: Database["public"]["Enums"]["production_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          joined_at?: string
          production_id?: string
          role?: Database["public"]["Enums"]["production_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_members_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      productions: {
        Row: {
          created_at: string
          created_by: string
          id: string
          logline: string | null
          name: string
          slug: string
          status: Database["public"]["Enums"]["production_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          logline?: string | null
          name: string
          slug: string
          status?: Database["public"]["Enums"]["production_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          logline?: string | null
          name?: string
          slug?: string
          status?: Database["public"]["Enums"]["production_status"]
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name: string
          email: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          device_name: string | null
          id: string
          last_seen_at: string
          platform: Database["public"]["Enums"]["push_platform"]
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          device_name?: string | null
          id?: string
          last_seen_at?: string
          platform: Database["public"]["Enums"]["push_platform"]
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_name?: string | null
          id?: string
          last_seen_at?: string
          platform?: Database["public"]["Enums"]["push_platform"]
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scenes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          location: string | null
          production_id: string
          scene_number: string
          script_notes: string | null
          slugline: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          location?: string | null
          production_id: string
          scene_number: string
          script_notes?: string | null
          slugline: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          location?: string | null
          production_id?: string
          scene_number?: string
          script_notes?: string | null
          slugline?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scenes_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      shots: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          camera_roll_card: string | null
          continuity_notes: string | null
          created_at: string
          created_by: string
          description: string
          estimated_vfx_cost: number | null
          framing: string | null
          id: string
          lens_rig: string | null
          production_id: string
          production_method: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          camera_roll_card?: string | null
          continuity_notes?: string | null
          created_at?: string
          created_by: string
          description: string
          estimated_vfx_cost?: number | null
          framing?: string | null
          id?: string
          lens_rig?: string | null
          production_id: string
          production_method?: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status?: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          camera_roll_card?: string | null
          continuity_notes?: string | null
          created_at?: string
          created_by?: string
          description?: string
          estimated_vfx_cost?: number | null
          framing?: string | null
          id?: string
          lens_rig?: string | null
          production_id?: string
          production_method?: Database["public"]["Enums"]["production_method"]
          scene_id?: string
          shooting_status?: Database["public"]["Enums"]["shooting_status"]
          shot_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shots_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shots_scene_id_fkey"
            columns: ["scene_id"]
            isOneToOne: false
            referencedRelation: "scenes"
            referencedColumns: ["id"]
          },
        ]
      }
      takes: {
        Row: {
          camera_identifier: string | null
          clip_filename: string
          created_at: string
          created_by: string
          id: string
          is_final: boolean
          production_id: string
          recording_metadata: Json | null
          shot_id: string
          take_notes: string | null
          take_number: number
          updated_at: string
        }
        Insert: {
          camera_identifier?: string | null
          clip_filename: string
          created_at?: string
          created_by: string
          id?: string
          is_final?: boolean
          production_id: string
          recording_metadata?: Json | null
          shot_id: string
          take_notes?: string | null
          take_number: number
          updated_at?: string
        }
        Update: {
          camera_identifier?: string | null
          clip_filename?: string
          created_at?: string
          created_by?: string
          id?: string
          is_final?: boolean
          production_id?: string
          recording_metadata?: Json | null
          shot_id?: string
          take_notes?: string | null
          take_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "takes_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "takes_shot_id_fkey"
            columns: ["shot_id"]
            isOneToOne: false
            referencedRelation: "shots"
            referencedColumns: ["id"]
          },
        ]
      }
      task_assignees: {
        Row: {
          created_at: string
          crew_member_id: string
          id: string
          production_id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          crew_member_id: string
          id?: string
          production_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          crew_member_id?: string
          id?: string
          production_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignees_crew_member_id_production_id_fkey"
            columns: ["crew_member_id", "production_id"]
            isOneToOne: false
            referencedRelation: "crew_members"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "task_assignees_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_production_id_fkey"
            columns: ["task_id", "production_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id", "production_id"]
          },
        ]
      }
      task_categories: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_default: boolean
          name: string
          production_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_default?: boolean
          name: string
          production_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_default?: boolean
          name?: string
          production_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_categories_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      task_steps: {
        Row: {
          created_at: string
          id: string
          is_completed: boolean
          label: string
          position: number
          production_id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_completed?: boolean
          label: string
          position: number
          production_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_completed?: boolean
          label?: string
          position?: number
          production_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_steps_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_steps_task_id_production_id_fkey"
            columns: ["task_id", "production_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id", "production_id"]
          },
        ]
      }
      tasks: {
        Row: {
          category_id: string
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          production_id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          production_id: string
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          production_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_category_id_production_id_fkey"
            columns: ["category_id", "production_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id", "production_id"]
          },
          {
            foreignKeyName: "tasks_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_alerts: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          production_id: string
          severity: Database["public"]["Enums"]["alert_severity"]
          title: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by: string
          id?: string
          production_id: string
          severity?: Database["public"]["Enums"]["alert_severity"]
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          production_id?: string
          severity?: Database["public"]["Enums"]["alert_severity"]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_alerts_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      department_budget_totals: {
        Row: {
          allocated_amount: number | null
          code: string | null
          created_at: string | null
          id: string | null
          name: string | null
          production_id: string | null
          spent_amount: number | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_production_invitation: {
        Args: { raw_token: string }
        Returns: {
          assigned_role: Database["public"]["Enums"]["production_role"]
          invitation_id: string
          production_id: string
        }[]
      }
      approve_expense_claim: {
        Args: {
          new_review_note: string
          target_expense_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_shot: {
        Args: {
          target_production_id: string
          target_shot_id: string
          target_take_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          camera_roll_card: string | null
          continuity_notes: string | null
          created_at: string
          created_by: string
          description: string
          estimated_vfx_cost: number | null
          framing: string | null
          id: string
          lens_rig: string | null
          production_id: string
          production_method: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attach_expense_receipt: {
        Args: {
          new_receipt_filename: string
          new_receipt_mime_type: string
          new_receipt_path: string
          new_receipt_size_bytes: number
          target_expense_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attach_moodboard_card_image: {
        Args: {
          new_image_filename: string
          new_image_mime_type: string
          new_image_path: string
          new_image_size_bytes: number
          target_card_id: string
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value: string | null
          content: string | null
          created_at: string
          created_by: string
          height: number
          id: string
          image_filename: string | null
          image_mime_type: string | null
          image_path: string | null
          image_size_bytes: number | null
          moodboard_id: string
          position_x: number
          position_y: number
          production_id: string
          updated_at: string
          version: number
          width: number
          z_index: number
        }
        SetofOptions: {
          from: "*"
          to: "moodboard_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_call_sheet: {
        Args: {
          call_sheet_basecamp_location?: string
          call_sheet_cast?: Json
          call_sheet_crew?: Json
          call_sheet_crew_call: string
          call_sheet_day_label: string
          call_sheet_estimated_wrap?: string
          call_sheet_first_ad_notes?: string
          call_sheet_first_shot?: string
          call_sheet_nearest_hospital?: string
          call_sheet_scenes?: Json
          call_sheet_shooting_date: string
          call_sheet_status?: Database["public"]["Enums"]["call_sheet_status"]
          call_sheet_sunset?: string
          call_sheet_weather?: string
          target_production_id: string
        }
        Returns: {
          basecamp_location: string | null
          created_at: string
          created_by: string
          crew_call: string
          day_label: string
          estimated_wrap: string | null
          first_ad_notes: string | null
          first_shot: string | null
          id: string
          nearest_hospital: string | null
          production_id: string
          shooting_date: string
          status: Database["public"]["Enums"]["call_sheet_status"]
          sunset: string | null
          updated_at: string
          weather: string | null
        }
        SetofOptions: {
          from: "*"
          to: "call_sheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_casting_actor: {
        Args: {
          actor_age?: number
          actor_audition_notes?: string
          actor_character_role?: string
          actor_contact_email?: string
          actor_contact_phone?: string
          actor_full_name: string
          actor_instagram_url?: string
          actor_languages?: string[]
          actor_status?: Database["public"]["Enums"]["casting_status"]
          target_production_id: string
        }
        Returns: {
          age: number | null
          audition_notes: string | null
          character_role: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          instagram_url: string | null
          languages: string[]
          photo_mime_type: string | null
          photo_path: string | null
          photo_size_bytes: number | null
          photo_uploaded_at: string | null
          production_id: string
          status: Database["public"]["Enums"]["casting_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "casting_actors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_channel: {
        Args: {
          new_channel_type: Database["public"]["Enums"]["channel_type"]
          new_description: string
          new_name: string
          target_production_id: string
        }
        Returns: {
          channel_type: Database["public"]["Enums"]["channel_type"]
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "channels"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_crew_member: {
        Args: {
          crew_availability?: Database["public"]["Enums"]["crew_availability"]
          crew_avatar_path?: string
          crew_contact_email?: string
          crew_contact_phone?: string
          crew_currency?: string
          crew_day_rate?: number
          crew_department: Database["public"]["Enums"]["crew_department"]
          crew_name: string
          crew_notes?: string
          crew_production_member_id?: string
          crew_project_rate?: number
          crew_role_title: string
          target_production_id: string
        }
        Returns: {
          availability: Database["public"]["Enums"]["crew_availability"]
          avatar_path: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          currency: string | null
          day_rate: number | null
          department: Database["public"]["Enums"]["crew_department"]
          id: string
          name: string
          notes: string | null
          production_id: string
          production_member_id: string | null
          project_rate: number | null
          role_title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "crew_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_department: {
        Args: {
          new_allocated_amount: number
          new_code: string
          new_name: string
          target_production_id: string
        }
        Returns: {
          allocated_amount: number
          code: string
          created_at: string
          created_by: string
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "departments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_edit_entry: {
        Args: {
          entry_notes?: string
          entry_record_in?: string
          entry_record_out?: string
          entry_reel?: string
          entry_sort_order?: number
          entry_source_in?: string
          entry_source_out?: string
          entry_status?: Database["public"]["Enums"]["edit_entry_status"]
          entry_transition?: string
          target_production_id: string
          target_shot_id: string
          target_take_id?: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          notes: string | null
          production_id: string
          record_in: string | null
          record_out: string | null
          reel: string | null
          shot_id: string
          sort_order: number
          source_in: string | null
          source_out: string | null
          status: Database["public"]["Enums"]["edit_entry_status"]
          take_id: string | null
          transition: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "edit_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_expense_claim: {
        Args: {
          new_amount: number
          new_category: string
          new_description: string
          new_payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          target_department_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_message: {
        Args: {
          new_body: string
          target_channel_id: string
          target_production_id: string
        }
        Returns: {
          author_id: string
          body: string
          channel_id: string
          created_at: string
          edited_at: string | null
          id: string
          parent_message_id: string | null
          production_id: string
          reply_count: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_moodboard: {
        Args: {
          new_description: string
          new_title: string
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          production_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "moodboards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_moodboard_card: {
        Args: {
          new_card_type: Database["public"]["Enums"]["moodboard_card_type"]
          new_colour_value: string
          new_content: string
          new_height: number
          new_position_x: number
          new_position_y: number
          new_width: number
          new_z_index: number
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value: string | null
          content: string | null
          created_at: string
          created_by: string
          height: number
          id: string
          image_filename: string | null
          image_mime_type: string | null
          image_path: string | null
          image_size_bytes: number | null
          moodboard_id: string
          position_x: number
          position_y: number
          production_id: string
          updated_at: string
          version: number
          width: number
          z_index: number
        }
        SetofOptions: {
          from: "*"
          to: "moodboard_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_production: {
        Args: {
          production_logline?: string
          production_name: string
          production_slug: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          logline: string | null
          name: string
          slug: string
          status: Database["public"]["Enums"]["production_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "productions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_production_invitation: {
        Args: {
          invitation_email: string
          invitation_expires_at: string
          invitation_role: Database["public"]["Enums"]["production_role"]
          invitation_token_hash: string
          target_production_id: string
        }
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          created_by: string
          email: string
          expires_at: string
          id: string
          production_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["production_role"]
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_scene: {
        Args: {
          scene_location?: string
          scene_number: string
          scene_script_notes?: string
          scene_slugline: string
          scene_sort_order?: number
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          location: string | null
          production_id: string
          scene_number: string
          script_notes: string | null
          slugline: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "scenes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_shot: {
        Args: {
          camera_roll_card?: string
          continuity_notes?: string
          description: string
          framing?: string
          lens_rig?: string
          production_method?: Database["public"]["Enums"]["production_method"]
          shot_number: string
          target_production_id: string
          target_scene_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          camera_roll_card: string | null
          continuity_notes: string | null
          created_at: string
          created_by: string
          description: string
          estimated_vfx_cost: number | null
          framing: string | null
          id: string
          lens_rig: string | null
          production_id: string
          production_method: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_take: {
        Args: {
          camera_identifier?: string
          clip_filename: string
          recording_metadata?: Json
          take_is_final?: boolean
          take_notes?: string
          take_number: number
          target_production_id: string
          target_shot_id: string
        }
        Returns: {
          camera_identifier: string | null
          clip_filename: string
          created_at: string
          created_by: string
          id: string
          is_final: boolean
          production_id: string
          recording_metadata: Json | null
          shot_id: string
          take_notes: string | null
          take_number: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "takes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_task: {
        Args: {
          assignee_crew_ids?: string[]
          target_production_id: string
          task_category_id: string
          task_description?: string
          task_due_date?: string
          task_status?: Database["public"]["Enums"]["task_status"]
          task_steps?: Json
          task_title: string
        }
        Returns: {
          category_id: string
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          production_id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_task_category: {
        Args: {
          category_name: string
          category_sort_order?: number
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          is_default: boolean
          name: string
          production_id: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "task_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_unit_alert: {
        Args: {
          alert_body: string
          alert_severity: Database["public"]["Enums"]["alert_severity"]
          alert_title: string
          target_production_id: string
        }
        Returns: {
          body: string
          created_at: string
          created_by: string
          id: string
          production_id: string
          severity: Database["public"]["Enums"]["alert_severity"]
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "unit_alerts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_call_sheet: {
        Args: { target_call_sheet_id: string; target_production_id: string }
        Returns: string
      }
      delete_casting_actor: {
        Args: { target_actor_id: string; target_production_id: string }
        Returns: string
      }
      delete_casting_actor_photo: {
        Args: { target_actor_id: string; target_production_id: string }
        Returns: {
          age: number | null
          audition_notes: string | null
          character_role: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          instagram_url: string | null
          languages: string[]
          photo_mime_type: string | null
          photo_path: string | null
          photo_size_bytes: number | null
          photo_uploaded_at: string | null
          production_id: string
          status: Database["public"]["Enums"]["casting_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "casting_actors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_channel: {
        Args: { target_channel_id: string; target_production_id: string }
        Returns: string
      }
      delete_crew_member: {
        Args: { target_crew_member_id: string; target_production_id: string }
        Returns: string
      }
      delete_department: {
        Args: { target_department_id: string; target_production_id: string }
        Returns: string
      }
      delete_edit_entry: {
        Args: { target_entry_id: string; target_production_id: string }
        Returns: string
      }
      delete_expense_claim: {
        Args: { target_expense_id: string; target_production_id: string }
        Returns: string
      }
      delete_message: {
        Args: {
          target_channel_id: string
          target_message_id: string
          target_production_id: string
        }
        Returns: string
      }
      delete_moodboard: {
        Args: { target_moodboard_id: string; target_production_id: string }
        Returns: string
      }
      delete_moodboard_card: {
        Args: {
          target_card_id: string
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: string
      }
      delete_production: {
        Args: { target_production_id: string }
        Returns: string
      }
      delete_push_token: {
        Args: { target_push_token_id: string }
        Returns: string
      }
      delete_scene: {
        Args: { target_production_id: string; target_scene_id: string }
        Returns: string
      }
      delete_shot: {
        Args: { target_production_id: string; target_shot_id: string }
        Returns: string
      }
      delete_take: {
        Args: { target_production_id: string; target_take_id: string }
        Returns: string
      }
      delete_task: {
        Args: { target_production_id: string; target_task_id: string }
        Returns: string
      }
      delete_task_category: {
        Args: { target_category_id: string; target_production_id: string }
        Returns: string
      }
      duplicate_call_sheet: {
        Args: {
          new_day_label?: string
          new_shooting_date?: string
          source_call_sheet_id: string
          target_production_id: string
        }
        Returns: {
          basecamp_location: string | null
          created_at: string
          created_by: string
          crew_call: string
          day_label: string
          estimated_wrap: string | null
          first_ad_notes: string | null
          first_shot: string | null
          id: string
          nearest_hospital: string | null
          production_id: string
          shooting_date: string
          status: Database["public"]["Enums"]["call_sheet_status"]
          sunset: string | null
          updated_at: string
          weather: string | null
        }
        SetofOptions: {
          from: "*"
          to: "call_sheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_all_notifications_read: {
        Args: { target_production_id: string }
        Returns: number
      }
      mark_notification_read: {
        Args: { target_notification_id: string; target_production_id: string }
        Returns: string
      }
      move_moodboard_card: {
        Args: {
          expected_version: number
          new_position_x: number
          new_position_y: number
          new_z_index: number
          target_card_id: string
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value: string | null
          content: string | null
          created_at: string
          created_by: string
          height: number
          id: string
          image_filename: string | null
          image_mime_type: string | null
          image_path: string | null
          image_size_bytes: number | null
          moodboard_id: string
          position_x: number
          position_y: number
          production_id: string
          updated_at: string
          version: number
          width: number
          z_index: number
        }
        SetofOptions: {
          from: "*"
          to: "moodboard_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_push_token: {
        Args: {
          new_device_name: string
          new_platform: Database["public"]["Enums"]["push_platform"]
          new_token: string
        }
        Returns: {
          created_at: string
          device_name: string | null
          id: string
          last_seen_at: string
          platform: Database["public"]["Enums"]["push_platform"]
          token: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "push_tokens"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reimburse_expense_claim: {
        Args: {
          new_reimbursement_reference: string
          target_expense_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reject_expense_claim: {
        Args: {
          new_review_note: string
          target_expense_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remove_production_member: {
        Args: { target_member_id: string; target_production_id: string }
        Returns: string
      }
      reply_to_message: {
        Args: {
          new_body: string
          target_channel_id: string
          target_message_id: string
          target_production_id: string
        }
        Returns: {
          author_id: string
          body: string
          channel_id: string
          created_at: string
          edited_at: string | null
          id: string
          parent_message_id: string | null
          production_id: string
          reply_count: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_shot_vfx_estimate: {
        Args: {
          new_estimated_vfx_cost: number
          target_production_id: string
          target_shot_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          camera_roll_card: string | null
          continuity_notes: string | null
          created_at: string
          created_by: string
          description: string
          estimated_vfx_cost: number | null
          framing: string | null
          id: string
          lens_rig: string | null
          production_id: string
          production_method: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_call_sheet: {
        Args: {
          new_basecamp_location: string
          new_cast: Json
          new_crew: Json
          new_crew_call: string
          new_day_label: string
          new_estimated_wrap: string
          new_first_ad_notes: string
          new_first_shot: string
          new_nearest_hospital: string
          new_scenes: Json
          new_shooting_date: string
          new_status: Database["public"]["Enums"]["call_sheet_status"]
          new_sunset: string
          new_weather: string
          target_call_sheet_id: string
          target_production_id: string
        }
        Returns: {
          basecamp_location: string | null
          created_at: string
          created_by: string
          crew_call: string
          day_label: string
          estimated_wrap: string | null
          first_ad_notes: string | null
          first_shot: string | null
          id: string
          nearest_hospital: string | null
          production_id: string
          shooting_date: string
          status: Database["public"]["Enums"]["call_sheet_status"]
          sunset: string | null
          updated_at: string
          weather: string | null
        }
        SetofOptions: {
          from: "*"
          to: "call_sheets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_casting_actor: {
        Args: {
          new_age: number
          new_audition_notes: string
          new_character_role: string
          new_contact_email: string
          new_contact_phone: string
          new_full_name: string
          new_instagram_url: string
          new_languages: string[]
          new_status: Database["public"]["Enums"]["casting_status"]
          target_actor_id: string
          target_production_id: string
        }
        Returns: {
          age: number | null
          audition_notes: string | null
          character_role: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          instagram_url: string | null
          languages: string[]
          photo_mime_type: string | null
          photo_path: string | null
          photo_size_bytes: number | null
          photo_uploaded_at: string | null
          production_id: string
          status: Database["public"]["Enums"]["casting_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "casting_actors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_casting_actor_photo: {
        Args: {
          new_photo_mime_type: string
          new_photo_path: string
          new_photo_size_bytes: number
          new_photo_uploaded_at: string
          target_actor_id: string
          target_production_id: string
        }
        Returns: {
          age: number | null
          audition_notes: string | null
          character_role: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          full_name: string
          id: string
          instagram_url: string | null
          languages: string[]
          photo_mime_type: string | null
          photo_path: string | null
          photo_size_bytes: number | null
          photo_uploaded_at: string | null
          production_id: string
          status: Database["public"]["Enums"]["casting_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "casting_actors"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_channel: {
        Args: {
          new_channel_type: Database["public"]["Enums"]["channel_type"]
          new_description: string
          new_name: string
          target_channel_id: string
          target_production_id: string
        }
        Returns: {
          channel_type: Database["public"]["Enums"]["channel_type"]
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "channels"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_crew_availability: {
        Args: {
          new_availability: Database["public"]["Enums"]["crew_availability"]
          target_crew_member_id: string
          target_production_id: string
        }
        Returns: {
          availability: Database["public"]["Enums"]["crew_availability"]
          avatar_path: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          currency: string | null
          day_rate: number | null
          department: Database["public"]["Enums"]["crew_department"]
          id: string
          name: string
          notes: string | null
          production_id: string
          production_member_id: string | null
          project_rate: number | null
          role_title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "crew_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_crew_member: {
        Args: {
          new_availability: Database["public"]["Enums"]["crew_availability"]
          new_avatar_path: string
          new_contact_email: string
          new_contact_phone: string
          new_currency: string
          new_day_rate: number
          new_department: Database["public"]["Enums"]["crew_department"]
          new_name: string
          new_notes: string
          new_production_member_id: string
          new_project_rate: number
          new_role_title: string
          target_crew_member_id: string
          target_production_id: string
        }
        Returns: {
          availability: Database["public"]["Enums"]["crew_availability"]
          avatar_path: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          currency: string | null
          day_rate: number | null
          department: Database["public"]["Enums"]["crew_department"]
          id: string
          name: string
          notes: string | null
          production_id: string
          production_member_id: string | null
          project_rate: number | null
          role_title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "crew_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_department: {
        Args: {
          new_allocated_amount: number
          new_code: string
          new_name: string
          target_department_id: string
          target_production_id: string
        }
        Returns: {
          allocated_amount: number
          code: string
          created_at: string
          created_by: string
          id: string
          name: string
          production_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "departments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_edit_entry: {
        Args: {
          new_notes: string
          new_record_in: string
          new_record_out: string
          new_reel: string
          new_shot_id: string
          new_sort_order: number
          new_source_in: string
          new_source_out: string
          new_status: Database["public"]["Enums"]["edit_entry_status"]
          new_take_id: string
          new_transition: string
          target_entry_id: string
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          notes: string | null
          production_id: string
          record_in: string | null
          record_out: string | null
          reel: string | null
          shot_id: string
          sort_order: number
          source_in: string | null
          source_out: string | null
          status: Database["public"]["Enums"]["edit_entry_status"]
          take_id: string | null
          transition: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "edit_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_expense_claim: {
        Args: {
          new_amount: number
          new_category: string
          new_department_id: string
          new_description: string
          new_payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          target_expense_id: string
          target_production_id: string
        }
        Returns: {
          amount: number
          category: string
          claimant_user_id: string
          created_at: string
          department_id: string
          description: string
          id: string
          payment_mode: Database["public"]["Enums"]["expense_payment_mode"]
          production_id: string
          receipt_filename: string | null
          receipt_mime_type: string | null
          receipt_path: string | null
          receipt_size_bytes: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_reference: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["expense_claim_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "expense_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_message: {
        Args: {
          new_body: string
          target_channel_id: string
          target_message_id: string
          target_production_id: string
        }
        Returns: {
          author_id: string
          body: string
          channel_id: string
          created_at: string
          edited_at: string | null
          id: string
          parent_message_id: string | null
          production_id: string
          reply_count: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_moodboard: {
        Args: {
          new_description: string
          new_title: string
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          production_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "moodboards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_moodboard_card: {
        Args: {
          expected_version: number
          new_colour_value: string
          new_content: string
          new_height: number
          new_position_x: number
          new_position_y: number
          new_width: number
          new_z_index: number
          target_card_id: string
          target_moodboard_id: string
          target_production_id: string
        }
        Returns: {
          card_type: Database["public"]["Enums"]["moodboard_card_type"]
          colour_value: string | null
          content: string | null
          created_at: string
          created_by: string
          height: number
          id: string
          image_filename: string | null
          image_mime_type: string | null
          image_path: string | null
          image_size_bytes: number | null
          moodboard_id: string
          position_x: number
          position_y: number
          production_id: string
          updated_at: string
          version: number
          width: number
          z_index: number
        }
        SetofOptions: {
          from: "*"
          to: "moodboard_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_production: {
        Args: {
          clear_logline?: boolean
          new_logline?: string
          new_name?: string
          new_slug?: string
          new_status?: Database["public"]["Enums"]["production_status"]
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          logline: string | null
          name: string
          slug: string
          status: Database["public"]["Enums"]["production_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "productions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_production_budget: {
        Args: {
          new_vfx_cap: number
          new_vfx_contingency_percent: number
          target_production_id: string
        }
        Returns: {
          created_at: string
          id: string
          production_id: string
          updated_at: string
          vfx_cap: number
          vfx_contingency_percent: number
        }
        SetofOptions: {
          from: "*"
          to: "production_budgets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_production_member_role: {
        Args: {
          new_role: Database["public"]["Enums"]["production_role"]
          target_member_id: string
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          joined_at: string
          production_id: string
          role: Database["public"]["Enums"]["production_role"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "production_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_scene: {
        Args: {
          new_location: string
          new_scene_number: string
          new_script_notes: string
          new_slugline: string
          new_sort_order: number
          target_production_id: string
          target_scene_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          location: string | null
          production_id: string
          scene_number: string
          script_notes: string | null
          slugline: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "scenes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_shot: {
        Args: {
          new_approved_at: string
          new_approved_by: string
          new_camera_roll_card: string
          new_continuity_notes: string
          new_description: string
          new_framing: string
          new_lens_rig: string
          new_production_method: Database["public"]["Enums"]["production_method"]
          new_scene_id: string
          new_shooting_status: Database["public"]["Enums"]["shooting_status"]
          new_shot_number: string
          target_production_id: string
          target_shot_id: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          camera_roll_card: string | null
          continuity_notes: string | null
          created_at: string
          created_by: string
          description: string
          estimated_vfx_cost: number | null
          framing: string | null
          id: string
          lens_rig: string | null
          production_id: string
          production_method: Database["public"]["Enums"]["production_method"]
          scene_id: string
          shooting_status: Database["public"]["Enums"]["shooting_status"]
          shot_number: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "shots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_take: {
        Args: {
          new_camera_identifier: string
          new_clip_filename: string
          new_is_final: boolean
          new_recording_metadata: Json
          new_shot_id: string
          new_take_notes: string
          new_take_number: number
          target_production_id: string
          target_take_id: string
        }
        Returns: {
          camera_identifier: string | null
          clip_filename: string
          created_at: string
          created_by: string
          id: string
          is_final: boolean
          production_id: string
          recording_metadata: Json | null
          shot_id: string
          take_notes: string | null
          take_number: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "takes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_task: {
        Args: {
          new_assignee_crew_ids: string[]
          new_category_id: string
          new_description: string
          new_due_date: string
          new_status: Database["public"]["Enums"]["task_status"]
          new_task_steps: Json
          new_title: string
          target_production_id: string
          target_task_id: string
        }
        Returns: {
          category_id: string
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          production_id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_task_category: {
        Args: {
          new_name: string
          new_sort_order: number
          target_category_id: string
          target_production_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          is_default: boolean
          name: string
          production_id: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "task_categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_notification_preferences: {
        Args: {
          new_in_app_notifications: boolean
          new_message_notifications: boolean
          new_push_notifications: boolean
          new_unit_alert_notifications: boolean
          target_production_id: string
        }
        Returns: {
          created_at: string
          id: string
          in_app_notifications: boolean
          message_notifications: boolean
          production_id: string
          push_notifications: boolean
          unit_alert_notifications: boolean
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "notification_preferences"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      alert_severity: "INFO" | "WARNING" | "CRITICAL"
      call_sheet_completion_status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED"
      call_sheet_confirmation_status: "PENDING" | "CONFIRMED" | "DECLINED"
      call_sheet_status: "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED"
      casting_status:
        | "NOT_REACHED_OUT"
        | "REACHED_OUT"
        | "AVAILABLE"
        | "IN_CONSIDERATION"
        | "SELECTED"
        | "REJECTED"
      channel_type: "GENERAL" | "ANNOUNCEMENTS"
      crew_availability: "AVAILABLE" | "LIMITED" | "UNAVAILABLE"
      crew_department:
        | "DIRECTION"
        | "CAMERA"
        | "LIGHTING"
        | "SOUND"
        | "MAKEUP"
        | "COSTUME"
        | "ART_DIRECTION"
        | "EDITING"
        | "VFX"
        | "PRODUCTION"
        | "MARKETING"
      edit_entry_status: "PENDING" | "SELECTED" | "REJECTED" | "ARCHIVED"
      expense_claim_status: "PENDING" | "APPROVED" | "REIMBURSED" | "REJECTED"
      expense_payment_mode: "UPI" | "CASH" | "CARD"
      invitation_status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED"
      moodboard_card_type: "IMAGE" | "TEXT" | "COLOUR_SWATCH"
      notification_kind: "MESSAGE" | "UNIT_ALERT"
      production_method: "PRACTICAL" | "HYBRID" | "FULL_VFX"
      production_role:
        | "OWNER"
        | "PRODUCER"
        | "DIRECTOR"
        | "FIRST_ASSISTANT_DIRECTOR"
        | "EDITOR"
        | "DOP"
        | "CAMERA"
        | "DIT"
        | "LINE_PRODUCER"
        | "CREW_MEMBER"
      production_status: "ACTIVE" | "ARCHIVED"
      push_platform: "IOS" | "ANDROID"
      shooting_status: "YET_TO_SHOOT" | "ONGOING" | "FINAL_OK" | "RETAKE"
      task_status:
        | "TODO"
        | "IN_PROGRESS"
        | "BLOCKED"
        | "COMPLETED"
        | "CANCELLED"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      alert_severity: ["INFO", "WARNING", "CRITICAL"],
      call_sheet_completion_status: ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"],
      call_sheet_confirmation_status: ["PENDING", "CONFIRMED", "DECLINED"],
      call_sheet_status: ["DRAFT", "PUBLISHED", "COMPLETED", "CANCELLED"],
      casting_status: [
        "NOT_REACHED_OUT",
        "REACHED_OUT",
        "AVAILABLE",
        "IN_CONSIDERATION",
        "SELECTED",
        "REJECTED",
      ],
      channel_type: ["GENERAL", "ANNOUNCEMENTS"],
      crew_availability: ["AVAILABLE", "LIMITED", "UNAVAILABLE"],
      crew_department: [
        "DIRECTION",
        "CAMERA",
        "LIGHTING",
        "SOUND",
        "MAKEUP",
        "COSTUME",
        "ART_DIRECTION",
        "EDITING",
        "VFX",
        "PRODUCTION",
        "MARKETING",
      ],
      edit_entry_status: ["PENDING", "SELECTED", "REJECTED", "ARCHIVED"],
      expense_claim_status: ["PENDING", "APPROVED", "REIMBURSED", "REJECTED"],
      expense_payment_mode: ["UPI", "CASH", "CARD"],
      invitation_status: ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"],
      moodboard_card_type: ["IMAGE", "TEXT", "COLOUR_SWATCH"],
      notification_kind: ["MESSAGE", "UNIT_ALERT"],
      production_method: ["PRACTICAL", "HYBRID", "FULL_VFX"],
      production_role: [
        "OWNER",
        "PRODUCER",
        "DIRECTOR",
        "FIRST_ASSISTANT_DIRECTOR",
        "EDITOR",
        "DOP",
        "CAMERA",
        "DIT",
        "LINE_PRODUCER",
        "CREW_MEMBER",
      ],
      production_status: ["ACTIVE", "ARCHIVED"],
      push_platform: ["IOS", "ANDROID"],
      shooting_status: ["YET_TO_SHOOT", "ONGOING", "FINAL_OK", "RETAKE"],
      task_status: ["TODO", "IN_PROGRESS", "BLOCKED", "COMPLETED", "CANCELLED"],
    },
  },
} as const

