import type { Database } from "./tipos"

type Publico = Database["public"]
type Tabla = Publico["Tables"]

export type ViajeRow = Tabla["viajes"]["Row"]
export type IntegranteRow = Tabla["integrantes"]["Row"]
export type ReservaRow = Tabla["reservas"]["Row"]
export type ReservaInsert = Tabla["reservas"]["Insert"]
export type GastoRow = Tabla["gastos"]["Row"]
export type GastoInsert = Tabla["gastos"]["Insert"]
export type AdjuntoRow = Tabla["adjuntos"]["Row"]
export type PagoRow = Tabla["pagos"]["Row"]
export type PagoInsert = Tabla["pagos"]["Insert"]
export type TipoReserva = Publico["Enums"]["tipo_reserva"]
export type EstadoReserva = Publico["Enums"]["estado_reserva"]
export type CategoriaGasto = Publico["Enums"]["categoria_gasto"]
export type PlanRow = Tabla["planes"]["Row"]
export type PlanInsert = Tabla["planes"]["Insert"]
