/**
 * GOOGLE APPS SCRIPT — Cocina de Irina
 * -------------------------------------------------------------
 * Пегляньте SETUP_GUIDE.md для покрокової інструкції підключення.
 * Цей скрипт:
 * 1. Зберігає всі заявки (Custom Dish та передзамовлення) в аркуш "Pedidos".
 * 2. Зберігає завантажені клієнтами фотографії у папку на Google Drive.
 * 3. Зберігає нові відгуки на перевірку в аркуш "Resenas".
 * 4. Миттєво надсилає Email-сповіщення Ірині на пошту.
 */

const NOTIFICATION_EMAIL = "irina.cocina.valencia@example.com"; // <-- Вкажіть тут ваш Gmail
const DRIVE_FOLDER_NAME = "CocinaDeIrina_Fotos";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // Якщо клієнт прикріпив фото — зберігаємо в Google Drive
    let photoUrl = "";
    if (data.photoBase64 && data.photoBase64.indexOf("base64,") !== -1) {
      photoUrl = saveBase64ImageToDrive(
        data.photoBase64,
        data.photoName || "referencia.jpg"
      );
    }

    if (data.type === "pending_review") {
      let sheetRev = ss.getSheetByName("Resenas");
      if (!sheetRev) {
        sheetRev = ss.insertSheet("Resenas");
        sheetRev.appendRow([
          "Fecha",
          "Nombre",
          "Zona",
          "Valoracion",
          "Opinion",
          "Foto URL",
          "Permiso",
          "Estado"
        ]);
      }

      sheetRev.appendRow([
        data.createdAt || new Date().toISOString(),
        data.name || "",
        data.neighborhood || "",
        data.rating || 5,
        data.text || "",
        photoUrl,
        data.consent ? "SI" : "NO",
        "Pendiente de revision"
      ]);

      MailApp.sendEmail({
        to: NOTIFICATION_EMAIL,
        subject: "Nueva resena pendiente · Cocina de Irina",
        body:
          "Hola Irina!\n\nTienes una nueva resena pendiente de revision:\n" +
          "Cliente: " + (data.name || "") + " (" + (data.neighborhood || "") + ")\n" +
          "Estrellas: " + (data.rating || 5) + "/5\n" +
          "Texto: " + (data.text || "") + "\n" +
          (photoUrl ? "Foto adjunta: " + photoUrl + "\n" : "")
      });
    } else {
      let sheetOrders = ss.getSheetByName("Pedidos");
      if (!sheetOrders) {
        sheetOrders = ss.insertSheet("Pedidos");
        sheetOrders.appendRow([
          "Fecha Solicitud",
          "Tipo",
          "Idioma",
          "Nombre",
          "Telefono",
          "Canal",
          "Entrega / Recogida",
          "CP / Zona",
          "Plato / Base",
          "Preparacion",
          "Personas",
          "Extras",
          "Fecha Deseada",
          "Hora",
          "Presupuesto",
          "Alergias",
          "Deseos / Notas",
          "Foto URL",
          "Permiso RGPD"
        ]);
      }

      sheetOrders.appendRow([
        data.createdAt || new Date().toISOString(),
        data.type || "order",
        data.language || "es",
        data.clientName || "",
        data.clientPhone || "",
        data.contactChannel || "WhatsApp",
        data.deliveryMode || "delivery",
        data.postalCode || "",
        data.dishName || data.dishBase || "",
        data.prepMethod || "",
        data.servings || "",
        data.addons || "",
        data.preferredDate || "",
        data.preferredTime || "",
        data.budget || "",
        data.allergies || "",
        data.wishes || "",
        photoUrl,
        data.consent ? "SI" : "NO"
      ]);

      MailApp.sendEmail({
        to: NOTIFICATION_EMAIL,
        subject: "Nuevo pedido de " + (data.clientName || "Cliente") + " · Cocina de Irina",
        body:
          "Hola Irina! Has recibido una nueva solicitud desde tu web:\n\n" +
          "Nombre: " + (data.clientName || "") + "\n" +
          "Telefono (" + (data.contactChannel || "WhatsApp") + "): " + (data.clientPhone || "") + "\n" +
          "Plato / Base: " + (data.dishName || data.dishBase || "") + "\n" +
          (data.prepMethod ? "Preparacion: " + data.prepMethod + "\n" : "") +
          (data.servings ? "Personas: " + data.servings + "\n" : "") +
          (data.addons ? "Extras: " + data.addons + "\n" : "") +
          "Fecha deseada: " + (data.preferredDate || "") + " (" + (data.preferredTime || "") + ")\n" +
          (data.budget ? "Presupuesto: " + data.budget + "\n" : "") +
          (data.postalCode ? "CP / Zona: " + data.postalCode + "\n" : "") +
          (data.allergies ? "ALERGIAS: " + data.allergies + "\n" : "") +
          (data.wishes ? "Deseos: " + data.wishes + "\n" : "") +
          (photoUrl ? "Foto de referencia: " + photoUrl + "\n" : "") +
          "\nRevisa tu Google Sheet para mas detalles."
      });
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
      ContentService.MimeType.JSON
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function saveBase64ImageToDrive(dataUrl, fileName) {
  const parts = dataUrl.split(",");
  const meta = parts[0];
  const base64Data = parts[1];
  const contentType = meta.substring(meta.indexOf(":") + 1, meta.indexOf(";"));
  const decoded = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(decoded, contentType, Date.now() + "_" + fileName);

  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  const folder = folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(DRIVE_FOLDER_NAME);

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}
