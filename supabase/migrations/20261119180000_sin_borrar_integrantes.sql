-- quien se va queda como "ya no está": las filas de integrantes ya no se borran directo, solo pasan por privado.irse
drop policy integrantes_delete on public.integrantes;
revoke delete on public.integrantes from authenticated;
