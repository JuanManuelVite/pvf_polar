# PVF polar — Temperatura estacionaria en una placa semicircular

Aplicación web local, autocontenida y sin dependencias externas para explorar la solución
del problema de valores en la frontera (PVF) de Laplace en una placa semicircular de radio
`c`, con el borde curvo a temperatura `u₀` y el diámetro a `0 °C`.

![Captura de la aplicación](docs/screenshot.png)

La app incluye mapa de calor, malla polar, isotermas, selección interactiva del punto,
convergencia de la suma parcial, desglose de términos y exportación CSV.

## Documentación completa

Se incluye una documentación técnica profesional en español que cubre el modelo, la
derivación matemática, la arquitectura, el manual de usuario, la verificación, la
publicación, las limitaciones, el mantenimiento y anexos:

- **PDF:** [`docs/Documentacion_PVF_Placa_Semicircular.pdf`](docs/Documentacion_PVF_Placa_Semicircular.pdf)
- **Word editable:** [`docs/Documentacion_PVF_Placa_Semicircular.docx`](docs/Documentacion_PVF_Placa_Semicircular.docx)
- **Figuras:** [`docs/assets/`](docs/assets/)
- **Captura de la app:** [`docs/screenshot.png`](docs/screenshot.png)

El documento es autocontenido para entrega. Los campos de autor/institución/profesor
están en blanco y pueden completarse en la portada. Si Word pide actualizar el índice,
acepta la actualización de campos o selecciona el índice y pulsa `F9`.

---

## 1. Cómo abrir o ejecutar la aplicación

Requisitos: un navegador moderno (Firefox, Chrome, Edge o Safari) y Python 3, o cualquier
servidor estático. Node.js solo se necesita para ejecutar las pruebas numéricas.

### Opción A — script incluido (recomendado)

```bash
cd /home/mane_crack/pvf_polar
./serve.sh 8000
```

Después abre en el navegador:

```text
http://127.0.0.1:8000/
```

Detén el servidor con `Ctrl+C`.

Si el archivo no tuviera permiso de ejecución:

```bash
bash serve.sh 8000
```

### Opción B — servidor de Python directamente

```bash
cd /home/mane_crack/pvf_polar
python3 -m http.server 8000 --bind 127.0.0.1
```

Y en otra terminal:

```bash
xdg-open http://127.0.0.1:8000/
```

### Opción C — con npm, sin instalar dependencias

```bash
cd /home/mane_crack/pvf_polar
npm run serve
```

> La app usa módulos ES (`import`/`export`). Por eso debe abrirse mediante HTTP; abrir
> `index.html` con doble clic (`file://`) puede ser bloqueado por el navegador. No se
> instala nada: cualquier servidor estático sirve.

### Compartirla en Internet para el profesor

`http://127.0.0.1:8000/` solo funciona en tu computadora. Para que otra persona la abra
desde su navegador necesitas publicar la carpeta en un hosting estático. La app ya está
preparada: no hay build, base de datos ni variables de entorno.

#### Opción rápida: Netlify Drop (sin terminal)

1. Entra a <https://app.netlify.com/drop> e inicia sesión con una cuenta gratuita.
2. Arrastra la carpeta completa `/home/mane_crack/pvf_polar` a la zona de carga.
   Netlify detecta que es un sitio estático y publica `index.html` en la raíz.
3. Obtendrás una URL pública como `https://nombre-aleatorio.netlify.app/`.
4. En **Site configuration → Change site name** puedes cambiarla por algo como
   `https://pvf-placa-semicircular.netlify.app/`.
5. Comparte esa URL con tu profesor. No necesitas tener tu computadora encendida.

Si actualizas el proyecto, arrastra de nuevo la carpeta o conecta el repositorio de GitHub
para que se publique automáticamente.

#### Opción recomendada: GitHub Pages (URL estable y código visible)

Requisito: tener una cuenta de GitHub y `git` instalado. En Linux Mint/Ubuntu:

```bash
sudo apt update
sudo apt install -y git
```

Crea un repositorio vacío en GitHub llamado, por ejemplo, `pvf-polar` y después ejecuta:

```bash
cd /home/mane_crack/pvf_polar
git init
git add .
git commit -m "Aplicación PVF placa semicircular"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/pvf-polar.git
git push -u origin main
```

Sustituye `TU_USUARIO` por tu usuario real. Si es la primera vez que usas Git, configura
tu identidad antes del commit:

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu-correo@ejemplo.com"
```

En GitHub:

1. Abre el repositorio → **Settings** → **Pages**.
2. En **Build and deployment**, elige **Deploy from a branch**.
3. Selecciona la rama **main** y la carpeta **/ (root)**. Guarda.
4. Espera 1–2 minutos. La URL será:

```text
https://TU_USUARIO.github.io/pvf-polar/
```

El archivo `.nojekyll` ya está incluido para que GitHub Pages sirva la carpeta tal cual.

#### Opción para exponerla solo en la red local

Si tu profesor está en la misma red Wi-Fi y quieres mostrar la app sin publicarla:

```bash
cd /home/mane_crack/pvf_polar
python3 -m http.server 8000 --bind 0.0.0.0
hostname -I
```

Supongamos que `hostname -I` devuelve `192.168.1.45`; tu profesor puede abrir:

```text
http://192.168.1.45:8000/
```

Esto solo funciona mientras la terminal esté abierta, en la misma red y si el firewall
permite el puerto 8000.

> No uses Google Drive, OneDrive ni un PDF para “abrir” la app: esos servicios no ejecutan
> el HTML/JavaScript del proyecto. Usa Netlify, GitHub Pages o un servidor estático.

### Uso rápido

1. Ajusta `c`, `u₀` y `M` en la barra lateral.
2. Haz clic o arrastra sobre la placa para seleccionar `(r, θ)`; también puedes escribir
   `r` y `θ` en radianes o grados.
3. Activa o desactiva las capas **Malla polar**, **Isotermas** y **Punto**.
4. Consulta la tabla de términos y la gráfica de convergencia.
5. Elige la rejilla y pulsa **Descargar CSV**.
6. **Restablecer valores** vuelve al caso base
   `c=1`, `u₀=100`, `r=0.5`, `θ=π/2`, `M=6`.

---

## 2. Modelo matemático

Se resuelve `∇²u = 0` en la placa semicircular `0 ≤ r < c`, `0 ≤ θ ≤ π`, con:

- `u(c, θ) = u₀` sobre el borde curvo, `0 < θ < π`;
- `u(r, 0) = u(r, π) = 0` sobre el diámetro;
- solución acotada en `r = 0`.

La solución truncada que evalúa la aplicación es exactamente la indicada:

```text
u(r, θ) = (4 u₀ / π) · Σ_{k=0}^{M-1} [ ((r/c)^(2k+1)) / (2k+1) ] · sin((2k+1)θ)
```

con armónicos impares `n = 2k+1 = 1, 3, 5, …, 2M−1`. Todas las funciones trigonométricas
se evalúan en **radianes**. La interfaz muestra además la conversión a grados como ayuda.

La suma es finita: es una **aproximación truncada** de la serie infinita, no el valor
exacto. La referencia de orden alto vale `M_ref = max(200, 2M)`; por defecto es 200.
La referencia tampoco es la serie infinita, solo una suma con muchos más términos.

---

## 3. Verificación numérica

Ejecuta:

```bash
cd /home/mane_crack/pvf_polar
node tests/verify.mjs
```

Salida comprobada en este entorno:

```text
PVF · Placa semicircular — verificación numérica

  ✓ PVF-01: caso base c=1, u0=100, r=0.5, θ=π/2, M=6 ≈ 59.032464 °C
  ✓ PVF-02a: la suma converge al subir M (M=6, 20, 50, 200)
  ✓ PVF-02b: la referencia M=200 coincide con la serie infinita conocida en θ=π/2
  ✓ PVF-03: r=0 produce 0 °C para todo ángulo y todo M
  ✓ PVF-04: θ=0 y θ=π producen 0 °C (tolerancia numérica)
  ✓ PVF-05: entradas inválidas son rechazadas con mensajes claros
  ✓ PVF-06: coincidencia con el cálculo manual término a término (M=6)
  ✓ Exportación CSV: encabezado, dimensiones y consistencia de la rejilla
  ✓ Orden de referencia: 200 por defecto y siempre mayor que M

Resultado: 9 pruebas correctas, 0 fallidas.
```

### PVF-01 — Caso base

`c=1`, `u₀=100`, `r=0.5`, `θ=π/2`, `M=6`:

```text
u ≈ 59.0324638121775 °C  →  59.032464 °C
```

La app muestra `59.032464` en la tarjeta principal y en la fila final de la tabla.

### PVF-02 — Convergencia al aumentar M

Punto `r=0.5`, `θ=π/2`; referencia `M_ref=200`:

| M | u_M (°C) | \|u_M − u_ref\| (°C) |
|---:|---:|---:|
| 1 | 63.6619772368 | 4.628530 |
| 2 | 58.3568124670 | 0.676635 |
| 3 | 59.1525871825 | 0.119140 |
| 4 | 59.0104845547 | 0.022963 |
| 5 | 59.0381156212 | 0.004669 |
| 6 | 59.0324638122 | 0.000983 |
| 10 | 59.0334447057 | 0.000002 |
| 20 | 59.0334470602 | 1.1 × 10⁻¹² |
| 50 | 59.0334470602 | 0 |

`u_ref = 59.03344706017328 °C`. En este punto la serie infinita tiene forma cerrada:

```text
u_exacta = (4u₀/π) · arctan(r/c) = (400/π) · arctan(0.5) = 59.03344706017331 °C
```

La app muestra la curva de sumas parciales, la línea de referencia y el error actual.

### PVF-03 — Centro de la placa

Para `r=0` y cualquier `θ` y `M`, la evaluación devuelve exactamente `0 °C`
(`(r/c)^n = 0` para todo `n ≥ 1`).

### PVF-04 — Diámetro

Para `θ=0` y `θ=π` y cualquier `r` probado, `|u|` es menor que `10⁻⁹ °C`.
El valor analítico es `0`; el residuo es error de punto flotante en `sin(nπ)`.

### PVF-05 — Entradas inválidas

La validación ocurre antes de actualizar el estado. Ejemplos de mensajes mostrados:

| Entrada | Mensaje |
|---|---|
| `c = 0` o `c < 0` | `El radio c debe ser un número finito mayor que 0.` |
| `r < 0` o `r > c` | `r debe cumplir 0 ≤ r ≤ c (c = 1).` |
| `θ < 0` o `θ > π` | `θ debe estar en el intervalo [0, π] radianes (0° a 180°).` |
| `M = 0`, negativo o decimal | `M debe ser un entero mayor o igual que 1.` |
| `M > 500` | `Para cuidar el rendimiento de la app, use M ≤ 500.` |
| `NaN` / `Infinity` en campos numéricos | Se rechaza con el mensaje del campo correspondiente. |

Los campos inválidos se marcan en rojo y el estado numérico no se corrompe. Al reducir
`c` por debajo de `r`, la app ajusta `r` a `c` y lo avisa, para mantener el punto dentro
de la placa.

### PVF-06 — Cálculo manual

Para `c=1`, `u₀=100`, `r=0.5`, `θ=π/2`, el coeficiente es `4u₀/π = 127.323954…`.
Los términos son:

| n | (r/c)^n | sin(nθ) | Contribución (°C) | Suma parcial (°C) |
|---:|---:|---:|---:|---:|
| 1 | 0.50000000 | 1 | 63.661977 | 63.661977 |
| 3 | 0.12500000 | −1 | −5.305165 | 58.356812 |
| 5 | 0.03125000 | 1 | 0.795775 | 59.152587 |
| 7 | 0.00781250 | −1 | −0.142103 | 59.010485 |
| 9 | 0.00195313 | 1 | 0.027631 | 59.038116 |
| 11 | 0.00048828 | −1 | −0.005652 | 59.032464 |

Es decir:

```text
u = (400/π) · [0.5 − 0.125/3 + 0.03125/5 − 0.0078125/7
                + 0.001953125/9 − 0.00048828125/11]
  = 59.0324638121775 °C
```

La comparación automática entre la fórmula manual, la recurrencia usada por la app y la
tabla de términos tiene tolerancia `10⁻¹²`; la coincidencia es correcta salvo redondeo.

### Comprobación real en navegador

Además de las pruebas numéricas, se ejecutó la app con **Firefox 143 headless** y
WebDriver BiDi sobre `http://127.0.0.1:8765/`. Resultado: **16 comprobaciones correctas,
0 fallidas**, incluyendo:

- motor inicializado y sin errores de consola;
- estado inicial y temperatura `59.032464 °C`;
- canvas con mapa de calor dibujado;
- gráfica SVG y tabla con 6 términos;
- rechazo de `c=0`;
- conversión `45° = π/4 rad`;
- cambio a `M=20` con actualización de tabla y badge;
- exportación CSV con encabezado y 1891 filas para una rejilla `31 × 61`;
- clic real sobre la placa moviendo el punto;
- botón de descarga sin errores.

---

## 4. Exportación CSV

El botón **Descargar CSV** genera una rejilla uniforme:

- `r_i = i · c / (nr − 1)`, `i = 0, …, nr − 1`;
- `θ_j = j · π / (nt − 1)`, `j = 0, …, nt − 1`;
- `x = r cos θ`, `y = r sin θ`;
- `temperatura_C = u(r, θ)` con el `M` actual.

Encabezado exacto:

```csv
r,theta,x,y,temperatura_C
```

Ejemplo real del archivo exportado durante la verificación:

```csv
r,theta,x,y,temperatura_C
0.00000000,0.00000000,0.00000000,0.00000000,0.00000000
...
0.50000000,1.57079633,0.00000000,0.50000000,59.03246381
...
1.00000000,3.14159265,-1.00000000,0.00000000,0.00000000
```

Rejillas disponibles: `31 × 61`, `61 × 121` (por defecto, 7381 puntos) y `121 × 241`.
El nombre del archivo incluye `c`, `u₀`, `M` y la rejilla, por ejemplo:

```text
pvf_placa_semicircular_c1_u0100_M6_61x121.csv
```

Se incluye una exportación real de ejemplo en
[`examples/pvf_placa_semicircular_c1_u0100_M6_61x121.csv`](examples/pvf_placa_semicircular_c1_u0100_M6_61x121.csv),
generada por la propia app con el caso base y la rejilla por defecto (7381 puntos).

Los ángulos se exportan en radianes. `x`, `y` están en las mismas unidades que `c`.

---

## 5. Archivos del proyecto

```text
pvf_polar/
├── index.html              # estructura de la interfaz
├── css/styles.css          # tema visual, layout responsivo
├── js/math.js              # núcleo numérico, validación y CSV (sin DOM)
├── js/app.js               # canvas, interacción, gráfica, tabla y eventos
├── tests/verify.mjs        # pruebas PVF-01 a PVF-06 + CSV
├── serve.sh                # servidor local con Python
├── package.json            # metadatos y scripts; sin dependencias
├── .nojekyll               # evita el procesamiento de Jekyll en GitHub Pages
├── examples/               # CSV real exportado por la app
├── docs/                   # documentación DOCX/PDF + figuras
│   ├── Documentacion_PVF_Placa_Semicircular.docx
│   ├── Documentacion_PVF_Placa_Semicircular.pdf
│   ├── screenshot.png
│   └── assets/
└── README.md
```

`js/math.js` no depende del navegador, por lo que puede importarse desde Node para
verificar el modelo de forma independiente.

---

## 6. Limitaciones e interpretación

1. **Serie truncada.** `M` finito produce una aproximación. La referencia `M_ref` mejora
   la comparación, pero tampoco es el límite infinito. En el caso base, el error de `M=6`
   frente a `M_ref=200` es `9.83248 × 10⁻⁴ °C`.
2. **Fenómeno de Gibbs.** En `θ=0` y `θ=π` la condición de frontera es discontinua en las
   esquinas `(c,0)` y `(c,π)`. La convergencia no es uniforme: cerca de esas esquinas y
   del borde curvo aparecen oscilaciones y sobreimpulsos que no desaparecen con una suma
   finita. La app avisa cuando el punto está en esa zona.
3. **Escala de color dinámica.** La leyenda abarca el mínimo y el máximo calculados,
   incluyendo sobreimpulsos de la serie truncada. Por eso puede superar `u₀` o bajar de
   `0 °C` cerca de los bordes; no son errores del mapa, son el comportamiento de la suma
   finita.
4. **Resolución del mapa.** El canvas evalúa la fórmula por píxel para el tamaño visible,
   con suavizado en el borde. Para datos de alta precisión debe usarse el CSV, que evalúa
   cada punto de la rejilla directamente.
5. **Costo computacional.** `M` se limita a 500 para evitar bloqueos del navegador. Valores
   grandes aumentan el tiempo de renderizado del mapa, las isotermas y la tabla.
6. **Hipótesis físicas.** Modelo ideal 2D de conducción estacionaria, sin fuentes internas,
   propiedades homogéneas, sin convección ni radiación. `u₀` se interpreta en °C; `c`, `r`,
   `x`, `y` deben usar una unidad de longitud coherente.
7. **Puntos límite.** En `r=c` exacto el mapa y la serie son aproximaciones truncadas del
   valor de frontera. En `r=0` el ángulo no está definido geométricamente, pero la solución
   es `0` para cualquier `θ`; la app conserva el último `θ` seleccionado.

---

## 7. Atajos y detalles de interacción

- **Clic** o **arrastre** sobre la placa: mueve el punto.
- **Flechas** del teclado con el canvas enfocado: ajustan `r` y `θ`; con `Shift`, pasos
  más grandes.
- **Centro**, **Demo PVF-01** y **Borde curvo**: puntos rápidos.
- Controles de capas: malla polar, isotermas y marcador.
- El campo en grados y el campo en radianes están sincronizados.
