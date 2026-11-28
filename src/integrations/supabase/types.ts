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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      beliefs: {
        Row: {
          concept_id: string
          evidence: Json
          id: string
          last_reinforced_at: string
          session_id: string
          statement: string
          status: string
          strength: number
        }
        Insert: {
          concept_id: string
          evidence?: Json
          id?: string
          last_reinforced_at?: string
          session_id: string
          statement: string
          status: string
          strength: number
        }
        Update: {
          concept_id?: string
          evidence?: Json
          id?: string
          last_reinforced_at?: string
          session_id?: string
          statement?: string
          status?: string
          strength?: number
        }
        Relationships: [
          {
            foreignKeyName: "beliefs_concept_id_fkey"
            columns: ["concept_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beliefs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_owners: {
        Row: {
          created_at: string
          credential_hash: string
          id: string
          revoked_at: string | null
        }
        Insert: {
          created_at?: string
          credential_hash: string
          id?: string
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          credential_hash?: string
          id?: string
          revoked_at?: string | null
        }
        Relationships: []
      }
      concept_links: {
        Row: {
          from_id: string
          id: string
          session_id: string
          strength: number
          to_id: string
        }
        Insert: {
          from_id: string
          id?: string
          session_id: string
          strength: number
          to_id: string
        }
        Update: {
          from_id?: string
          id?: string
          session_id?: string
          strength?: number
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "concept_links_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_links_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "concept_links_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      concepts: {
        Row: {
          browser_owner_id: string
          id: string
          label: string
          subject: string
        }
        Insert: {
          browser_owner_id: string
          id?: string
          label: string
          subject: string
        }
        Update: {
          browser_owner_id?: string
          id?: string
          label?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "concepts_browser_owner_id_fkey"
            columns: ["browser_owner_id"]
            isOneToOne: false
            referencedRelation: "browser_owners"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: Json | null
          request_id: string
          role: string
          sequence: number
          session_id: string
          state: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          request_id: string
          role: string
          sequence: number
          session_id: string
          state?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          request_id?: string
          role?: string
          sequence?: number
          session_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          model: string
          prompt_version: string
          result: Json
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          model: string
          prompt_version?: string
          result: Json
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string
          prompt_version?: string
          result?: Json
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      request_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        Insert: {
          count?: number
          key: string
          window_start?: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          browser_owner_id: string
          classroom_students: Json
          created_at: string
          id: string
          input_tokens: number
          locked_at: string | null
          mode: string
          output_tokens: number
          personality: string
          prior_knowledge: string
          status: string
          student_persona_id: string
          subject: string
          summary: string
          topic: string
          topic_key: string
          turn_count: number
          turn_limit: number
          updated_at: string
          usage_incomplete: boolean
          year_group: string
        }
        Insert: {
          browser_owner_id: string
          classroom_students?: Json
          created_at?: string
          id?: string
          input_tokens?: number
          locked_at?: string | null
          mode?: string
          output_tokens?: number
          personality?: string
          prior_knowledge?: string
          status?: string
          student_persona_id?: string
          subject: string
          summary?: string
          topic: string
          topic_key: string
          turn_count?: number
          turn_limit?: number
          updated_at?: string
          usage_incomplete?: boolean
          year_group: string
        }
        Update: {
          browser_owner_id?: string
          classroom_students?: Json
          created_at?: string
          id?: string
          input_tokens?: number
          locked_at?: string | null
          mode?: string
          output_tokens?: number
          personality?: string
          prior_knowledge?: string
          status?: string
          student_persona_id?: string
          subject?: string
          summary?: string
          topic?: string
          topic_key?: string
          turn_count?: number
          turn_limit?: number
          updated_at?: string
          usage_incomplete?: boolean
          year_group?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_browser_owner_id_fkey"
            columns: ["browser_owner_id"]
            isOneToOne: false
            referencedRelation: "browser_owners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_student_persona_id_fkey"
            columns: ["student_persona_id"]
            isOneToOne: false
            referencedRelation: "student_personas"
            referencedColumns: ["id"]
          },
        ]
      }
      student_personas: {
        Row: {
          description: string
          id: string
          label: string
        }
        Insert: {
          description: string
          id: string
          label: string
        }
        Update: {
          description?: string
          id?: string
          label?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      study_begin_turn: {
        Args: {
          p_content: string
          p_owner: string
          p_request: string
          p_session: string
        }
        Returns: Json
      }
      study_complete_turn: {
        Args: {
          p_content: string
          p_incomplete: boolean
          p_input: number
          p_message: string
          p_metadata: Json
          p_output: number
          p_owner: string
          p_session: string
        }
        Returns: undefined
      }
      study_delete_session: {
        Args: { p_owner: string; p_session: string }
        Returns: undefined
      }
      study_save_report: {
        Args: {
          p_input: number
          p_model: string
          p_output: number
          p_owner: string
          p_result: Json
          p_session: string
        }
        Returns: string
      }
      study_throttle: {
        Args: { p_key: string; p_max: number }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
