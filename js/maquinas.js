// Carga el CSV de máquinas y crea una tarjeta para cada fila.
const contenedorMaquinas = document.querySelector("#maquinas-lista");
const mensajeMaquinas = document.querySelector("#maquinas-mensaje");

function crearTarjeta(maquina) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "rounded-lg border border-slate-200 bg-white p-5 shadow-sm";

  const codigo = document.createElement("p");
  codigo.className = "text-sm font-bold uppercase tracking-wide text-amber-700";
  codigo.textContent = maquina.codigo;

  const nombre = document.createElement("h3");
  nombre.className = "mt-2 text-xl font-bold";
  nombre.textContent = maquina.nombre;

  const datos = document.createElement("dl");
  datos.className = "mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm";

  const detalles = [
    ["Tipo", maquina.tipo],
    ["Año", maquina.anio_adquisicion],
    ["Turnos", maquina.turnos],
    ["Coste por hora", `${Number(maquina.coste_hora_eur).toLocaleString("es-ES")} €/h`],
    ["Sección", maquina.seccion]
  ];

  detalles.forEach(([etiqueta, valor]) => {
    const termino = document.createElement("dt");
    termino.className = "text-slate-500";
    termino.textContent = etiqueta;

    const descripcion = document.createElement("dd");
    descripcion.className = "font-medium text-slate-800";
    descripcion.textContent = valor;

    datos.append(termino, descripcion);
  });

  tarjeta.append(codigo, nombre, datos);
  return tarjeta;
}

async function cargarMaquinas() {
  try {
    const respuesta = await fetch("datos/maquinas.csv");

    if (!respuesta.ok) {
      throw new Error(`No se pudo leer el CSV (HTTP ${respuesta.status}).`);
    }

    const contenidoCsv = await respuesta.text();
    const resultado = Papa.parse(contenidoCsv, {
      header: true,
      skipEmptyLines: true
    });

    if (resultado.errors.length > 0) {
      throw new Error("El archivo CSV tiene filas que no se han podido leer.");
    }

    resultado.data.forEach((maquina) => {
      contenedorMaquinas.append(crearTarjeta(maquina));
    });

    mensajeMaquinas.textContent = `${resultado.data.length} máquinas cargadas.`;
  } catch (error) {
    mensajeMaquinas.textContent = `No se pudieron cargar las máquinas: ${error.message}`;
    mensajeMaquinas.classList.add("text-red-700");
  }
}

cargarMaquinas();
