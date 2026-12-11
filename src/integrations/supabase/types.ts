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
      bot_admins: {
        Row: {
          chat_id: number
          created_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
        }
        Update: {
          chat_id?: number
          created_at?: string
        }
        Relationships: []
      }
      bot_customers: {
        Row: {
          chat_id: number
          created_at: string
          first_name: string | null
          state: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          first_name?: string | null
          state?: string | null
          username?: string | null
        }
        Update: {
          chat_id?: number
          created_at?: string
          first_name?: string | null
          state?: string | null
          username?: string | null
        }
        Relationships: []
      }
      bot_updates: {
        Row: {
          claim_token: string | null
          created_at: string
          lease_expires_at: string | null
          processed_at: string | null
          update_id: number
        }
        ComputedFields: never
        Insert: {
          claim_token?: string | null
          created_at?: string
          lease_expires_at?: string | null
          processed_at?: string | null
          update_id: number
        }
        Update: {
          claim_token?: string | null
          created_at?: string
          lease_expires_at?: string | null
          processed_at?: string | null
          update_id?: number
        }
        Relationships: []
      }
      internet_packages: {
        Row: {
          active: boolean
          created_at: string
          data_gb: number | null
          devices: number
          id: string
          name: string
          omada_group_id: string | null
          price_ngn: number
          validity_hours: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          data_gb?: number | null
          devices?: number
          id: string
          name: string
          omada_group_id?: string | null
          price_ngn: number
          validity_hours?: number | null
        }
        Update: {
          active?: boolean
          created_at?: string
          data_gb?: number | null
          devices?: number
          id?: string
          name?: string
          omada_group_id?: string | null
          price_ngn?: number
          validity_hours?: number | null
        }
        Relationships: []
      }
      internet_vouchers: {
        Row: {
          allocated_bytes: number | null
          chat_id: number
          checked_at: string | null
          code: string
          created_at: string
          expires_at: string | null
          omada_group_id: string
          status: string | null
          transaction_reference: string | null
          used_bytes: number | null
        }
        ComputedFields: never
        Insert: {
          allocated_bytes?: number | null
          chat_id: number
          checked_at?: string | null
          code: string
          created_at?: string
          expires_at?: string | null
          omada_group_id: string
          status?: string | null
          transaction_reference?: string | null
          used_bytes?: number | null
        }
        Update: {
          allocated_bytes?: number | null
          chat_id?: number
          checked_at?: string | null
          code?: string
          created_at?: string
          expires_at?: string | null
          omada_group_id?: string
          status?: string | null
          transaction_reference?: string | null
          used_bytes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "internet_vouchers_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "bot_customers"
            referencedColumns: ["chat_id"]
          },
          {
            foreignKeyName: "internet_vouchers_transaction_reference_fkey"
            columns: ["transaction_reference"]
            isOneToOne: true
            referencedRelation: "payment_transactions"
            referencedColumns: ["reference"]
          },
        ]
      }
      omada_voucher_groups: {
        Row: {
          controller_data: NonNullable<Json>
          id: string
          name: string
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          controller_data: NonNullable<Json>
          id: string
          name: string
          synced_at?: string
        }
        Update: {
          controller_data?: NonNullable<Json>
          id?: string
          name?: string
          synced_at?: string
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount_ngn: number
          chat_id: number
          created_at: string
          currency: string
          failure_reason: string | null
          fulfillment_status: string
          package_id: string
          payment_status: string
          payment_url: string | null
          provider_transaction_id: string | null
          reference: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ngn: number
          chat_id: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          fulfillment_status?: string
          package_id: string
          payment_status?: string
          payment_url?: string | null
          provider_transaction_id?: string | null
          reference: string
          verified_at?: string | null
        }
        Update: {
          amount_ngn?: number
          chat_id?: number
          created_at?: string
          currency?: string
          failure_reason?: string | null
          fulfillment_status?: string
          package_id?: string
          payment_status?: string
          payment_url?: string | null
          provider_transaction_id?: string | null
          reference?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "bot_customers"
            referencedColumns: ["chat_id"]
          },
          {
            foreignKeyName: "payment_transactions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "internet_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_notifications: {
        Row: {
          attempts: number
          chat_id: number
          created_at: string
          delivered_at: string | null
          delivery_status: string
          last_error: string | null
          telegram_message_id: number | null
          voucher_code: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          chat_id: number
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string
          last_error?: string | null
          telegram_message_id?: number | null
          voucher_code: string
        }
        Update: {
          attempts?: number
          chat_id?: number
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string
          last_error?: string | null
          telegram_message_id?: number | null
          voucher_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_notifications_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "bot_customers"
            referencedColumns: ["chat_id"]
          },
          {
            foreignKeyName: "usage_notifications_voucher_code_fkey"
            columns: ["voucher_code"]
            isOneToOne: true
            referencedRelation: "internet_vouchers"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_bot_update: {
        Args: { p_claim_token: string; p_update_id: number }
        Returns: string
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
