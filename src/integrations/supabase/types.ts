export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type InciProductRecord = {
  id: string
  name: string
  brand: string
  kind: string
  format: string
  market: string
  inci: string
  source_url: string
  reviewed_on: string
  status: string
  updated_at: string
  routine_slot?: "am" | "pm" | "both"
}

type OperationTable<Row, RequiredFields extends keyof Row = keyof Row> = {
  Row: Row
  Insert: Pick<Row, RequiredFields> & Partial<Omit<Row, RequiredFields>>
  Update: Partial<Row>
  Relationships: []
}

type PartnerRow = {
  id: string
  name: string
  platform: string
  website_url: string
  active: boolean
  created_at: string
}

type InventoryRow = {
  id: string
  partner_id: string
  inci_product_id: string
  sku: string
  quantity: number | null
  price_minor: number | null
  currency: string
  retailer_url: string
  listed: boolean
  updated_at: string
}

type CustomerScan = {
  id: string
  created_at: string
  overall: number
  signals: Json
  confidence: string
  provider: string
}

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      partners: OperationTable<PartnerRow, "name">
      partner_inventory: OperationTable<InventoryRow, "partner_id" | "inci_product_id" | "sku" | "currency">
      partner_feed_state: OperationTable<{
        partner_id: string; provider: string; last_attempt_at: string; last_success_at: string | null;
        last_error: string | null; verified_skus: Json; summary: Json
      }, "partner_id" | "provider" | "last_attempt_at">
      partner_import_runs: OperationTable<{
        id: string; partner_id: string; kind: string; row_count: number; created_at: string
      }, "partner_id" | "kind" | "row_count">
      customer_preferences: OperationTable<{ user_id: string; skin_type: string | null }, "user_id">
      customer_favourites: OperationTable<{
        user_id: string; source: string; product_key: string; created_at: string
      }, "user_id" | "source" | "product_key">
      customer_purchases: OperationTable<{
        id: string; user_id: string; partner_id: string; inventory_id: string;
        product_name: string; product_brand: string; external_order_id: string; external_line_id: string;
        purchased_at: string; quantity: number; amount_minor: number; currency: string; status: string
      }>

      cms_media_trash: {
        Row: { object_name: string; restoring: boolean; purging: boolean }
        Insert: { object_name: string; restoring?: boolean; purging?: boolean }
        Update: { object_name?: string; restoring?: boolean; purging?: boolean }
        Relationships: []
      }
      cms_documents: {
        Row: {
          key: string
          stage: string
          data: Json
          revision: string
          updated_at: string
        }
        Insert: {
          key: string
          stage: string
          data: Json
          revision?: string
          updated_at?: string
        }
        Update: {
          key?: string
          stage?: string
          data?: Json
          revision?: string
          updated_at?: string
        }
        Relationships: []
      }
      inci_products: {
        Row: InciProductRecord
        ComputedFields: never
        Insert: Omit<InciProductRecord, "id" | "status" | "updated_at"> &
          Partial<Pick<InciProductRecord, "id" | "status" | "updated_at">>
        Update: Partial<InciProductRecord>
        Relationships: []
      }
      brands: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      demo_requests: {
        Row: {
          business_name: string
          business_type: string
          created_at: string
          full_name: string
          id: string
          locations: number | null
          message: string | null
          monthly_consultations: string | null
          phone: string | null
          work_email: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          business_type: string
          created_at?: string
          full_name: string
          id?: string
          locations?: number | null
          message?: string | null
          monthly_consultations?: string | null
          phone?: string | null
          work_email: string
        }
        Update: {
          business_name?: string
          business_type?: string
          created_at?: string
          full_name?: string
          id?: string
          locations?: number | null
          message?: string | null
          monthly_consultations?: string | null
          phone?: string | null
          work_email?: string
        }
        Relationships: []
      }
      ingredients: {
        Row: {
          family: string
          id: string
          name: string
          supports: string[]
        }
        ComputedFields: never
        Insert: {
          family: string
          id: string
          name: string
          supports?: string[]
        }
        Update: {
          family?: string
          id?: string
          name?: string
          supports?: string[]
        }
        Relationships: []
      }
      product_events: {
        Row: {
          created_at: string
          event: string
          id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          product_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_ingredients: {
        Row: {
          ingredient_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          ingredient_id: string
          product_id: string
        }
        Update: {
          ingredient_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_ingredients_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_ingredients_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand_id: string
          category: string
          cruelty_free: boolean
          fragrance_free: boolean
          id: string
          name: string
          price: number
          routine: string
          sponsored: boolean
          vegan: boolean
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          category: string
          cruelty_free?: boolean
          fragrance_free?: boolean
          id: string
          name: string
          price: number
          routine: string
          sponsored?: boolean
          vegan?: boolean
        }
        Update: {
          brand_id?: string
          category?: string
          cruelty_free?: boolean
          fragrance_free?: boolean
          id?: string
          name?: string
          price?: number
          routine?: string
          sponsored?: boolean
          vegan?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          insights_consent: boolean
          photo_consent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          insights_consent?: boolean
          photo_consent_at?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          insights_consent?: boolean
          photo_consent_at?: string | null
        }
        Relationships: []
      }
      scan_insights: {
        Row: {
          created_at: string
          id: string
          overall: number
          signals: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          overall: number
          signals: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          overall?: number
          signals?: NonNullable<Json>
        }
        Relationships: []
      }
      scans: {
        Row: {
          confidence: string
          created_at: string
          id: string
          overall: number
          provider: string
          quality: Json | null
          signals: NonNullable<Json>
          thumbnail: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: string
          created_at?: string
          id?: string
          overall: number
          provider?: string
          quality?: Json | null
          signals: NonNullable<Json>
          thumbnail?: string | null
          user_id: string
        }
        Update: {
          confidence?: string
          created_at?: string
          id?: string
          overall?: number
          provider?: string
          quality?: Json | null
          signals?: NonNullable<Json>
          thumbnail?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      partner_offers: {
        Row: {
          id: string; inci_product_id: string; partner_name: string; price_minor: number | null;
          currency: string; retailer_url: string
        }
        Relationships: []
      }
    }
    Functions: {
      apply_partner_snapshot: {
        Args: { p_partner: string; p_provider: string; p_started: string; p_rows: Json; p_duplicate_count: number; p_error: string | null };
        Returns: undefined
      }
      cms_dashboard_totals: { Args: Record<never, never>; Returns: Json }
      cms_can_read_customers: { Args: Record<never, never>; Returns: boolean }
      cms_list_customers: {
        Args: { search_text: string; page_offset: number }
        Returns: {
          id: string; email: string | null; display_name: string | null; registered_at: string;
          confirmed_at: string | null; last_sign_in_at: string | null; insights_consent: boolean
        }[]
      }
      cms_customer_scans: {
        Args: { customer_id: string; page_offset: number }
        Returns: CustomerScan[]
      }
      cms_scan_report_quality: {
        Args: { customer_id: string; scan_id: string }
        Returns: Json
      }
      cms_import_partner_inventory: { Args: { partner: string; rows: Json }; Returns: number }
      cms_import_partner_purchases: { Args: { partner: string; rows: Json }; Returns: number }

      cms_restore_media_state: {
        Args: { name: string }
        Returns: boolean
      }
      cms_reserve_media_purge: {
        Args: { name: string }
        Returns: boolean
      }
      cms_reserve_media_trash: {
        Args: { name: string }
        Returns: undefined
      }
      cms_used_media: {
        Args: { names: string[] }
        Returns: string[]
      }
      cms_save_document: {
        Args: {
          document_key: string
          document_data: Json
          expected_revision: string | null
          publish: boolean
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
