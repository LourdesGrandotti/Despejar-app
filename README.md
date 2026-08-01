# Despejar

Un tracker de hábitos que no se conforma con marcar un check. En cada registro te pregunta **por qué vale la pena hoy**, para que sostener un hábito no dependa solo del entusiasmo inicial.

## La idea detrás del proyecto

Este proyecto nació de un problema muy concreto: empezar hábitos (leer, hacer ejercicio, un curso de auto-estudio) con muchas ganas, y perderlos gradualmente sin darme cuenta, hasta acordarme semanas después con culpa por haberlos abandonado.

Al analizar el patrón, aparecieron dos causas de fondo:

1. **La constancia depende de un sentido concreto y presente**, no de un beneficio abstracto y lejano ("algún día me va a servir"). Cuando el objetivo es lejano o difuso, cuesta sostenerlo.
2. **La constancia depende de estructura externa** (un profesor, un horario, alguien que controle). Sin esa estructura, no hay nada que reemplace la presión — y en vez de eso, aparece una "niebla mental" antes de empezar, como una forma de evitar el riesgo de comprometerse y después fallar.

Herramientas típicas de hábitos (listas, rachas, recordatorios) atacan la estructura, pero no el sentido. Con el tiempo se vuelven un check mecánico y se abandonan igual — es lo que me pasó usando un time-tracker genérico (Clockify) desde marzo hasta agosto.

**Despejar** combina las dos cosas en un solo sistema:

- **Estructura propia:** hábitos con frecuencia definida, rachas, y un indicador visual de "niebla" (un aro que se despeja o se nubla según tu consistencia real de los últimos 14 días).
- **Sentido reconectado en cada check-in:** al crear un hábito definís tu "por qué" concreto y cercano. Cada vez que lo marcás como hecho, te vuelve a preguntar por qué vale la pena *hoy puntualmente* — no es un check en piloto automático.
- **Metas grandes partidas en pasos chicos:** si un hábito es en realidad un objetivo abstracto o largo (un curso, una materia), se puede partir en micro-metas para que no dependa de un solo sprint de motivación.
- **Revisión semanal:** una vista que ordena los hábitos por nivel de niebla, para detectar el abandono temprano, antes de que pasen meses y aparezca la culpa.

## Estado actual

Esta es la primera versión funcional (v0.1). Nació como un artifact de Claude y se convirtió en proyecto standalone para poder:
- Guardar los datos de forma más robusta y bajo tu control.
- Iterar libremente sin las limitaciones del entorno de artifacts.
- Eventualmente, si tiene sentido, convertirla en un producto real.

## Stack técnico

- **React 18** + **Vite** (build rápido, hot reload)
- **Tailwind CSS** para estilos
- **lucide-react** para íconos
- Persistencia con **localStorage** del navegador (ver limitaciones abajo)
- Pensado para desplegar en **Netlify**

## Estructura del proyecto

```
despejar-app/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── netlify.toml
├── src/
│   ├── main.jsx          # punto de entrada de React
│   ├── App.jsx           # toda la lógica y UI de la app
│   ├── index.css         # directivas de Tailwind
│   └── lib/
│       └── storage.js    # capa de persistencia (localStorage)
```

Todo el componente vive en `App.jsx` por ahora. A medida que la app crezca, tiene sentido partirlo en componentes separados (ver Roadmap).

## Cómo correrlo localmente

Necesitás [Node.js](https://nodejs.org/) instalado (versión 18 o superior).

```bash
# Instalar dependencias
npm install

# Levantar el servidor de desarrollo
npm run dev
```

Esto abre la app en `http://localhost:5173` (o el puerto que Vite indique), con hot-reload: cada cambio en el código se refleja al instante.

Para generar la versión de producción:

```bash
npm run build
```

Esto genera la carpeta `dist/`, lista para desplegar.

## Cómo desplegarlo en Netlify

**Opción A — conectando el repositorio de GitHub (recomendada):**

1. Subí este proyecto a un repositorio en tu GitHub (`LourdesGrandotti/despejar` o el nombre que prefieras).
2. En [Netlify](https://app.netlify.com/), "Add new site" → "Import an existing project" → elegí el repo.
3. Netlify va a detectar automáticamente la configuración gracias a `netlify.toml` (build command: `npm run build`, publish directory: `dist`).
4. Deploy. Cada vez que hagas push a la rama principal, Netlify redeploya solo.

**Opción B — subida manual (para probar rápido):**

1. Corré `npm run build` localmente.
2. Andá a Netlify → "Add new site" → "Deploy manually".
3. Arrastrá la carpeta `dist/` generada.

## Limitaciones actuales (importante)

- **Los datos se guardan en `localStorage`, en el navegador donde uses la app.** Esto significa que no se sincronizan solos entre dispositivos ni entre navegadores distintos (por ejemplo, si la abrís desde el celular vas a ver una app vacía, aparte de la de la computadora).
- Por eso la app tiene botones de **exportar/importar backup** (un archivo `.json`): es la forma manual de mover tus datos o tener una copia de seguridad. Recomendación: exportá un backup cada vez que hagas tu revisión semanal.
- Si en algún momento borrás los datos del navegador (o usás modo incógnito), se pierden — el backup es tu red de seguridad.

## Roadmap — hacia una versión más robusta (y potencialmente comercializable)

Ideas para ir sumando de a poco, sin necesidad de hacerlo todo de una:

**Corto plazo (calidad de vida):**
- [ ] Recordatorios/notificaciones (requiere Service Worker + Notifications API, o convertir en PWA)
- [ ] Modo claro/oscuro
- [ ] Editar un hábito ya creado (hoy solo se puede borrar y crear de nuevo)
- [ ] Historial/calendario visual por hábito (ver qué días se cumplió, no solo el número)

**Mediano plazo (robustez y multi-dispositivo):**
- [ ] Backend propio (por ejemplo con Supabase, Firebase, o un servidor Node + base de datos) para reemplazar `localStorage` y sincronizar entre dispositivos
- [ ] Autenticación de usuarios (login con email o Google)
- [ ] Convertir en PWA instalable (ícono en el celular, funciona offline)
- [ ] Tests automatizados básicos (Vitest + React Testing Library)

**Largo plazo (si se quiere convertir en producto):**
- [ ] Modelo de monetización (freemium: hábitos ilimitados gratis, funciones avanzadas — analíticas, recordatorios inteligentes, integraciones — pagas)
- [ ] Panel de analíticas más profundo: patrones de abandono, correlación entre hábitos, mejores horarios
- [ ] Versión mobile nativa (React Native, reutilizando buena parte de la lógica)
- [ ] Sistema de diseño documentado (hoy los colores están hardcodeados en `App.jsx`; ya están como tokens en `tailwind.config.js` para facilitar esto)

La arquitectura actual (lógica separada en `lib/storage.js`) está pensada justamente para que el día de mañana sea fácil cambiar "cómo se guardan los datos" sin tener que tocar toda la UI.

## Por qué existe este proyecto

Más allá de lo técnico: esta app es la implementación concreta de un diagnóstico personal sobre por qué cuesta sostener hábitos sin presión externa ni sentido inmediato. No es (todavía) un producto pensado para otros usuarios, sino una herramienta hecha a medida. Si en el futuro se decide llevarla a más gente, el diagnóstico de origen — sentido + estructura + revisión temprana — debería seguir siendo el corazón del producto, no quedar tapado por features.
