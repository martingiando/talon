
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "adjuntos": {
                  Row: {
                    "creado_en": string,"id": string,"nombre": string,"reserva_id": string,"ruta": string,"tipo_mime": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"nombre": string,"reserva_id": string,"ruta": string,"tipo_mime": string,"viaje_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"nombre"?: string,"reserva_id"?: string,"ruta"?: string,"tipo_mime"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "adjuntos_reserva_id_viaje_id_fkey"
      columns: ["reserva_id","viaje_id"]
isOneToOne: false
      referencedRelation: "reservas"
      referencedColumns: ["id","viaje_id"]
    }
                  ]
                },"equipaje": {
                  Row: {
                    "creado_en": string,"id": string,"integrante_id": string,"nombre": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"integrante_id": string,"nombre": string,"viaje_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"integrante_id"?: string,"nombre"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipaje_integrante_id_viaje_id_fkey"
      columns: ["integrante_id","viaje_id"]
isOneToOne: false
      referencedRelation: "integrantes"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "equipaje_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"gastos": {
                  Row: {
                    "categoria": Database["public"]['Enums']["categoria_gasto"],"concepto": string,"creado_en": string,"en_alojamiento": boolean,"fecha_limite": string | null,"id": string,"moneda": string,"reserva_id": string | null,"total_cents": number | null,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria"?: Database["public"]['Enums']["categoria_gasto"],"concepto": string,"creado_en"?: string,"en_alojamiento"?: boolean,"fecha_limite"?: string | null,"id"?: string,"moneda": string,"reserva_id"?: string | null,"total_cents"?: number | null,"viaje_id": string
                  }
                  Update: {
                    "categoria"?: Database["public"]['Enums']["categoria_gasto"],"concepto"?: string,"creado_en"?: string,"en_alojamiento"?: boolean,"fecha_limite"?: string | null,"id"?: string,"moneda"?: string,"reserva_id"?: string | null,"total_cents"?: number | null,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gastos_reserva_id_viaje_id_fkey"
      columns: ["reserva_id","viaje_id"]
isOneToOne: false
      referencedRelation: "reservas"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "gastos_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"gastos_viaje": {
                  Row: {
                    "categoria": Database["public"]['Enums']["categoria_gasto_viaje"] | null,"concepto": string,"creado_en": string,"dia": string,"id": string,"moneda": string,"monto_cents": number,"pagado_por": string | null,"ticket_ruta": string | null,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria"?: Database["public"]['Enums']["categoria_gasto_viaje"] | null,"concepto": string,"creado_en"?: string,"dia": string,"id"?: string,"moneda": string,"monto_cents": number,"pagado_por"?: string | null,"ticket_ruta"?: string | null,"viaje_id": string
                  }
                  Update: {
                    "categoria"?: Database["public"]['Enums']["categoria_gasto_viaje"] | null,"concepto"?: string,"creado_en"?: string,"dia"?: string,"id"?: string,"moneda"?: string,"monto_cents"?: number,"pagado_por"?: string | null,"ticket_ruta"?: string | null,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gastos_viaje_pagado_por_viaje_id_fkey"
      columns: ["pagado_por","viaje_id"]
isOneToOne: false
      referencedRelation: "integrantes"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "gastos_viaje_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"integrantes": {
                  Row: {
                    "creado_en": string,"id": string,"nombre": string,"rol": Database["public"]['Enums']["rol_integrante"],"se_fue_en": string | null,"usuario_id": string | null,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"nombre": string,"rol"?: Database["public"]['Enums']["rol_integrante"],"se_fue_en"?: string | null,"usuario_id"?: string | null,"viaje_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"nombre"?: string,"rol"?: Database["public"]['Enums']["rol_integrante"],"se_fue_en"?: string | null,"usuario_id"?: string | null,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrantes_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"invitaciones": {
                  Row: {
                    "token": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "token"?: string,"viaje_id": string
                  }
                  Update: {
                    "token"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitaciones_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: true
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"pagos": {
                  Row: {
                    "concepto": string | null,"creado_en": string,"equivalente_cents": number | null,"extra": boolean,"fecha": string,"gasto_id": string,"id": string,"moneda": string,"monto_cents": number,"pagado_por": string | null,"programado": boolean,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "concepto"?: string | null,"creado_en"?: string,"equivalente_cents"?: number | null,"extra"?: boolean,"fecha": string,"gasto_id": string,"id"?: string,"moneda": string,"monto_cents": number,"pagado_por"?: string | null,"programado"?: boolean,"viaje_id": string
                  }
                  Update: {
                    "concepto"?: string | null,"creado_en"?: string,"equivalente_cents"?: number | null,"extra"?: boolean,"fecha"?: string,"gasto_id"?: string,"id"?: string,"moneda"?: string,"monto_cents"?: number,"pagado_por"?: string | null,"programado"?: boolean,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagos_gasto_id_viaje_id_fkey"
      columns: ["gasto_id","viaje_id"]
isOneToOne: false
      referencedRelation: "gastos"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "pagos_pagado_por_viaje_id_fkey"
      columns: ["pagado_por","viaje_id"]
isOneToOne: false
      referencedRelation: "integrantes"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "pagos_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"planes": {
                  Row: {
                    "creado_en": string,"dia": string,"hora": string | null,"id": string,"lugar": string | null,"notas": string | null,"orden": number,"reserva_id": string | null,"titulo": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"dia": string,"hora"?: string | null,"id"?: string,"lugar"?: string | null,"notas"?: string | null,"orden"?: number,"reserva_id"?: string | null,"titulo": string,"viaje_id": string
                  }
                  Update: {
                    "creado_en"?: string,"dia"?: string,"hora"?: string | null,"id"?: string,"lugar"?: string | null,"notas"?: string | null,"orden"?: number,"reserva_id"?: string | null,"titulo"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "planes_reserva_id_viaje_id_fkey"
      columns: ["reserva_id","viaje_id"]
isOneToOne: false
      referencedRelation: "reservas"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "planes_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"reservas": {
                  Row: {
                    "ciudad": string | null,"codigo": string | null,"creado_en": string,"detalles": NonNullable<Json>,"estado": Database["public"]['Enums']["estado_reserva"],"fin": string | null,"grupo": string | null,"id": string,"incluida_en": string | null,"incluye": (string)[],"inicio": string | null,"link": string | null,"moneda": string | null,"notas": string | null,"precio_cents": number | null,"proveedor": string | null,"sin_precio": boolean,"tipo": Database["public"]['Enums']["tipo_reserva"],"titulo": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ciudad"?: string | null,"codigo"?: string | null,"creado_en"?: string,"detalles"?: NonNullable<Json>,"estado"?: Database["public"]['Enums']["estado_reserva"],"fin"?: string | null,"grupo"?: string | null,"id"?: string,"incluida_en"?: string | null,"incluye"?: (string)[],"inicio"?: string | null,"link"?: string | null,"moneda"?: string | null,"notas"?: string | null,"precio_cents"?: number | null,"proveedor"?: string | null,"sin_precio"?: boolean,"tipo": Database["public"]['Enums']["tipo_reserva"],"titulo": string,"viaje_id": string
                  }
                  Update: {
                    "ciudad"?: string | null,"codigo"?: string | null,"creado_en"?: string,"detalles"?: NonNullable<Json>,"estado"?: Database["public"]['Enums']["estado_reserva"],"fin"?: string | null,"grupo"?: string | null,"id"?: string,"incluida_en"?: string | null,"incluye"?: (string)[],"inicio"?: string | null,"link"?: string | null,"moneda"?: string | null,"notas"?: string | null,"precio_cents"?: number | null,"proveedor"?: string | null,"sin_precio"?: boolean,"tipo"?: Database["public"]['Enums']["tipo_reserva"],"titulo"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reservas_incluida_en_viaje_id_fkey"
      columns: ["incluida_en","viaje_id"]
isOneToOne: false
      referencedRelation: "reservas"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "reservas_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"valija": {
                  Row: {
                    "creado_en": string,"hecho": boolean,"id": string,"integrante_id": string,"seccion_id": string,"texto": string,"viaje_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"hecho"?: boolean,"id"?: string,"integrante_id": string,"seccion_id": string,"texto": string,"viaje_id": string
                  }
                  Update: {
                    "creado_en"?: string,"hecho"?: boolean,"id"?: string,"integrante_id"?: string,"seccion_id"?: string,"texto"?: string,"viaje_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "valija_integrante_id_viaje_id_fkey"
      columns: ["integrante_id","viaje_id"]
isOneToOne: false
      referencedRelation: "integrantes"
      referencedColumns: ["id","viaje_id"]
    },{
      foreignKeyName: "valija_seccion_id_integrante_id_viaje_id_fkey"
      columns: ["seccion_id","integrante_id","viaje_id"]
isOneToOne: false
      referencedRelation: "equipaje"
      referencedColumns: ["id","integrante_id","viaje_id"]
    },{
      foreignKeyName: "valija_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    }
                  ]
                },"viajes": {
                  Row: {
                    "creado_en": string,"creado_por": string | null,"destino": string,"fin": string,"id": string,"inicio": string,"moneda": string,"nombre": string,"portada_ruta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string | null,"destino": string,"fin": string,"id"?: string,"inicio": string,"moneda"?: string,"nombre": string,"portada_ruta"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string | null,"destino"?: string,"fin"?: string,"id"?: string,"inicio"?: string,"moneda"?: string,"nombre"?: string,"portada_ruta"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "archivos_de_viaje":
{ Args: { "p_viaje": string }; Returns: {
              "bucket": string,"nombre": string
            }[]
                           },
"borrar_mi_cuenta":
{ Args: { "p_sucesores"?: Json }; Returns: undefined
                           },
"ping":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"regenerar_link":
{ Args: { "p_viaje": string }; Returns: undefined
                           },
"reservar":
{ Args: { "p_cobro": Json,"p_moneda"?: string,"p_precio_cents"?: number,"p_reserva": string }; Returns: undefined
                           },
"sacar_integrante":
{ Args: { "p_integrante": string,"p_viaje": string }; Returns: undefined
                           },
"salir_del_viaje":
{ Args: { "p_sucesor"?: string,"p_viaje": string }; Returns: undefined
                           },
"unirse_a_viaje":
{ Args: { "p_token": string }; Returns: string
                           },
"ver_invitacion":
{ Args: { "p_token": string }; Returns: {
              "nombre": string,"viaje_id": string,"ya_integrante": boolean
            }[]
                           }
          }
          Enums: {
            "categoria_gasto": "alojamiento"|"transporte"|"paquete"|"alquiler_auto"|"parques"|"actividades"|"otros","categoria_gasto_viaje": "comida"|"salidas"|"compras"|"transporte"|"otros","estado_reserva": "opcion"|"reservada"|"descartada","rol_integrante": "organizador"|"integrante","tipo_reserva": "transporte"|"alojamiento"|"paquete"|"alquiler_auto"|"parque"|"excursion"|"extra"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "categoria_gasto": ["alojamiento", "transporte", "paquete", "alquiler_auto", "parques", "actividades", "otros"],"categoria_gasto_viaje": ["comida", "salidas", "compras", "transporte", "otros"],"estado_reserva": ["opcion", "reservada", "descartada"],"rol_integrante": ["organizador", "integrante"],"tipo_reserva": ["transporte", "alojamiento", "paquete", "alquiler_auto", "parque", "excursion", "extra"]
          }
        }
} as const
