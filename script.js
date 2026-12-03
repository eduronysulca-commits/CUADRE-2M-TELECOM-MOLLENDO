const API_URL = "https://script.google.com/macros/s/AKfycby7O1JRGeIEIO6aHUPjMloRTaJgGRgz1cEHnMuqnuFfzgtMxi0JFtybbi7ZISQ9ZpcoRw/exec";

const $ = id => document.getElementById(id);
const CAMPOS_AYER = ["efectivoInicial", "bolsaInicial", "recargasInicial"];
const CLAVE_EDICION = "609457533";   // cámbiala por la tuya

function bloquearSaldosIniciales(bloquear) {
  CAMPOS_AYER.forEach(id => {
    const campo = $(id);
    if (!campo) return;
    campo.readOnly = bloquear;
    campo.classList.toggle("bloqueado", bloquear);
  });
}

let campoPendiente = null;

function pedirClaveParaEditar(evento) {
  const campo = evento.currentTarget;
  if (!campo.readOnly) return;
  campoPendiente = campo;
  campo.blur();
  abrirModalClave();
}

function abrirModalClave() {
  const modal = $("modalClave");
  const caja = $("modalCaja");
  $("claveInput").value = "";
  $("claveError").textContent = "";
  caja.classList.remove("temblor", "error", "exito");
  caja.querySelector(".modal-icono").textContent = "🔒";
  modal.classList.remove("saliendo");
  modal.hidden = false;
  setTimeout(() => $("claveInput").focus(), 80);
}

function cerrarModalClave() {
  const modal = $("modalClave");
  modal.classList.add("saliendo");
  setTimeout(() => {
    modal.hidden = true;
    modal.classList.remove("saliendo");
  }, 220);
}

function validarClave() {
  const caja = $("modalCaja");
  const input = $("claveInput");

  if (input.value === CLAVE_EDICION) {
    caja.classList.remove("error");
    caja.classList.add("exito");
    caja.querySelector(".modal-icono").textContent = "🔓";
    $("claveError").textContent = "";
    bloquearSaldosIniciales(false);
    const campo = campoPendiente;
    setTimeout(() => {
      cerrarModalClave();
      setTimeout(() => campo?.focus(), 250);
    }, 650);
  } else {
    $("claveError").textContent = "Contraseña incorrecta";
    caja.classList.add("error");
    caja.classList.remove("temblor");
    void caja.offsetWidth;            // reinicia la animación
    caja.classList.add("temblor");
    input.select();
  }
}
// ======================================
// NAVEGACIÓN ENTRE PESTAÑAS
// ======================================

// ======================================
// NAVEGACIÓN ENTRE PESTAÑAS
// ======================================

const CLAVE_RESUMEN = "609457533";   // cámbiala por la tuya
let resumenDesbloqueado = false;

function cambiarVista(vista) {
  // El resumen pide contraseña cada vez que se entra
  if (vista === "resumen" && !resumenDesbloqueado) {
    pedirClaveResumen();
    return;
  }

  // Al salir del resumen se vuelve a bloquear
  if (vista !== "resumen") resumenDesbloqueado = false;

  $("vistaCuadre").hidden = vista !== "cuadre";
  $("vistaHistorial").hidden = vista !== "historial";
  $("vistaResumen").hidden = vista !== "resumen";

  $("btnNuevoCuadre").classList.toggle("activa", vista === "cuadre");
  $("btnHistorial").classList.toggle("activa", vista === "historial");
  $("btnResumen").classList.toggle("activa", vista === "resumen");

  if (vista === "historial") cargarHistorial2M();
  if (vista === "resumen") cargarResumen();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

const CLAVE_BORRADOR = "2mTelecom_borradorCuadre_v1";

let registrosAnteriores = [];
let temporizadorBorrador;
let cargandoSaldos = false;

const dinero = valor =>
  "S/ " + (Number(valor) || 0).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const numero = id => Number($(id)?.value || 0);

function fechaDeHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function poner(id, valor) {
  const elemento = $(id);
  if (elemento) elemento.value = valor ?? 0;
}

function mostrar(id, valor) {
  const elemento = $(id);
  if (elemento) elemento.textContent = valor;
}

function mensaje(id, texto) {
  mostrar(id, texto);
}

function guardarBorrador() {
  try {
    const datos = {};

    document.querySelectorAll("input, select, textarea").forEach(campo => {
    if (campo.id && campo.id !== "claveInput" && campo.id !== "fecha") datos[campo.id] = campo.value;
    });

    datos.celulares = obtenerCelulares();
    datos.caeq = obtenerCaeq();

    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(datos));
  } catch (error) {
    console.warn("No se pudo guardar el borrador", error);
  }
}

function programarBorrador() {
  clearTimeout(temporizadorBorrador);
  temporizadorBorrador = setTimeout(guardarBorrador, 300);
}

function restaurarBorrador() {
  try {
    const guardado = localStorage.getItem(CLAVE_BORRADOR);

    if (!guardado) return false;

    const datos = JSON.parse(guardado);

    document.querySelectorAll("input, select, textarea").forEach(campo => {
    if (campo.id && campo.id !== "fecha" && Object.hasOwn(datos, campo.id)) {
        campo.value = datos[campo.id];
      }
    });

    if (Array.isArray(datos.celulares) && $("filasCelulares")) {
      $("filasCelulares").replaceChildren();

      datos.celulares.forEach(c => {
        agregarCelular(c.modelo, c.precio, c.cantidad);
      });
    }

    if (Array.isArray(datos.caeq) && $("filasCaeq")) {
      $("filasCaeq").replaceChildren();

      datos.caeq.forEach(c => {
        agregarCaeq(c.nombre, c.monto || "");
      });
    }

    return true;
  } catch (error) {
    console.warn("No se pudo restaurar el borrador", error);
    return false;
  }
}

function solicitarJSONP(parametros) {
  return new Promise((resolve, reject) => {
    const callback = "jsonp_" + Date.now() + "_" +
      Math.random().toString(36).slice(2);

    const script = document.createElement("script");
    const consulta = new URLSearchParams({ ...parametros, callback });

    const temporizador = setTimeout(() => {
      limpiar();
      reject(new Error("Tiempo de espera agotado."));
    }, 20000);

    function limpiar() {
      clearTimeout(temporizador);
      delete window[callback];
      script.remove();
    }

    window[callback] = respuesta => {
      limpiar();
      resolve(respuesta);
    };

    script.onerror = () => {
      limpiar();
      reject(new Error("No se pudo conectar con Google Sheets."));
    };

    script.src = `${API_URL}?${consulta.toString()}`;
    document.body.appendChild(script);
  });
}

// =====================================================
// CAJA HUK
// =====================================================

function calcular() {
  // IMPORTES INICIALES
  const efectivoInicial = numero("efectivoInicial");
  const bolsaInicial = numero("bolsaInicial");
  const recargasInicial = numero("recargasInicial");

  // GANANCIAS Y GASTOS
  const gananciaRecaudo = numero("gananciaRecaudo");
  const gananciaRecargas = numero("gananciaRecargas");
  const gastosHuk = numero("gastosHuk");

  // IMPORTES DE CIERRE
  const efectivoCierre = numero("efectivoCierre");
  const bolsaCierre = numero("bolsaCierre");
  const recargasCierre = numero("recargasCierre");

  // 1. CAPITAL INICIAL
  const capitalInicial =
    efectivoInicial + bolsaInicial + recargasInicial;

  // 2. CAPITAL ESPERADO:
  // Los gastos HUK se RESTAN.
  // Las ganancias de recaudo y recargas se SUMAN.
  const capitalEsperado =
    capitalInicial
    - gastosHuk
    + gananciaRecaudo
    + gananciaRecargas;

  // 3. CAPITAL REAL DEL CIERRE
  const capitalReal =
    efectivoCierre + bolsaCierre + recargasCierre;

  // 4. DIFERENCIA FINAL (redondeada a 2 decimales)
  const diferencia = Math.round((capitalReal - capitalEsperado) * 100) / 100;

  // 5. MOSTRAR RESULTADOS
  mostrar("capitalInicial", dinero(capitalInicial));
  mostrar("resGastosHuk", dinero(gastosHuk));
  mostrar("resGananciaRecaudo", dinero(gananciaRecaudo));
  mostrar("resGananciaRecargas", dinero(gananciaRecargas));
  mostrar("capitalEsperado", dinero(capitalEsperado));
  mostrar("capitalReal", dinero(capitalReal));
  mostrar("diferencia", dinero(diferencia));
  mostrar("resCapitalReal", dinero(capitalReal));
  mostrar("resDiferencia", dinero(diferencia));

  // 6. ESTADO DEL CUADRE
  const estado = $("estadoHuk");
  if (estado) {
    const cuadrado = Math.abs(diferencia) < 0.005;
    estado.textContent = cuadrado ? "CUADRADO" : "CON DIFERENCIA";
    estado.classList.toggle("ok", cuadrado);
    estado.classList.toggle("bad", !cuadrado);
  }
}

// =====================================================
// CHIPS
// =====================================================

function calcularChips() {
  const casi = numero("casi");
  const prepago = numero("prepago");
  const pospago = numero("pospago");
  const yape = numero("yapeChips");
  const compras = numero("comprasChips");

  // Cantidad total de chips
  const cantidad = casi + prepago + pospago;

  // Calcular importes según el precio de cada chip
  const total = (casi * 10) + (prepago * 5) + (pospago * 1);

  // ACTUALIZAR EL CAMPO QUE SE ENVÍA A GOOGLE SHEETS
  $("totalChips").value = total;

  // Restar Yape y compras para obtener el efectivo
  const efectivo = total - yape - compras;

  mostrar("cantidadChips", cantidad);
  mostrar("resTotalChips", dinero(total));
  mostrar("resYapeChips", dinero(yape));
  mostrar("resComprasChips", dinero(compras));
  mostrar("efectivoChips", dinero(efectivo));
  mostrar("resEfectivoChips", dinero(efectivo));

  const estado = $("estadoChips");
  if (estado) {
    estado.textContent = "TOTAL: " + cantidad + " chips";
  }
}

// =====================================================
// EQUIPOS CAEQ (solo se registra, no se mezcla con chips)
// =====================================================

function agregarCaeq(nombre = "", monto = "") {
  const contenedor = $("filasCaeq");
  if (!contenedor) return null;

  const fila = document.createElement("div");
  fila.className = "caeq-fila";

  fila.innerHTML = `
    <span class="caeq-etiqueta">CAEQ (S/)</span>
    <input class="caeq-nombre" type="text" placeholder="Equipo">
    <input class="caeq-monto" type="number" min="0" step="0.01" placeholder="S/">
    <button type="button" class="button light cel-eliminar caeq-eliminar" aria-label="Quitar equipo">×</button>
  `;

  fila.querySelector(".caeq-nombre").value = nombre;
  fila.querySelector(".caeq-monto").value = monto;

  fila.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", calcularCaeq);
  });

  fila.querySelector(".caeq-eliminar").addEventListener("click", () => {
    fila.remove();
    calcularCaeq();
  });

  contenedor.appendChild(fila);
  calcularCaeq();
  return fila;
}

function obtenerCaeq() {
  return [...document.querySelectorAll("#filasCaeq .caeq-fila")].map(fila => ({
    nombre: fila.querySelector(".caeq-nombre")?.value.trim() || "",
    monto: Number(fila.querySelector(".caeq-monto")?.value || 0)
  }));
}

function totalCaeq() {
  return obtenerCaeq().reduce((suma, c) => suma + c.monto, 0);
}

function calcularCaeq() {
  mostrar("resEfectivoCaeq", dinero(totalCaeq()));
  programarBorrador();
}

// =====================================================
// CELULARES
// =====================================================

function agregarCelular(modelo = "", precio = 0, cantidad = 1) {
  const contenedor = $("filasCelulares");
  if (!contenedor) return;

  const fila = document.createElement("tr");

  fila.innerHTML = `
    <td><input class="cel-modelo" type="text" placeholder="Modelo"></td>
    <td><input class="cel-precio" type="number" min="0" step="0.01"></td>
    <td><input class="cel-cantidad" type="number" min="0" step="1"></td>
    <td class="cel-total">S/ 0.00</td>
    <td><button type="button" class="button light cel-eliminar">×</button></td>
  `;

  fila.querySelector(".cel-modelo").value = modelo;
  fila.querySelector(".cel-precio").value = precio;
  fila.querySelector(".cel-cantidad").value = cantidad;

  fila.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", calcularCelulares);
  });

  fila.querySelector(".cel-eliminar").addEventListener("click", () => {
    fila.remove();
    calcularCelulares();
  });

  contenedor.appendChild(fila);
  calcularCelulares();
}

function obtenerCelulares() {
  return [...document.querySelectorAll("#filasCelulares tr")].map(fila => ({
    modelo: fila.querySelector(".cel-modelo")?.value.trim() || "",
    precio: Number(fila.querySelector(".cel-precio")?.value || 0),
    cantidad: Number(fila.querySelector(".cel-cantidad")?.value || 0)
  }));
}

function calcularCelulares() {
  let total = 0;

  document.querySelectorAll("#filasCelulares tr").forEach(fila => {
    const precio = Number(fila.querySelector(".cel-precio")?.value || 0);
    const cantidad = Number(fila.querySelector(".cel-cantidad")?.value || 0);
    const subtotal = precio * cantidad;

    total += subtotal;

    const celda = fila.querySelector(".cel-total");
    if (celda) celda.textContent = dinero(subtotal);
  });

  const yape = numero("yapeCelulares");
  const efectivo = total - yape;

  mostrar("totalCelulares", dinero(total));
  mostrar("resYapeCelulares", dinero(yape));
  mostrar("efectivoCelulares", dinero(efectivo));
  mostrar("resEfectivoCelulares", dinero(efectivo));

  const estado = $("estadoCelulares");
  if (estado) {
    estado.textContent = total > 0
      ? "TOTAL CELULARES: " + dinero(total)
      : "AGREGA LOS CELULARES DEL DÍA";
  }

  programarBorrador();
}

// =====================================================
// SALDOS INICIALES DEL DÍA ANTERIOR
// =====================================================

async function cargarSaldosIniciales() {
  const fecha = $("fecha")?.value;
  if (!fecha || cargandoSaldos) return;

  cargandoSaldos = true;

  try {
    const respuesta = await solicitarJSONP({
      accion: "saldosIniciales",
      fecha
    });

    if (!respuesta.ok) {
      throw new Error(respuesta.mensaje || "No se pudieron consultar los saldos.");
    }

    if (respuesta.encontrado) {
      poner("efectivoInicial", respuesta.efectivoInicial);
      poner("bolsaInicial", respuesta.bolsaInicial);
      poner("recargasInicial", respuesta.recargasInicial);

      bloquearSaldosIniciales(true);

      calcular();
      guardarBorrador();

      console.log("Saldos copiados del día:", respuesta.fechaAnterior);
    } else {
      bloquearSaldosIniciales(false);
      console.log("No se encontró un cuadre anterior para la fecha elegida.");
    }
  } catch (error) {
    console.error("Error al cargar los saldos iniciales:", error);
  } finally {
    cargandoSaldos = false;
  }
}

// =====================================================
// GUARDAR CUADRE EN GOOGLE SHEETS
// =====================================================
// =====================================================
// FECHA DUPLICADA + LIMPIAR DESPUÉS DE GUARDAR
// =====================================================

function preguntarDuplicado(cantidad) {
  return new Promise(resolve => {
    const modal = $("modalDuplicado");

    $("textoDuplicado").textContent = cantidad > 1
      ? `Hay ${cantidad} cuadres guardados con esta fecha. ¿Qué quieres hacer?`
      : "Ya hay un cuadre guardado con esta fecha. ¿Qué quieres hacer?";

    const cerrar = decision => {
      modal.hidden = true;
      resolve(decision);
    };

    $("dupReemplazar").onclick = () => cerrar("reemplazar");
    $("dupGuardar").onclick = () => cerrar("nuevo");
    $("dupCancelar").onclick = () => cerrar("cancelar");

    modal.hidden = false;
  });
}

function limpiarFormulario() {
  document.querySelectorAll("input").forEach(campo => {
    if (campo.id === "claveInput" || campo.type === "date") return;
    campo.value = campo.type === "text" ? "" : 0;
  });

  poner("fecha", fechaDeHoy());

  $("filasCelulares")?.replaceChildren();
  agregarCelular();
  $("filasCaeq")?.replaceChildren();

  calcular();
  calcularChips();
  calcularCaeq();
  calcularDesgloseEfectivo(false);

  bloquearSaldosIniciales(false);
  cargarSaldosIniciales();
}

async function guardarCuadre() {
  const boton = $("guardar");
  if (boton) boton.disabled = true;

  let reemplazar = false;

  try {
    const fecha = $("fecha")?.value || fechaDeHoy();
    const r = await solicitarJSONP({ accion: "existeFecha", fecha });

    if (r && r.ok && r.existe) {
      const decision = await preguntarDuplicado(r.cantidad);

      if (decision === "cancelar") {
        if (boton) boton.disabled = false;
        return;
      }

      reemplazar = decision === "reemplazar";
    }
  } catch (error) {
    console.warn("No se pudo verificar si la fecha ya existe", error);
  }

  await enviarCuadre(reemplazar);
}

async function enviarCuadre(reemplazar = false) {
  const boton = $("guardar");
  if (boton) boton.disabled = true;

  const capitalInicial =
    numero("efectivoInicial") + numero("bolsaInicial") + numero("recargasInicial");

  const capitalEsperado =
    capitalInicial
    - numero("gastosHuk")
    + numero("gananciaRecaudo")
    + numero("gananciaRecargas");

  const capitalReal =
    numero("efectivoCierre") + numero("bolsaCierre") + numero("recargasCierre");

  const diferencia = Math.round((capitalReal - capitalEsperado) * 100) / 100;

  const totalCelulares = obtenerCelulares().reduce(
    (suma, c) => suma + c.precio * c.cantidad, 0
  );

  const listaCaeq = obtenerCaeq().filter(c => c.nombre || c.monto);
  const sumaCaeq = listaCaeq.reduce((suma, c) => suma + c.monto, 0);

  const payload = {
    accion: "guardar",
    reemplazar: reemplazar,
    fecha: $("fecha")?.value || fechaDeHoy(),

    efectivoInicial: numero("efectivoInicial"),
    bolsaInicial: numero("bolsaInicial"),
    recargasInicial: numero("recargasInicial"),

    gananciaRecaudo: numero("gananciaRecaudo"),
    gananciaRecargas: numero("gananciaRecargas"),
    gastosHuk: numero("gastosHuk"),

    efectivoCierre: numero("efectivoCierre"),
    bolsaCierre: numero("bolsaCierre"),
    recargasCierre: numero("recargasCierre"),

    capitalInicial,
    capitalEsperado,
    capitalReal,
    diferencia,
    estadoHuk: Math.abs(diferencia) < 0.005 ? "Cuadrada" : "Con diferencia",

    casi: numero("casi"),
    prepago: numero("prepago"),
    pospago: numero("pospago"),
    cantidadChips: numero("casi") + numero("prepago") + numero("pospago"),
    totalChips: numero("totalChips"),
    yapeChips: numero("yapeChips"),
    productoCompras: $("productoCompras")?.value.trim() || "",
    comprasChips: numero("comprasChips"),
    efectivoChips: numero("totalChips") - numero("yapeChips") - numero("comprasChips"),

    yapeCelulares: numero("yapeCelulares"),
    totalCelulares,
    efectivoCelulares: totalCelulares - numero("yapeCelulares"),

    productoCaeq: listaCaeq
      .map(c => (c.nombre || "Equipo") + " S/" + c.monto)
      .join(" + "),
    totalCaeq: sumaCaeq,

    celulares: obtenerCelulares().filter(c => c.modelo || c.precio || c.cantidad)
  };

  try {
    // Mostrar animación de carga
    mostrarCargandoCuadre();

    await fetch(API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    // Ocultar carga
    ocultarCargandoCuadre();

    // Mostrar mensaje de guardado
    mostrarCuadreGuardado();

        // Cerrar el desglose si está abierto
    window.cerrarDesglose?.();

    // Los datos se quedan en pantalla y también guardados en el navegador
    guardarBorrador();

  } catch (error) {
    console.error(error);

    ocultarCargandoCuadre();

    mensaje("mensajeGuardado", "Error de conexión. Intenta nuevamente.");

  } finally {
    ocultarCargandoCuadre();

    if (boton) boton.disabled = false;
  }
}

// =====================================================
// BUSCAR Y MOSTRAR HISTORIAL
// =====================================================

async function cargarHistorial2M() {
  const cuerpo = $("filasHistorial");

  if (cuerpo) cuerpo.replaceChildren();
  mensaje("mensajeHistorial", "Buscando cuadres...");

  try {
    const respuesta = await solicitarJSONP({
      accion: "historial",
      desde: $("histDesde")?.value || "",
      hasta: $("histHasta")?.value || "",
      estado: $("histEstado")?.value || "todos"
    });

    if (!respuesta || respuesta.ok !== true) {
      throw new Error(respuesta?.mensaje || "No se pudo obtener el historial.");
    }

    registrosAnteriores = respuesta.registros || [];
    mostrarHistorial2M(registrosAnteriores);

    mensaje("mensajeHistorial",
      `Se encontraron ${registrosAnteriores.length} cuadre(s).`);
  } catch (error) {
    console.error("Error al buscar historial:", error);
    mensaje("mensajeHistorial", "Error al buscar: " + error.message);
  }
}

function mostrarHistorial2M(registros) {
  const cuerpo = $("filasHistorial");
  if (!cuerpo) return;

  cuerpo.replaceChildren();

  if (!registros.length) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = 5;
    celda.textContent = "No se encontraron cuadres.";
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
    return;
  }

  registros.forEach(registro => {
    const fila = document.createElement("tr");
    const diferencia = Number(registro.Diferencia) || 0;
    const cuadrada = Math.abs(diferencia) < 0.005;

    const valores = [
      registro.Fecha || "",
      dinero(registro.CapitalReal),
      dinero(diferencia),
      cuadrada ? "Cuadrada" : "Con diferencia"
    ];

    valores.forEach(valor => {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.appendChild(celda);
    });

    const celdaAccion = document.createElement("td");
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "button light";
    boton.textContent = "Ver detalle";
    boton.addEventListener("click", () => verDetalle2M(registro.ID));

    celdaAccion.appendChild(boton);
    fila.appendChild(celdaAccion);
    cuerpo.appendChild(fila);
  });
}

// =====================================================
// DETALLE DE UN CUADRE ANTERIOR
// =====================================================

function llenarTablaDetalle(idCuerpo, lista) {
  const cuerpo = $(idCuerpo);
  if (!cuerpo) return;

  cuerpo.replaceChildren();

  (lista || []).forEach(item => {
    const fila = document.createElement("tr");

    [
      item.modelo,
      dinero(item.precio),
      item.cantidad,
      dinero(item.total)
    ].forEach(valor => {
      const celda = document.createElement("td");
      celda.textContent = valor ?? "";
      fila.appendChild(celda);
    });

    cuerpo.appendChild(fila);
  });
}
function llenarTablaCaeq(texto) {
  const cuerpo = $("filasDetalleCaeq");
  if (!cuerpo) return;

  cuerpo.replaceChildren();

  const items = String(texto || "")
    .split(" + ")
    .map(s => s.trim())
    .filter(Boolean);

  if (!items.length) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = 2;
    celda.textContent = "Sin equipos CAEQ registrados.";
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
    return;
  }

  items.forEach(item => {
    // "REDMI S/200" -> nombre "REDMI", monto 200
    const m = item.match(/^(.*?)\s*S\/\s*([\d.,]+)$/);
    const nombre = m ? m[1] : item;
    const monto = m ? dinero(Number(m[2])) : "";

    const fila = document.createElement("tr");

    [nombre, monto].forEach(valor => {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.appendChild(celda);
    });

    cuerpo.appendChild(fila);
  });
} 
async function verDetalle2M(id) {
  try {
    const respuesta = await solicitarJSONP({ accion: "detalle", id });

    if (!respuesta || !respuesta.ok) {
      throw new Error(respuesta?.mensaje || "No se pudo cargar el detalle.");
    }

    const registro = registrosAnteriores.find(
      r => String(r.ID) === String(id)
    );

    const panel = $("detalleHistorico");
    if (panel) panel.hidden = false;

    mostrar("fechaDetalleHistorico",
      "Fecha del cuadre: " + (registro?.Fecha || ""));

    const resumen = $("resumenDetalleHistorico");
    if (resumen) {
      resumen.replaceChildren();

      const campos = [
  ["Efectivo inicial", "EfectivoInicial"],
  ["Bolsa inicial", "BolsaInicial"],
  ["Recargas inicial", "RecargasInicial"],
  ["Ganancia recaudo", "GananciaRecaudo"],
  ["Ganancia recargas", "GananciaRecargas"],
  ["Gastos HUK", "GastosHuk"],
  ["Efectivo cierre", "EfectivoCierre"],
  ["Bolsa cierre", "BolsaCierre"],
  ["Recargas cierre", "RecargasCierre"],
  ["Capital esperado", "CapitalEsperado"],
  ["Capital real", "CapitalReal"],
  ["Diferencia", "Diferencia"],
  ["Total chips", "TotalChips"],
  ["Yape chips", "YapeChips"],
  ["Compras tienda", "ComprasChips"],
  ["Total celulares", "TotalCelulares"],
  ["Yape celulares", "YapeCelulares"],
  ["Total CAEQ", "TotalCaeq"]
];

      campos.forEach(([etiqueta, clave]) => {
        const bloque = document.createElement("div");
        const titulo = document.createElement("span");
        const valor = document.createElement("strong");

        titulo.textContent = etiqueta;
        valor.textContent = dinero(registro?.[clave]);

        bloque.append(titulo, valor);
        resumen.appendChild(bloque);
      });
    }

    llenarTablaDetalle("filasDetalleHistorico", respuesta.celulares);
    llenarTablaCaeq(registro?.ProductoCaeq);
    panel?.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error(error);
    alert("No se pudo abrir el detalle: " + error.message);
  }
}

// =====================================================
// INICIALIZACIÓN
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
  if (!$("fecha").value) poner("fecha", fechaDeHoy());

  restaurarBorrador();

  // BOTONES DE NAVEGACIÓN
  $("btnNuevoCuadre")?.addEventListener("click", () => {
    cambiarVista("cuadre");
  });

  $("btnHistorial")?.addEventListener("click", () => {
    cambiarVista("historial");
  });

  $("fecha")?.addEventListener("change", cargarSaldosIniciales);

  // Pedir contraseña al tocar los saldos de ayer
  CAMPOS_AYER.forEach(id => $(id)?.addEventListener("click", pedirClaveParaEditar));

  $("claveAceptar")?.addEventListener("click", validarClave);
  $("claveCancelar")?.addEventListener("click", cerrarModalClave);
  $("claveInput")?.addEventListener("keydown", e => {
    e.stopPropagation();              // evita el salto de campo con Enter
    if (e.key === "Enter") validarClave();
    if (e.key === "Escape") cerrarModalClave();
  });
  $("modalClave")?.addEventListener("click", e => {
    if (e.target.id === "modalClave") cerrarModalClave();
  });

  document.querySelectorAll("input, select, textarea").forEach(campo => {
    campo.addEventListener("input", () => {
      calcular();
      programarBorrador();
    });

    campo.addEventListener("change", () => {
      calcular();
      programarBorrador();
    });
  });

  // Guardar también los cambios en filas agregadas dinámicamente
  document.addEventListener("input", evento => {
    if (evento.target.matches("input, select, textarea")) {
      programarBorrador();
    }
  });

  document.addEventListener("change", evento => {
    if (evento.target.matches("input, select, textarea")) {
      programarBorrador();
    }
  });

  $("agregarCelular")?.addEventListener("click", () => agregarCelular());

  // ACTUALIZAR EFECTIVO CUANDO CAMBIE EL YAPE
  $("yapeCelulares")?.addEventListener("input", calcularCelulares);
  $("yapeCelulares")?.addEventListener("change", calcularCelulares);
  $("agregarCaeq")?.addEventListener("click", () => {
    agregarCaeq()?.querySelector(".caeq-nombre")?.focus();
  });

  $("guardar")?.addEventListener("click", guardarCuadre);

  $("buscarHistorial")?.addEventListener("click", cargarHistorial2M);
  $("actualizarHistorial")?.addEventListener("click", cargarHistorial2M);

  $("histDesde")?.addEventListener("change", cargarHistorial2M);
  $("histHasta")?.addEventListener("change", cargarHistorial2M);
  $("histEstado")?.addEventListener("change", cargarHistorial2M);

  $("cerrarDetalleHistorico")?.addEventListener("click", () => {
    const panel = $("detalleHistorico");
    if (panel) panel.hidden = true;
  });

  $("limpiar")?.addEventListener("click", () => {
    if (!confirm("¿Deseas limpiar los datos del formulario?")) return;

    document.querySelectorAll("input").forEach(campo => {
      if (campo.id !== "fecha" && campo.type !== "date") {
        campo.value = campo.type === "text" ? "" : 0;
      }
    });

    poner("fecha", fechaDeHoy());
    $("filasCelulares")?.replaceChildren();
    agregarCelular();
    localStorage.removeItem(CLAVE_BORRADOR);
    calcular();
    calcularChips();
    $("filasCaeq")?.replaceChildren();
    calcularCaeq();
  });

  $("imprimir")?.addEventListener("click", () => window.print());

  if (!$("filasCelulares")?.children.length) {
    agregarCelular();
  }

  calcular();
  calcularCaeq();
  cargarSaldosIniciales();
});

document.addEventListener("DOMContentLoaded", function () {
  ["casi", "prepago", "pospago", "yapeChips", "comprasChips"].forEach(function (id) {
    const campo = document.getElementById(id);

    if (campo) {
      campo.addEventListener("input", calcularChips);
      campo.addEventListener("change", calcularChips);
    }
  });

  calcularChips();
});

// =====================================================
// DESGLOSE DE EFECTIVO
// =====================================================

function calcularDesgloseEfectivo(actualizarCierre = true) {
  let totalCentimos = 0;

  document.querySelectorAll(".cantidad-efectivo").forEach(campo => {
    // Lo que escribes es el monto en soles de esa fila
    const montoCentimos = Math.max(0, Math.round((Number(campo.value) || 0) * 100));

    totalCentimos += montoCentimos;

    // billete100 -> subtotal100, moneda050 -> subtotal050
    const sufijo = campo.id.replace("billete", "").replace("moneda", "");
    mostrar("subtotal" + sufijo, "S/ " + (montoCentimos / 100).toFixed(2));
  });

  const total = totalCentimos / 100;

  mostrar("totalEfectivoContado", "S/ " + total.toFixed(2));

  // Pasar el total a Efectivo cierre de CAJA HUK
  if (actualizarCierre) {
    const efectivoCierre = $("efectivoCierre");

    if (efectivoCierre) {
      efectivoCierre.value = total.toFixed(2);
      efectivoCierre.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
}

// Al escribir en una fila: calcula y actualiza Efectivo cierre
document.addEventListener("input", evento => {
  if (evento.target.matches(".cantidad-efectivo")) {
    calcularDesgloseEfectivo(true);
  }
});

// Al abrir la página: solo muestra los subtotales (no toca Efectivo cierre)
document.addEventListener("DOMContentLoaded", () => {
  calcularDesgloseEfectivo(false);
});

// Al presionar "Limpiar datos": refresca los subtotales del desglose
document.addEventListener("DOMContentLoaded", () => {
  $("limpiar")?.addEventListener("click", () => {
    calcularDesgloseEfectivo(false);
  });
});

// =====================================================
// MODALES
// =====================================================

function mostrarCuadreGuardado() {
  const modal = document.getElementById("modalGuardado");

  modal.style.display = "flex";

  setTimeout(() => {
    modal.style.display = "none";
  }, 2500);
}

function mostrarCargandoCuadre() {
  const modal = document.getElementById("modalCargando");

  if (modal) {
    modal.style.display = "flex";
  }
}

function ocultarCargandoCuadre() {
  const modal = document.getElementById("modalCargando");

  if (modal) {
    modal.style.display = "none";
  }
}

// ==========================================
// AVANZAR AL SIGUIENTE CAMPO CON ENTER
// ==========================================

document.addEventListener("keydown", function (event) {

  if (event.key !== "Enter") return;

  const actual = event.target;

  // Solo funciona en campos de escritura
  if (!actual.matches("input, select, textarea")) return;

  event.preventDefault();

  // Obtener todos los campos visibles y habilitados
  const campos = [...document.querySelectorAll(
    'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), select, textarea'
  )].filter(campo => {
    return !campo.disabled &&
           campo.getClientRects().length > 0;
  });

  // Buscar la posición del campo actual
  const posicion = campos.indexOf(actual);

  // Avanzar al siguiente campo
  if (posicion !== -1 && posicion < campos.length - 1) {
    campos[posicion + 1].focus();
  }

});

// ==========================================
// BOTÓN OCULTAR / MOSTRAR DESGLOSE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  const boton = $("btnToggleDesglose");
  const primeraFila = document.querySelector(".desglose-fila");
  if (!boton || !primeraFila) return;

  // Contenedor que tiene SOLO las filas (nunca incluye el total)
  const filas = primeraFila.parentElement;

  // Seguro: si el total quedó dentro de las filas, lo saca
  const total = document.querySelector(".desglose-efectivo .desglose-total");
  if (total && filas.contains(total)) filas.after(total);

  // Empieza oculto al abrir la página
  filas.style.display = "none";
  boton.textContent = "Mostrar";

  let animando = false;

  // Permite cerrar el desglose desde otras partes del código
  window.cerrarDesglose = () => {
    if (boton.textContent.trim() === "Ocultar") boton.click();
  };

  boton.addEventListener("click", () => {
    if (animando) return;
    animando = true;

    const ocultar = boton.textContent.trim() === "Ocultar";
    const opciones = { duration: 450, easing: "ease-in-out" };

    const cerrado = {
      height: "0px",
      opacity: 0,
      transform: "translateY(-10px)",
      paddingTop: "0px",
      paddingBottom: "0px",
      marginTop: "0px",
      marginBottom: "0px"
    };

    filas.style.overflow = "hidden";

    if (ocultar) {
      const cs = getComputedStyle(filas);
      const abierto = {
        height: filas.offsetHeight + "px",
        opacity: 1,
        transform: "translateY(0)",
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        marginTop: cs.marginTop,
        marginBottom: cs.marginBottom
      };

      filas.animate([abierto, cerrado], opciones).onfinish = () => {
        filas.style.display = "none";
        animando = false;
      };

      boton.textContent = "Mostrar";
    } else {
      filas.style.display = "";

      const cs = getComputedStyle(filas);
      const abierto = {
        height: filas.offsetHeight + "px",
        opacity: 1,
        transform: "translateY(0)",
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        marginTop: cs.marginTop,
        marginBottom: cs.marginBottom
      };

      filas.animate([cerrado, abierto], opciones).onfinish = () => {
        filas.style.overflow = "";
        animando = false;
      };

      boton.textContent = "Ocultar";
    }
  });
});

// =====================================================
// VISTA COMPACTA (todo en una sola pantalla)
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
  const boton = $("btnCompacto");
  const CLAVE_VISTA = "2mTelecom_vistaCompacta";

  function aplicarVista(compacta) {
    document.body.classList.toggle("compacto", compacta);
    if (boton) boton.textContent = compacta ? "Vista amplia" : "Vista compacta";
    try { localStorage.setItem(CLAVE_VISTA, compacta ? "1" : "0"); } catch (e) {}
  }

  let guardada = null;
  try { guardada = localStorage.getItem(CLAVE_VISTA); } catch (e) {}

  // La primera vez arranca en vista compacta
  aplicarVista(guardada === null ? true : guardada === "1");

  boton?.addEventListener("click", () => {
    aplicarVista(!document.body.classList.contains("compacto"));
  });
});
// =====================================================
// MODO CLARO / OSCURO
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
  const boton = $("btnTema");
  const CLAVE_TEMA = "2mTelecom_tema";
  const html = document.documentElement;

  function aplicarTema(oscuro) {
    html.classList.toggle("oscuro", oscuro);
    if (boton) boton.textContent = oscuro ? "☀️" : "🌙";
    try { localStorage.setItem(CLAVE_TEMA, oscuro ? "oscuro" : "claro"); } catch (e) {}
  }

  // Si nunca eligió, usa el tema del dispositivo
  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE_TEMA); } catch (e) {}

  const prefiereOscuro = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  aplicarTema(guardado === null ? prefiereOscuro : guardado === "oscuro");

  boton?.addEventListener("click", () => {
    aplicarTema(!html.classList.contains("oscuro"));
  });

  // Al imprimir siempre sale en claro (ahorra tinta)
  let eraOscuro = false;
  window.addEventListener("beforeprint", () => {
    eraOscuro = html.classList.contains("oscuro");
    html.classList.remove("oscuro");
  });
  window.addEventListener("afterprint", () => {
    if (eraOscuro) html.classList.add("oscuro");
  });
});
// =====================================================
// DESACTIVAR AUTOCOMPLETADO DEL NAVEGADOR
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
  const apagar = campo => campo.setAttribute("autocomplete", "off");

  document.querySelectorAll("input").forEach(apagar);

  // También para las filas que se agregan después (celulares y CAEQ)
  new MutationObserver(cambios => {
    cambios.forEach(c => {
      c.addedNodes.forEach(nodo => {
        if (nodo.nodeType !== 1) return;
        if (nodo.matches("input")) apagar(nodo);
        nodo.querySelectorAll?.("input").forEach(apagar);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });
});
// =====================================================
// RESUMEN: FILTROS, TARJETAS, GRÁFICO Y RANKING
// =====================================================

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

let rangoActivo = "mes";
let pedidoResumen = 0;
let graficoVentas = null;
let datosVentasDia = [];

// ---------- Fechas ----------

function aISO(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
}

function deISO(texto) {
  const [a, m, d] = texto.split("-").map(Number);
  return new Date(a, m - 1, d);
}

function sumarDias(fecha, n) {
  const r = new Date(fecha);
  r.setDate(r.getDate() + n);
  return r;
}

function textoFecha(fecha, conAnio) {
  return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}` + (conAnio ? " " + fecha.getFullYear() : "");
}

function textoRango(desde, hasta) {
  if (aISO(desde) === aISO(hasta)) return textoFecha(desde, true);
  const mismoAnio = desde.getFullYear() === hasta.getFullYear();
  return textoFecha(desde, !mismoAnio) + " – " + textoFecha(hasta, true);
}

// Cada rango trae también el período anterior con el que se compara
function calcularRango(tipo) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const y = hoy.getFullYear();
  const m = hoy.getMonth();

  if (tipo === "hoy") {
    return { desde: hoy, hasta: hoy, antDesde: sumarDias(hoy, -1), antHasta: sumarDias(hoy, -1) };
  }

  if (tipo === "semana") {
    const lunes = sumarDias(hoy, -((hoy.getDay() + 6) % 7));
    return { desde: lunes, hasta: hoy, antDesde: sumarDias(lunes, -7), antHasta: sumarDias(hoy, -7) };
  }

  if (tipo === "mespasado") {
    return {
      desde: new Date(y, m - 1, 1),
      hasta: new Date(y, m, 0),
      antDesde: new Date(y, m - 2, 1),
      antHasta: new Date(y, m - 1, 0)
    };
  }

  // "mes": del 1 hasta hoy, contra los mismos días del mes anterior
  const antDesde = new Date(y, m - 1, 1);
  const ultimoDiaAnterior = new Date(y, m, 0).getDate();

  return {
    desde: new Date(y, m, 1),
    hasta: hoy,
    antDesde: antDesde,
    antHasta: new Date(antDesde.getFullYear(), antDesde.getMonth(), Math.min(hoy.getDate(), ultimoDiaAnterior))
  };
}

function obtenerRango() {
  if (rangoActivo !== "personalizado") return calcularRango(rangoActivo);

  const desde = $("rsDesde")?.value;
  const hasta = $("rsHasta")?.value;

  if (!desde || !hasta) {
    avisoResumen("Elige las fechas Desde y Hasta.", true);
    return null;
  }

  if (desde > hasta) {
    avisoResumen("La fecha Desde no puede ser posterior a Hasta.", true);
    return null;
  }

  const d = deISO(desde);
  const h = deISO(hasta);
  const dias = Math.round((h - d) / 86400000) + 1;

  return { desde: d, hasta: h, antDesde: sumarDias(d, -dias), antHasta: sumarDias(d, -1) };
}

// ---------- Utilidades ----------

function avisoResumen(texto, esError) {
  const el = $("rsMensaje");
  if (!el) return;
  el.textContent = texto;
  el.classList.toggle("error", !!esError);
}

function colorCss(nombre, defecto) {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  return valor || defecto;
}

function conAlfa(hex, alfa) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alfa})`;
}

function ponerVariacion(id, actual, anterior) {
  const el = $(id);
  if (!el) return;

  if (typeof anterior !== "number" || !(anterior > 0)) {
    el.hidden = true;
    return;
  }

  const pct = Math.round(((actual - anterior) / anterior) * 100);

  el.hidden = false;
  el.className = "rs-pildora " + (pct > 0 ? "sube" : pct < 0 ? "baja" : "igual");
  el.textContent = (pct > 0 ? "↑ " : pct < 0 ? "↓ " : "= ") + Math.abs(pct) + "%";
}

function llenarTablaResumen(idCuerpo, filas, columnas, textoVacio) {
  const cuerpo = $(idCuerpo);
  if (!cuerpo) return;

  cuerpo.replaceChildren();

  if (!filas.length) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = columnas;
    celda.textContent = textoVacio;
    fila.appendChild(celda);
    cuerpo.appendChild(fila);
    return;
  }

  filas.forEach(valores => {
    const fila = document.createElement("tr");

    valores.forEach(valor => {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.appendChild(celda);
    });

    cuerpo.appendChild(fila);
  });
}

// ---------- Datos ----------

async function pedirPeriodo(desde, hasta) {
  const [g, c] = await Promise.all([
    solicitarJSONP({ accion: "resumenGeneral", desde, hasta }),
    solicitarJSONP({ accion: "resumenCelulares", desde, hasta })
  ]);

  if (!g || g.ok !== true) throw new Error(g?.mensaje || "No se pudo obtener el resumen general.");
  if (!c || c.ok !== true) throw new Error(c?.mensaje || "No se pudo obtener el resumen de celulares.");

  return { g, c };
}

function detallePorDia(g, c) {
  const mapa = {};
  const fila = f => (mapa[f] = mapa[f] || { fecha: f, cel: 0, chips: 0, caeq: 0, huk: 0, gastos: 0 });

  (g.dias || []).forEach(d => {
    const x = fila(d.fecha);
    x.chips += d.totalChips;
    x.caeq += d.totalCaeq;
    x.huk += d.gananciaHuk;
    x.gastos += d.gastos;
  });

  (c.dias || []).forEach(d => {
    fila(d.fecha).cel += d.total;
  });

  return Object.values(mapa).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

async function cargarResumen() {
  const rango = obtenerRango();
  if (!rango) return;

  const turno = ++pedidoResumen;

  avisoResumen("Calculando resumen...", false);
  mostrar("rsRango", textoRango(rango.desde, rango.hasta));
  mostrar("rsComparacion", "Comparado con: " + textoRango(rango.antDesde, rango.antHasta));

  try {
    const [actual, anterior] = await Promise.all([
      pedirPeriodo(aISO(rango.desde), aISO(rango.hasta)),
      pedirPeriodo(aISO(rango.antDesde), aISO(rango.antHasta)).catch(() => null)
    ]);

    if (turno !== pedidoResumen) return;   // llegó tarde: ya hay otra consulta

    pintarResumen(actual, anterior);
    avisoResumen("", false);
  } catch (error) {
    if (turno !== pedidoResumen) return;
    console.error(error);
    avisoResumen("Error: " + error.message, true);
  }
}

// ---------- Pantalla ----------

function pintarResumen(actual, anterior) {
  const t = actual.g.totales;
  const c = actual.c;
  const tp = anterior ? anterior.g.totales : null;
  const cp = anterior ? anterior.c : null;

  mostrar("rsNeta", dinero(t.gananciaNeta));
  mostrar("rsRecaudo", dinero(t.gananciaRecaudo));
  mostrar("rsRecargas", dinero(t.gananciaRecargas));
  mostrar("rsGastos", dinero(t.gastosHuk));

  mostrar("rsCelCant", String(c.totalEquipos));
  mostrar("rsCelMonto", dinero(c.totalVentas));
  mostrar("rsChipCant", String(t.cantidadChips));
  mostrar("rsChipMonto", dinero(t.totalChips));
  mostrar("rsCaeqCant", String(t.equiposCaeq));
  mostrar("rsCaeqMonto", dinero(t.totalCaeq));

  ponerVariacion("rsNetaVar", t.gananciaNeta, tp?.gananciaNeta);
  ponerVariacion("rsCelVar", c.totalVentas, cp?.totalVentas);
  ponerVariacion("rsChipVar", t.totalChips, tp?.totalChips);
  ponerVariacion("rsCaeqVar", t.totalCaeq, tp?.totalCaeq);

  const dias = detallePorDia(actual.g, c);

  datosVentasDia = dias
    .slice()
    .reverse()
    .map(d => ({ fecha: d.fecha, total: Math.round((d.cel + d.chips + d.caeq) * 100) / 100 }));

  dibujarGrafico();
  dibujarRanking(c.modelos || []);

  llenarTablaResumen(
    "rsFilasDias",
    dias.map(d => [d.fecha, dinero(d.cel), dinero(d.chips), dinero(d.caeq), dinero(d.huk), dinero(d.gastos)]),
    6,
    "No hay cuadres en este período."
  );

  llenarTablaResumen(
    "rsFilasCaeq",
    (actual.g.caeq || []).map(e => [e.equipo, e.cantidad, dinero(e.total)]),
    3,
    "No hay equipos CAEQ en este período."
  );
}

function dibujarGrafico() {
  const lienzo = $("graficoVentasDia");
  const vacio = $("graficoVacio");
  if (!lienzo || !vacio) return;

  if (graficoVentas) {
    graficoVentas.destroy();
    graficoVentas = null;
  }

  const hayLibreria = typeof Chart !== "undefined";

  if (!datosVentasDia.length || !hayLibreria) {
    lienzo.hidden = true;
    vacio.hidden = false;
    vacio.textContent = hayLibreria
      ? "No hay ventas en este período."
      : "No se pudo cargar la librería de gráficos.";
    return;
  }

  lienzo.hidden = false;
  vacio.hidden = true;

  const base = colorCss("--mov", "#1f6aa5");
  const tinta = colorCss("--texto-suave", "#66798a");
  const rejilla = colorCss("--borde", "#d9e1e8");
  const maximo = Math.max(...datosVentasDia.map(d => d.total));
  const variosMeses =
    datosVentasDia[0].fecha.slice(0, 7) !== datosVentasDia[datosVentasDia.length - 1].fecha.slice(0, 7);

  graficoVentas = new Chart(lienzo, {
    type: "bar",
    data: {
      labels: datosVentasDia.map(d =>
        variosMeses ? d.fecha.slice(8) + "/" + d.fecha.slice(5, 7) : String(Number(d.fecha.slice(8)))
      ),
      datasets: [{
        data: datosVentasDia.map(d => d.total),
        backgroundColor: datosVentasDia.map(d => (d.total === maximo ? base : conAlfa(base, 0.35))),
        borderRadius: 6,
        maxBarThickness: 24
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: items => textoFecha(deISO(datosVentasDia[items[0].dataIndex].fecha), true),
            label: item => dinero(item.parsed.y)
          }
        }
      },
      scales: {
        x: { ticks: { color: tinta, font: { size: 11 } }, grid: { display: false }, border: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: tinta, font: { size: 11 }, maxTicksLimit: 4, callback: v => "S/ " + v },
          grid: { color: rejilla },
          border: { display: false }
        }
      }
    }
  });
}

function dibujarRanking(modelos) {
  const cont = $("rsRanking");
  if (!cont) return;

  cont.replaceChildren();

  if (!modelos.length) {
    const p = document.createElement("p");
    p.className = "rs-vacio";
    p.textContent = "No hay celulares vendidos en este período.";
    cont.appendChild(p);
    return;
  }

  const max = Math.max(...modelos.map(m => m.cantidad)) || 1;

  modelos.slice(0, 8).forEach((m, i) => {
    const item = document.createElement("div");

    const cab = document.createElement("div");
    cab.className = "rs-rank-cab";

    const nombre = document.createElement("span");
    const pos = document.createElement("small");
    pos.textContent = String(i + 1);
    nombre.append(pos, m.modelo);

    const valor = document.createElement("span");
    const cant = document.createElement("strong");
    cant.textContent = String(m.cantidad);
    const monto = document.createElement("small");
    monto.textContent = " · " + dinero(m.total);
    valor.append(cant, monto);

    cab.append(nombre, valor);

    const pista = document.createElement("div");
    pista.className = "rs-barra";
    const relleno = document.createElement("div");
    relleno.style.width = Math.max(4, Math.round((m.cantidad / max) * 100)) + "%";
    pista.appendChild(relleno);

    item.append(cab, pista);
    cont.appendChild(item);
  });
}

// ---------- Botones ----------

function marcarFiltro(tipo) {
  rangoActivo = tipo;

  document.querySelectorAll("#rsFiltros .rs-chip").forEach(boton => {
    boton.classList.toggle("activo", boton.dataset.rango === tipo);
  });

  $("rsPersonalizado").hidden = tipo !== "personalizado";
}

document.addEventListener("DOMContentLoaded", () => {
  $("btnResumen")?.addEventListener("click", () => cambiarVista("resumen"));

  document.querySelectorAll("#rsFiltros .rs-chip").forEach(boton => {
    boton.addEventListener("click", () => {
      const tipo = boton.dataset.rango;
      marcarFiltro(tipo);

      // Al abrir "Personalizado", los campos arrancan con el mes actual
      if (tipo === "personalizado" && (!$("rsDesde").value || !$("rsHasta").value)) {
        const r = calcularRango("mes");
        poner("rsDesde", aISO(r.desde));
        poner("rsHasta", aISO(r.hasta));
      }

      cargarResumen();
    });
  });

  $("rsVer")?.addEventListener("click", cargarResumen);

  // Si cambias claro/oscuro, el gráfico se vuelve a pintar con los colores nuevos
  $("btnTema")?.addEventListener("click", () => setTimeout(dibujarGrafico, 60));

  marcarFiltro("mes");
});
// =====================================================
// VENTANA SIMPLE DE CONTRASEÑA DEL RESUMEN
// =====================================================

function pedirClaveResumen() {
  const dialogo = document.createElement("dialog");
  dialogo.style.cssText =
    "border:0;border-radius:14px;padding:22px;width:300px;box-shadow:0 20px 60px rgba(0,0,0,.3);";

  dialogo.innerHTML = `
    <p style="margin:0 0 10px;font-weight:700;">Contraseña del resumen</p>
    <input type="text" autocomplete="off" spellcheck="false"
      style="width:100%;max-width:none;min-height:42px;text-align:center;font-size:20px;letter-spacing:5px;-webkit-text-security:disc;">
    <small style="display:block;min-height:18px;margin:6px 0;color:#b8433d;font-weight:700;"></small>
    <div style="display:flex;gap:8px;">
      <button type="button" class="button light" style="flex:1">Cancelar</button>
      <button type="button" class="button primary" style="flex:1">Entrar</button>
    </div>
  `;

  const input = dialogo.querySelector("input");
  const error = dialogo.querySelector("small");
  const [cancelar, entrar] = dialogo.querySelectorAll("button");

  const validar = () => {
    if (input.value === CLAVE_RESUMEN) {
      resumenDesbloqueado = true;
      dialogo.close();
      cambiarVista("resumen");
    } else {
      error.textContent = "Contraseña incorrecta";
      input.select();
    }
  };

  entrar.addEventListener("click", validar);
  cancelar.addEventListener("click", () => dialogo.close());

  input.addEventListener("keydown", e => {
    e.stopPropagation();              // evita el salto de campo con Enter
    if (e.key === "Enter") validar();
  });

  dialogo.addEventListener("close", () => dialogo.remove());

  document.body.appendChild(dialogo);
  dialogo.showModal();
  input.focus();
}
