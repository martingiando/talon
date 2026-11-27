---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["app/Portada.tsx","app/talon.css","app/login/FormularioLogin.tsx"]
---

# Portada (`/` sin sesión)

Modo: Persuade (alguien que organiza un viaje y no conoce Talón decide entrar). Construcción code-led (no hay generación de imágenes). Con sesión, `/` sigue siendo Mis viajes.
Público: quien organiza un viaje, sola, en pareja o con más gente. Acción: dejar el mail y entrar con el código. Prueba: el viaje real del Excel (Orlando + Miami) con la etiqueta «Ejemplo», sin nombres ni códigos. Restricciones: sin precio, sin prometer dividir gastos, nada que sugiera que Talón reserva, paga, cobra, avisa o importa la planilla.

## Direction contract

THESIS: Talón contra la planilla. La página abre diciendo «Chau, planilla.» y pone en grande las dos preguntas que el Excel no contesta; después muestra la planilla real con sus fórmulas y, al lado, la frase de Talón que la reemplaza. Rechaza el hero genérico de captura de app y la grilla de tarjetas con ícono.

OWN-WORLD: el mundo de la app sin cambios: hall, cartulina, tinta; un pase gigante con banda celeste de 8px partido por una perforación de 3px con muescas de 32px, del lado del talón los agujeros grandes. Pases, talones, tira «Vence» y día con banda de ciudad, iguales a la app. La planilla se dibuja como planilla (Arial 11, grilla gris, encabezado amarillo, celdas rosa y lila) y es lo único que no es Talón. Una sección en tinta para durante el viaje. Sin rótulos arriba de los titulares.

STORY: entiende en una pantalla qué hace (qué toca hoy y qué falta pagar), se reconoce en la planilla, ve las diez cosas que hace y entra con su mail sin contraseña.

FIRST VIEWPORT: en 390px, barra con marca y «Entrá»; «Chau, planilla.» Condensed 48px; bajada de 19px; el pase gigante vertical (¿Qué toca hoy? arriba, ¿Qué falta pagar? con USD 3.420,03 y 3 de 10 agujeros abajo); el mail y «Mandame el código» entran sin scrollear. En la compu, titular de 96px a la izquierda con la bajada a la derecha, el pase horizontal a 1180px con el talón de 440px y el mail en fila debajo. Interacción propia: al cargar, los tres agujeros se perforan uno por uno; al mandar el mail, el paso se pliega y aparecen las seis casillas del código ahí mismo.

FORM: estructura A de la lista (el pasaje con las dos preguntas), elegida por el usuario. seed:d0b431370a27bb75

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
