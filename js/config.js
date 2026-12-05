/**
 * COCINA DE IRINA — Configuración Principal / Головні налаштування
 * -----------------------------------------------------------------
 * Irina: aquí puedes cambiar tu número de WhatsApp, Telegram,
 * redes sociales y el enlace de Google Apps Script para recibir pedidos.
 * (Ірино: тут можна легко змінити номер телефону, соцмережі та Google таблицю).
 */
window.SITE_CONFIG = {
  brandName: "Cocina de Irina",
  ownerName: "Irina",
  city: "Valencia",

  // Teléfono para WhatsApp (formato internacional sin '+' ni espacios, ej: '34600123456')
  whatsappPhone: "34600000000",
  whatsappDisplay: "+34 600 000 000",

  // Usuario de Telegram (sin '@', ej: 'cocina_de_irina')
  telegramUsername: "cocina_de_irina",

  // Correo donde llegan las notificaciones (usado en la guía de Google Sheets)
  notificationEmail: "irina.cocina.valencia@example.com",

  // Enlaces a redes sociales
  socials: {
    instagram: "https://instagram.com/cocinadeirina.valencia",
    tiktok: "https://tiktok.com/@cocinadeirina.valencia",
    facebook: "https://facebook.com/cocinadeirina.valencia"
  },

  // URL de Google Apps Script Web App (ver archivo SETUP_GUIDE.md para activarlo en 5 min)
  // Cuando esté pegada aquí, cada pedido irá directo a Google Sheets + Email + Google Drive.
  googleScriptUrl: "",

  // Código PIN simple para abrir el Panel local de pedidos de Irina en el pie de página
  adminPin: "2026"
};
