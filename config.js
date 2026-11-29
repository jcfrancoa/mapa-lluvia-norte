/* Ajustes del sitio. Edita este archivo, no el código. */
window.CONFIG = {
  /* Número de WhatsApp que recibe los reportes ciudadanos.
     Formato internacional, sin +, sin espacios. Ejemplo: "51999999999".
     Si queda vacío, el formulario solo permite copiar el mensaje. */
  WHATSAPP_NUMBER: "",

  /* Mapa base. Con mucho tráfico cambia a un proveedor con plan propio
     (por ejemplo MapTiler o Stadia) y actualiza TILE_ATTRIB. */
  TILE_URL: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  TILE_ATTRIB: "© Colaboradores de OpenStreetMap",

  DATA_URL: "data.json"
};
