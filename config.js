/* Ajustes del sitio. Edita este archivo, no el código. */
window.CONFIG = {
  /* Recepción de reportes ciudadanos con un Formulario de Google.
     No expone ningún teléfono. Pasos en README.md.
     FORM_ACTION: la dirección que termina en /formResponse.
     FORM_FIELDS: el código entry.XXXX de cada pregunta. */
  FORM_ACTION: "https://docs.google.com/forms/d/e/1FAIpQLSeaT9crm1tMiduP4_XsC3Iqxyfm3aul4d8UOzHJQyxCOE-wEQ/formResponse",
  FORM_FIELDS: {
    lugar: "entry.1814421143",
    distrito: "entry.371495833",
    tipo: "entry.183788133",
    nivel: "entry.1487900831",
    hora: "entry.230509819",
    detalle: "entry.1945487223",
    enlace: "entry.1848705395"
  },

  /* Mapa base. Con mucho tráfico cambia a un proveedor con plan propio
     (por ejemplo MapTiler o Stadia) y actualiza TILE_ATTRIB. */
  TILE_URL: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  TILE_ATTRIB: "© Colaboradores de OpenStreetMap",

  DATA_URL: "data.json"
};
