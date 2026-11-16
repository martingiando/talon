-- Va solo: Postgres no deja usar un valor nuevo de un enum en la misma transacción que lo agrega.
alter type public.tipo_reserva add value 'extra';
