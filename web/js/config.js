// =====================================================================
//  Configuración general de la página web.
// =====================================================================

// true en la web publicada (GitHub Pages); false en tu computadora.
export const IS_PUBLISHED = location.hostname.endsWith(".github.io");

// Dirección de la API: la de Render (ver render.yaml) o la de tu computadora
// (ver "Cómo ejecutar" en el README).
export const API_BASE_URL = IS_PUBLISHED ? "https://customer-churn-talendig.onrender.com" : "http://localhost:5000";

// Milisegundos que esperamos a la API antes de mostrar un error.
export const REQUEST_TIMEOUT_MS = 15000;

// La API publicada se duerme tras 15 minutos sin visitas y tarda alrededor de
// un minuto en despertar: se le da más tiempo y se vuelve a intentar cada tanto.
export const WAKE_TIMEOUT_MS = 90000;
export const WAKE_RETRY_MS = 4000;
