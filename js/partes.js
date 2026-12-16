// Pega aquí las direcciones públicas de la hoja CSV y del formulario de Google.
const SHEET_URL = "";
const FORMULARIO_URL = "";

const CAMPOS_REQUERIDOS = [
  "Marca temporal",
  "Código de operario",
  "Turno",
  "Máquina",
  "Pieza",
  "Piezas buenas",
  "Piezas defectuosas",
  "¿Ha habido incidencia?",
  "Descripción de la incidencia"
];

const botonActualizar = document.querySelector("#actualizar-partes");
const mensajePartes = document.querySelector("#estado-partes");
const mensajeSincronizacion = document.querySelector("#ultima-sincronizacion");
const cuerpoTabla = document.querySelector("#tabla-partes");
const mensajeQr = document.querySelector("#estado-qr");
const contenedorQr = document.querySelector("#codigo-qr");

const formatoNumero = new Intl.NumberFormat("es-ES");
const formatoPorcentaje = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

// Convierte fechas locales, ISO y fechas separadas por puntos o guiones.
function leerFecha(fechaTexto) {
  const partesIso = fechaTexto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?=$|[T ])/);
  if (partesIso) {
    const anio = Number(partesIso[1]);
    const mes = Number(partesIso[2]);
    const dia = Number(partesIso[3]);
    const diaIso = new Date(Date.UTC(anio, mes - 1, dia));

    if (diaIso.getUTCFullYear() !== anio ||
        diaIso.getUTCMonth() !== mes - 1 ||
        diaIso.getUTCDate() !== dia) {
      return null;
    }
  }

  const fechaIso = Date.parse(fechaTexto);
  if (/^\d{4}-\d{1,2}-\d{1,2}(?:$|[T ])/.test(fechaTexto) &&
      !Number.isNaN(fechaIso)) {
    return fechaIso;
  }

  const fechaLocal = fechaTexto.match(
    /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );

  if (fechaLocal) {
    const dia = Number(fechaLocal[1]);
    const mes = Number(fechaLocal[2]);
    const anio = Number(fechaLocal[3]);
    const hora = Number(fechaLocal[4] || 0);
    const minuto = Number(fechaLocal[5] || 0);
    const segundo = Number(fechaLocal[6] || 0);
    if (hora > 23 || minuto > 59 || segundo > 59) {
      return null;
    }

    const fecha = new Date(
      anio,
      mes - 1,
      dia,
      hora,
      minuto,
      segundo
    );

    if (fecha.getFullYear() === anio &&
        fecha.getMonth() === mes - 1 &&
        fecha.getDate() === dia) {
      return fecha.getTime();
    }
  }

  // El último intento admite formatos regionales como 12/15/2026.
  const fechaInternacional = Date.parse(fechaTexto);
  return Number.isNaN(fechaInternacional) ? null : fechaInternacional;
}

function leerCantidad(valor, nombreCampo, numeroFila) {
  const texto = String(valor ?? "").trim();
  const cantidad = Number(texto);

  if (texto === "" || !Number.isInteger(cantidad) || cantidad < 0) {
    throw new Error(
      `La fila ${numeroFila} tiene un valor no válido en «${nombreCampo}». Usa un entero igual o mayor que cero.`
    );
  }

  return cantidad;
}

function textoIncidenciaEsSi(valor) {
  return String(valor ?? "")
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") === "si";
}

function convertirFila(fila, numeroFila) {
  const filaLimpia = {};

  for (const [campo, valor] of Object.entries(fila)) {
    const nombreCampo = campo.replace(/^\uFEFF/, "").trim();
    filaLimpia[nombreCampo] = String(valor ?? "").trim();
  }

  const fecha = filaLimpia["Marca temporal"];
  if (!fecha) {
    throw new Error(`Falta la fecha en la fila ${numeroFila}.`);
  }

  const fechaOrden = leerFecha(fecha);
  if (fechaOrden === null) {
    throw new Error(
      `La fecha «${fecha}» de la fila ${numeroFila} no tiene un formato válido.`
    );
  }

  return {
    fecha,
    fechaOrden,
    operario: filaLimpia["Código de operario"],
    turno: filaLimpia["Turno"],
    maquina: filaLimpia["Máquina"],
    pieza: filaLimpia["Pieza"],
    buenas: leerCantidad(filaLimpia["Piezas buenas"], "Piezas buenas", numeroFila),
    defectuosas: leerCantidad(
      filaLimpia["Piezas defectuosas"],
      "Piezas defectuosas",
      numeroFila
    ),
    hayIncidencia: textoIncidenciaEsSi(filaLimpia["¿Ha habido incidencia?"]),
    descripcion: filaLimpia["Descripción de la incidencia"]
  };
}

function crearCelda(valor, clases = "") {
  const celda = document.createElement("td");
  celda.className = `p-3 ${clases}`.trim();
  celda.textContent = valor || "—";
  return celda;
}

function mostrarPartes(partes) {
  cuerpoTabla.replaceChildren();

  const ultimosPartes = partes.slice(0, 20);
  for (const parte of ultimosPartes) {
    const fila = document.createElement("tr");
    fila.className = parte.hayIncidencia
      ? "bg-orange-50 text-orange-950"
      : "bg-white";

    fila.append(
      crearCelda(parte.fecha, "whitespace-nowrap"),
      crearCelda(parte.operario, "whitespace-nowrap"),
      crearCelda(parte.turno, "whitespace-nowrap"),
      crearCelda(parte.maquina, "whitespace-nowrap font-semibold"),
      crearCelda(parte.pieza),
      crearCelda(formatoNumero.format(parte.buenas), "text-right tabular-nums"),
      crearCelda(formatoNumero.format(parte.defectuosas), "text-right tabular-nums"),
      crearCelda(parte.hayIncidencia ? "Sí" : "No", "font-semibold"),
      crearCelda(parte.descripcion, "whitespace-pre-line")
    );

    cuerpoTabla.append(fila);
  }

  if (ultimosPartes.length === 0) {
    const fila = document.createElement("tr");
    const celda = crearCelda("La hoja no contiene partes.", "text-center text-slate-500");
    celda.colSpan = 9;
    fila.append(celda);
    cuerpoTabla.append(fila);
  }
}

function mostrarResumen(partes) {
  const totalBuenas = partes.reduce((total, parte) => total + parte.buenas, 0);
  const totalDefectuosas = partes.reduce(
    (total, parte) => total + parte.defectuosas,
    0
  );
  const cantidadProducida = totalBuenas + totalDefectuosas;
  const porcentajeDefectuosas = cantidadProducida === 0
    ? 0
    : (totalDefectuosas / cantidadProducida) * 100;
  const cantidadIncidencias = partes.filter((parte) => parte.hayIncidencia).length;

  document.querySelector("#total-buenas").textContent = formatoNumero.format(totalBuenas);
  document.querySelector("#total-defectuosas").textContent =
    formatoNumero.format(totalDefectuosas);
  document.querySelector("#porcentaje-defectuosas").textContent =
    `${formatoPorcentaje.format(porcentajeDefectuosas)} %`;
  document.querySelector("#total-incidencias").textContent =
    formatoNumero.format(cantidadIncidencias);
}

function mostrarErrorPartes(mensaje) {
  mensajePartes.textContent = mensaje;
  mensajePartes.className =
    "mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900";
}

async function cargarPartes() {
  if (!SHEET_URL.trim()) {
    mostrarErrorPartes(
      "Falta configurar la dirección CSV. Pégala en la constante SHEET_URL de js/partes.js."
    );
    return;
  }

  let direccionCsv;
  try {
    direccionCsv = new URL(SHEET_URL);
  } catch {
    mostrarErrorPartes("La dirección CSV no es válida. Revisa SHEET_URL en js/partes.js.");
    return;
  }

  if (direccionCsv.protocol !== "https:") {
    mostrarErrorPartes("La dirección de la hoja debe empezar por https://.");
    return;
  }

  if (!window.Papa) {
    mostrarErrorPartes("No se pudo cargar PapaParse. Comprueba tu conexión a Internet.");
    return;
  }

  botonActualizar.disabled = true;
  mensajePartes.textContent = "Cargando los partes desde Google Sheets…";
  mensajePartes.className = "mt-4 rounded-lg bg-blue-50 p-4 text-blue-900";

  try {
    const respuesta = await fetch(direccionCsv.href, { cache: "no-store" });
    if (!respuesta.ok) {
      throw new Error(`Google Sheets respondió con el estado ${respuesta.status}.`);
    }

    const csv = await respuesta.text();
    const resultado = window.Papa.parse(csv, {
      header: true,
      skipEmptyLines: "greedy"
    });

    if (resultado.errors.length > 0) {
      throw new Error(`No se pudo leer el CSV: ${resultado.errors[0].message}`);
    }

    const encabezados = (resultado.meta.fields || []).map((campo) =>
      campo.replace(/^\uFEFF/, "").trim()
    );
    const camposFaltantes = CAMPOS_REQUERIDOS.filter(
      (campo) => !encabezados.includes(campo)
    );

    if (camposFaltantes.length > 0) {
      throw new Error(
        `Faltan columnas en la hoja: ${camposFaltantes.join(", ")}. Revisa que se haya publicado la pestaña correcta.`
      );
    }

    const partes = resultado.data.map((fila, indice) =>
      convertirFila(fila, indice + 2)
    );

    partes.sort((primero, segundo) => segundo.fechaOrden - primero.fechaOrden);
    mostrarResumen(partes);
    mostrarPartes(partes);
    mensajePartes.textContent =
      `Se han cargado ${formatoNumero.format(partes.length)} partes.`;
    mensajePartes.className =
      "mt-4 rounded-lg border border-green-200 bg-green-50 p-4 text-green-900";
    mensajeSincronizacion.textContent =
      `Última sincronización: ${new Intl.DateTimeFormat("es-ES", {
        dateStyle: "short",
        timeStyle: "medium"
      }).format(new Date())}`;
  } catch (error) {
    mostrarErrorPartes(
      `No se pudieron actualizar los partes. Comprueba el enlace CSV publicado y tu conexión. Detalle: ${error.message}`
    );
  } finally {
    botonActualizar.disabled = false;
  }
}

function mostrarCodigoQr() {
  if (!FORMULARIO_URL.trim()) {
    mensajeQr.textContent =
      "Falta configurar la dirección del formulario en la constante FORMULARIO_URL de js/partes.js.";
    return;
  }

  let direccionFormulario;
  try {
    direccionFormulario = new URL(FORMULARIO_URL);
  } catch {
    mensajeQr.textContent =
      "La dirección del formulario no es válida. Revisa FORMULARIO_URL en js/partes.js.";
    return;
  }

  if (direccionFormulario.protocol !== "https:") {
    mensajeQr.textContent = "La dirección del formulario debe empezar por https://.";
    return;
  }

  if (typeof window.QRCode !== "function") {
    mensajeQr.textContent =
      "No se pudo cargar el generador del QR. Comprueba tu conexión a Internet.";
    return;
  }

  new window.QRCode(contenedorQr, {
    text: direccionFormulario.href,
    width: 240,
    height: 240,
    colorDark: "#0f172a",
    colorLight: "#f8fafc",
    correctLevel: window.QRCode.CorrectLevel.M
  });
  mensajeQr.textContent = "Código QR listo para escanear o imprimir.";
}

botonActualizar.addEventListener("click", cargarPartes);
mostrarCodigoQr();
cargarPartes();
