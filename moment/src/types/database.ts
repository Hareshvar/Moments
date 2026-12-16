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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      chat_members: {
        Row: {
          chat_id: string
          joined_at: string
          privacy_mode: boolean
          reply_layout: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          joined_at?: string
          privacy_mode?: boolean
          reply_layout?: string
          user_id: string
        }
        Update: {
          chat_id?: string
          joined_at?: string
          privacy_mode?: boolean
          reply_layout?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_members_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          direct_key: string | null
          id: string
          last_activity_at: string
          name: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direct_key?: string | null
          id?: string
          last_activity_at?: string
          name?: string | null
          type?: string
        }
        Update: {
          created_at?: string
          direct_key?: string | null
          id?: string
          last_activity_at?: string
          name?: string | null
          type?: string
        }
        Relationships: []
      }
      connection_requests: {
        Row: {
          created_at: string
          from_user: string
          id: string
          responded_at: string | null
          status: string
          to_user: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_user: string
          id?: string
          responded_at?: string | null
          status?: string
          to_user: string
        }
        Update: {
          created_at?: string
          from_user?: string
          id?: string
          responded_at?: string | null
          status?: string
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "connection_requests_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connection_requests_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          from_user: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          from_user: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          from_user?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_views: {
        Row: {
          chat_id: string
          message_id: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          message_id: string
          seen_at?: string
          user_id: string
        }
        Update: {
          chat_id?: string
          message_id?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_views_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_views_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          blur_path: string | null
          body: string | null
          chat_id: string
          created_at: string
          deleted_at: string | null
          id: string
          kind: string
          photo_path: string | null
          reply_to: string | null
          send_ms: number | null
          sender_id: string
          thumb_path: string | null
        }
        ComputedFields: never
        Insert: {
          blur_path?: string | null
          body?: string | null
          chat_id: string
          created_at?: string
          deleted_at?: string | null
          id: string
          kind: string
          photo_path?: string | null
          reply_to?: string | null
          send_ms?: number | null
          sender_id: string
          thumb_path?: string | null
        }
        Update: {
          blur_path?: string | null
          body?: string | null
          chat_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          kind?: string
          photo_path?: string | null
          reply_to?: string | null
          send_ms?: number | null
          sender_id?: string
          thumb_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          display_name: string | null
          hide_from_search: boolean
          id: string
          last_active_at: string
          username: string
          widget_chat_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string | null
          hide_from_search?: boolean
          id: string
          last_active_at?: string
          username: string
          widget_chat_id?: string | null
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string | null
          hide_from_search?: boolean
          id?: string
          last_active_at?: string
          username?: string
          widget_chat_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_widget_chat_id_fkey"
            columns: ["widget_chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      widget_tokens: {
        Row: {
          created_at: string
          id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "widget_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_read_photo: { Args: { name: string }; Returns: boolean }
      can_upload_photo: { Args: { name: string }; Returns: boolean }
      chat_previews: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          chat_id: string
          created_at: string
          deleted: boolean
          kind: string
          message_id: string
          sender_id: string
          thumb_path: string
        }[]
      }
      create_group: {
        Args: { member_ids: string[]; name: string }
        Returns: string
      }
      create_invite: { Args: Record<PropertyKey, never>; Returns: string }
      create_widget_token: { Args: Record<PropertyKey, never>; Returns: string }
      delete_message: { Args: { message_id: string }; Returns: string[] }
      delete_push_subscription: {
        Args: { sub_endpoint: string }
        Returns: undefined
      }
      direct_key_for: { Args: { a: string; b: string }; Returns: string }
      ensure_direct_chat: { Args: { a: string; b: string }; Returns: string }
      find_user: {
        Args: { name: string }
        Returns: {
          avatar_path: string
          chat_id: string
          display_name: string
          id: string
          relation: string
          request_id: string
          username: string
        }[]
      }
      has_pending_request_with: { Args: { other: string }; Returns: boolean }
      has_widget_token: { Args: Record<PropertyKey, never>; Returns: boolean }
      invite_preview: {
        Args: { code: string }
        Returns: {
          avatar_path: string
          chat_id: string
          display_name: string
          status: string
          user_id: string
          username: string
        }[]
      }
      is_member: { Args: { chat_id: string }; Returns: boolean }
      leave_group: { Args: { chat_id: string }; Returns: undefined }
      mark_seen: { Args: { message_ids: string[] }; Returns: number }
      redeem_invite: { Args: { code: string }; Returns: string }
      respond_to_request: {
        Args: { accept: boolean; request_id: string }
        Returns: string
      }
      revoke_widget_token: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      save_push_subscription: {
        Args: { sub_auth: string; sub_endpoint: string; sub_p256dh: string }
        Returns: undefined
      }
      send_request: {
        Args: { name: string }
        Returns: {
          chat_id: string
          relation: string
        }[]
      }
      shares_chat_with: { Args: { other: string }; Returns: boolean }
      touch_last_active: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      unseen_count: { Args: { chat_id: string }; Returns: number }
      unseen_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          chat_id: string
          unseen: number
        }[]
      }
      username_available: { Args: { name: string }; Returns: boolean }
      viewer_photos: {
        Args: { for_chat: string; unseen_only?: boolean }
        Returns: {
          blur_path: string
          body: string
          chat_id: string
          created_at: string
          id: string
          photo_path: string
          reply_to: string
          seen: boolean
          sender_id: string
          thumb_path: string
        }[]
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
