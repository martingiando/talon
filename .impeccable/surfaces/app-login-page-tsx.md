---
version: 1
slug: "app-login-page-tsx"
primary_target: "app/login/page.tsx"
related_targets: ["app/login/FormularioLogin.tsx"]
---

# Login (`/login`)

Modo: Persuade (alguien que llega sin conocer Talón decide entrar; ellos dos entran rápido). Construcción code-led (no hay generación de imágenes).
Público: la pareja y quien llega con un link de invitación. Tarea: entrar con mail y código de 6 números (el link del mail sigue funcionando). Google queda como link secundario y no se muestra en la app instalada (`display-mode: standalone`), donde la sesión quedaría en Safari.
Sin decidir: si Google sigue en producción (se define en el deploy).

## Direction contract

THESIS: El login es un pasaje de entrada: un solo pase que arriba dice qué es Talón y, pasando la perforación, tiene los dos pasos a la vista (mail y código). Rechaza la tarjeta genérica con el botón de Google primero y el flujo de "tocá el link o escribí el código".

OWN-WORLD: hall de fondo; un pase de cartulina con sombra corta y banda celeste de 6px; perforación horizontal punteada en rule con muescas de 16px del hall; wordmark TALÓN y titular en Barlow Condensed 700; rótulos Condensed 13px numerados; el código en Red Hat Mono, seis casillas de 52px, punteadas en dash mientras esperan y con borde de tinta al tener número. Un solo botón sólido por paso (raise de creator-hardware-bench: una acción inequívoca). La perforación es la única línea que cruza el pase (raise de drum-machine-step-row).

STORY: Quien no conoce Talón entiende en una línea qué es; quien vuelve escribe mail y código sin pensar. Con una invitación, el pase dice "Te invitaron a un viaje".

FIRST VIEWPORT: En 390px, pase a 14px de los bordes. Encabezado: marca y TALÓN a la izquierda, "PASE DE ENTRADA" a la derecha. Titular Condensed 40px en tres renglones, bajada de 16px en tinta suave. Perforación. "1. Tu mail", campo de 52px y "Mandame el código" sólido. "2. El código que te llega" con las seis casillas. Debajo del pase, "o entrá con Google". En la compu, el mismo pase a 440px, centrado. Interacción propia: al mandar, el paso 1 se pliega a "Te mandamos un código a {mail} · Cambiá el mail", las casillas se activan con el foco, cada número deja su casilla en tinta y con seis entra solo.

FORM: estructura 6 de 7 de la lista (el pasaje impreso), elegida por el usuario. seed:2a5b1e4154ff3521

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
