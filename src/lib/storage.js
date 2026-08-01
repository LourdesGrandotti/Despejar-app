// Capa de almacenamiento para la versión standalone de Despejar.
//
// Los artifacts de Claude usan `window.storage`, una API propia del entorno
// de Claude.ai que no existe fuera de ahí. Esta capa reemplaza esa API con
// localStorage del navegador, manteniendo la misma forma (get/set async),
// para que el resto de la app no tenga que cambiar.
//
// IMPORTANTE: localStorage guarda los datos en ESTE navegador, en ESTE
// dispositivo. No se sincroniza solo entre dispositivos ni entre
// navegadores distintos. Por eso la app tiene botones de exportar/importar
// backup: son la forma de mover tus datos de un lugar a otro, o de tener
// una copia de seguridad fuera del navegador.
//
// Si en el futuro se quiere sincronización real entre dispositivos, esta es
// la capa que hay que reemplazar por llamadas a un backend propio (ver
// README.md, sección "Roadmap").

export const storage = {
  async get(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return null;
      return { key, value: raw };
    } catch (e) {
      console.error('storage.get falló', e);
      return null;
    }
  },

  async set(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return { key, value };
    } catch (e) {
      console.error('storage.set falló', e);
      return null;
    }
  },
};
