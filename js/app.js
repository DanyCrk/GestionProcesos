(() => {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const tbodyProg = $('#tablaProgramas tbody');
  const tbodyTiempos = $('#tablaEntrada tbody');
  const COMPARACION = 'COMPARACION';
  const METRICAS = ['espera', 'bloqueo', 'retorno', 'perdido', 'penalidad', 'respuesta', 'usoCpu'];

  const algoritmos = Planificador.lista();
  let resultados = {};
  let entrada = null;
  let vistaActiva = algoritmos[0].id;

  const fmtNum = (x) => new Intl.NumberFormat('es-CO').format(x);
  const fmtDec = (x, d = 3) => x.toFixed(d).replace('.', ',');
  const esc = (s) => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Datos exactos de las capturas de referencia
  const EJEMPLO_TALLER = [
    {
      codigo: 'A', nombre: 'Chrome',
      text: 2599742, data: 532238, bss: 85596,
      llegada: 6, ejecucion: 15,
      bloqueos: [{ llegada: 3, duracion: 3 }, { llegada: 10, duracion: 2 }, { llegada: 0, duracion: 0 }]
    },
    {
      codigo: 'B', nombre: 'Calendario',
      text: 51248, data: 563, bss: 522,
      llegada: 7, ejecucion: 5,
      bloqueos: [{ llegada: 1, duracion: 6 }, { llegada: 3, duracion: 1 }, { llegada: 0, duracion: 0 }]
    },
    {
      codigo: 'C', nombre: 'Discord',
      text: 52322, data: 496571, bss: 27862,
      llegada: 4, ejecucion: 17,
      bloqueos: [{ llegada: 1, duracion: 5 }, { llegada: 10, duracion: 10 }, { llegada: 15, duracion: 3 }]
    },
    {
      codigo: 'D', nombre: 'Photoshop',
      text: 1154894, data: 154362, bss: 6166,
      llegada: 5, ejecucion: 8,
      bloqueos: [{ llegada: 3, duracion: 7 }, { llegada: 5, duracion: 4 }, { llegada: 0, duracion: 0 }]
    },
    {
      codigo: 'E', nombre: 'VS Code',
      text: 1874529, data: 124032, bss: 23988,
      llegada: 2, ejecucion: 11,
      bloqueos: [{ llegada: 4, duracion: 5 }, { llegada: 10, duracion: 1 }, { llegada: 0, duracion: 0 }]
    },
    {
      codigo: 'F', nombre: 'Karpersky',
      text: 452963, data: 405477, bss: 4253,
      llegada: 1, ejecucion: 20,
      bloqueos: [{ llegada: 5, duracion: 10 }, { llegada: 10, duracion: 7 }, { llegada: 15, duracion: 3 }]
    },
    {
      codigo: 'G', nombre: 'Word',
      text: 1254308, data: 254987, bss: 127385,
      llegada: 3, ejecucion: 9,
      bloqueos: [{ llegada: 5, duracion: 15 }, { llegada: 0, duracion: 0 }, { llegada: 0, duracion: 0 }]
    }
  ];

  /* ================= Cálculo y actualización de Memoria ================= */
  function actualizarMemoria() {
    const mib = Math.max(1, Number($('#ramMiB').value) || 16);
    const kib = mib * 1024;
    const ramTotalBytes = kib * 1024;
    $('#ramKiB').textContent = fmtNum(kib);
    $('#ramBytes').textContent = fmtNum(ramTotalBytes);

    const header = Number($('#tamHeader').value) || 0;
    const stack = Number($('#tamStack').value) || 0;
    const heap = Number($('#tamHeap').value) || 0;

    let sumaTotalRam = 0;
    const filas = [...tbodyProg.querySelectorAll('tr')];

    filas.forEach(tr => {
      const txt = Number(tr.querySelector('.seg-text').value) || 0;
      const dat = Number(tr.querySelector('.seg-data').value) || 0;
      const bss = Number(tr.querySelector('.seg-bss').value) || 0;

      const ramInicial = txt + dat + bss;
      const tamDisco = ramInicial + header;
      const ramUsar = ramInicial + stack + heap;

      tr.querySelector('.celda-disco').textContent = fmtNum(tamDisco);
      tr.querySelector('.celda-ram-ini').textContent = fmtNum(ramInicial);
      tr.querySelector('.celda-ram-usar').textContent = fmtNum(ramUsar);
      sumaTotalRam += ramUsar;
    });

    $('#totalRamUsar').textContent = fmtNum(sumaTotalRam);

    const alerta = $('#alertaRam');
    if (sumaTotalRam > ramTotalBytes) {
      alerta.hidden = false;
      alerta.textContent = `Advertencia: La RAM requerida (${fmtNum(sumaTotalRam)} bytes) supera la RAM total disponible (${fmtNum(ramTotalBytes)} bytes).`;
    } else {
      alerta.hidden = true;
    }
  }

  /* ================= Gestión de Filas Sincronizadas ================= */
  function siguienteLetra() {
    const n = tbodyProg.querySelectorAll('tr').length;
    return String.fromCharCode(65 + n);
  }

  function agregarFila(datos = null) {
    const codigo = datos ? datos.codigo : siguienteLetra();
    const trProg = document.createElement('tr');
    trProg.dataset.codigo = codigo;
    trProg.innerHTML = `
      <td><strong>${esc(codigo)}</strong></td>
      <td><input type="text" class="nombre-prog" value="${esc(datos ? datos.nombre : 'Proceso ' + codigo)}"></td>
      <td class="celda-disco">0</td>
      <td class="celda-ram-ini">0</td>
      <td><input type="number" class="seg-text" min="0" value="${datos ? datos.text : 50000}"></td>
      <td><input type="number" class="seg-data" min="0" value="${datos ? datos.data : 10000}"></td>
      <td><input type="number" class="seg-bss" min="0" value="${datos ? datos.bss : 2000}"></td>
      <td class="celda-ram-usar col-destacada">0</td>
      <td><button class="quitar" title="Eliminar proceso">✕</button></td>
    `;

    const b = datos ? datos.bloqueos : [{ llegada: 0, duracion: 0 }, { llegada: 0, duracion: 0 }, { llegada: 0, duracion: 0 }];
    const trTiempos = document.createElement('tr');
    trTiempos.dataset.codigo = codigo;
    trTiempos.innerHTML = `
      <td><strong>${esc(codigo)}</strong></td>
      <td><input type="number" class="llegada" min="0" value="${datos ? datos.llegada : 0}"></td>
      <td><input type="number" class="ejecucion" min="1" value="${datos ? datos.ejecucion : 5}"></td>
      <td><input type="number" class="b1-ll" min="0" value="${b[0]?.llegada || ''}"></td>
      <td><input type="number" class="b1-du" min="0" value="${b[0]?.duracion || ''}"></td>
      <td><input type="number" class="b2-ll" min="0" value="${b[1]?.llegada || ''}"></td>
      <td><input type="number" class="b2-du" min="0" value="${b[1]?.duracion || ''}"></td>
      <td><input type="number" class="b3-ll" min="0" value="${b[2]?.llegada || ''}"></td>
      <td><input type="number" class="b3-du" min="0" value="${b[2]?.duracion || ''}"></td>
    `;

    trProg.querySelectorAll('input[type=number]').forEach(inp => inp.oninput = actualizarMemoria);
    trProg.querySelector('.quitar').onclick = () => {
      trProg.remove();
      trTiempos.remove();
      actualizarMemoria();
    };

    tbodyProg.appendChild(trProg);
    tbodyTiempos.appendChild(trTiempos);
    actualizarMemoria();
  }

  function limpiar() {
    tbodyProg.innerHTML = '';
    tbodyTiempos.innerHTML = '';
    entrada = null;
    $('#resultados').hidden = true;
    actualizarMemoria();
  }

  function cargarEjemplo() {
    limpiar();
    EJEMPLO_TALLER.forEach(item => agregarFila(item));
  }

  function leerProcesos() {
    const filasProg = [...tbodyProg.querySelectorAll('tr')];
    const filasTiempos = [...tbodyTiempos.querySelectorAll('tr')];
    if (!filasProg.length) {
      alert('Agrega al menos un proceso.');
      return null;
    }

    const procesos = [];
    for (let i = 0; i < filasProg.length; i++) {
      const codigo = filasProg[i].dataset.codigo;
      const nombre = filasProg[i].querySelector('.nombre-prog').value.trim() || codigo;
      const trT = filasTiempos[i];

      const llegada = Number(trT.querySelector('.llegada').value);
      const rafaga = Number(trT.querySelector('.ejecucion').value);

      if (!Number.isInteger(llegada) || llegada < 0 || !Number.isInteger(rafaga) || rafaga < 1) {
        alert(`Datos inválidos en el proceso ${codigo}: llegada ≥ 0 y ejecución ≥ 1.`);
        return null;
      }

      const bloqueos = [
        { llegada: Number(trT.querySelector('.b1-ll').value) || 0, duracion: Number(trT.querySelector('.b1-du').value) || 0 },
        { llegada: Number(trT.querySelector('.b2-ll').value) || 0, duracion: Number(trT.querySelector('.b2-du').value) || 0 },
        { llegada: Number(trT.querySelector('.b3-ll').value) || 0, duracion: Number(trT.querySelector('.b3-du').value) || 0 }
      ];

      procesos.push({ codigo, nombre, llegada, rafaga, bloqueos });
    }
    return procesos;
  }

  function leerQuantum(algoritmo) {
    if (!algoritmo.usaQuantum) return {};
    const q = Number($(`#panel-${algoritmo.id} .quantum`).value);
    if (!Number.isInteger(q) || q < 1) {
      alert('El quantum debe ser un entero ≥ 1.');
      return null;
    }
    return { quantum: q };
  }

  /* ================= Construcción de Vistas ================= */
  function construirVistas() {
    const tabs = $('#tabs');
    const paneles = $('#paneles');

    algoritmos.forEach(a => {
      tabs.insertAdjacentHTML('beforeend',
        `<button class="tab" data-vista="${a.id}">${esc(a.nombre)}</button>`);

      const controlQuantum = a.usaQuantum ? `
        <div class="acciones" style="margin-bottom: 12px;">
          <label>Quantum (Q):
            <input type="number" class="quantum" min="1" step="1" value="3">
          </label>
        </div>` : '';

      const contenedorSrtf = a.mostrarTablaRestante ? `
        <h3>Tabla para calcular tiempo restante (SRTF)</h3>
        <div class="scroll"><table class="tabla-srtf"></table></div>` : '';

      paneles.insertAdjacentHTML('beforeend', `
        <div class="panel" id="panel-${a.id}" hidden>
          <h2>${esc(a.nombre)}</h2>
          <p class="descripcion">${esc(a.descripcion)}</p>
          ${controlQuantum}

          <h3>Gráfica de Procesos (Diagrama de Gantt)</h3>
          <div class="leyenda">
            <span class="leyenda-item"><i class="muestra-color bg-ejecutando"></i> Ejecución (CPU)</span>
            <span class="leyenda-item"><i class="muestra-color bg-bloqueado"></i> Bloqueo (E/S)</span>
            <span class="leyenda-item"><i class="muestra-color bg-listo"></i> Espera / Listo</span>
            <span class="leyenda-item"><i class="muestra-color bg-inactivo"></i> No llegado / Finalizado</span>
          </div>
          <div class="scroll"><table class="tabla-gantt"></table></div>

          ${contenedorSrtf}

          <h3>ESTADÍSTICAS</h3>
          <div class="scroll"><table class="metricas"></table></div>
        </div>`);

      if (a.usaQuantum) {
        $(`#panel-${a.id} .quantum`).onchange = () => recalcular(a);
      }
    });

    tabs.insertAdjacentHTML('beforeend',
      `<button class="tab" data-vista="${COMPARACION}">Comparación</button>`);
    paneles.insertAdjacentHTML('beforeend', `
      <div class="panel" id="panel-${COMPARACION}" hidden>
        <h2>Comparación de Promedios entre Algoritmos</h2>
        <div class="scroll"><table class="metricas"></table></div>
        <p class="nota">En verde, el mejor valor promedio de cada columna.</p>
      </div>`);

    tabs.onclick = (e) => {
      const btn = e.target.closest('.tab');
      if (btn) mostrarVista(btn.dataset.vista);
    };
  }

  function mostrarVista(id) {
    vistaActiva = id;
    document.querySelectorAll('.tab').forEach(b =>
      b.classList.toggle('activa', b.dataset.vista === id));
    document.querySelectorAll('.panel').forEach(p =>
      p.hidden = p.id !== 'panel-' + id);
  }

  /* ================= Renderizado de Gráficas y Tablas ================= */
  function dibujarGantt(panel, r) {
    const ciclos = r.totalCiclos;
    let thead = '<thead><tr><th class="col-proc">Proc</th>';
    for (let c = 0; c < ciclos; c++) {
      thead += `<th class="col-ciclo">${c}</th>`;
    }
    thead += '</tr></thead>';

    let tbody = '<tbody>';
    r.procesos.forEach(p => {
      tbody += `<tr><th class="col-proc">${esc(p.codigo)}</th>`;
      for (let c = 0; c < ciclos; c++) {
        const est = p.estadosPorCiclo[c];
        let clase = 'bg-inactivo';
        if (est === 'ejecutando') clase = 'bg-ejecutando';
        else if (est === 'bloqueado') clase = 'bg-bloqueado';
        else if (est === 'listo') clase = 'bg-listo';
        tbody += `<td class="${clase}" title="${p.codigo} [t=${c}]: ${est}"></td>`;
      }
      tbody += '</tr>';
    });
    tbody += '</tbody>';

    $('.tabla-gantt', panel).innerHTML = thead + tbody;
  }

  function dibujarTablaRestanteSrtf(panel, r) {
    const tabla = $('.tabla-srtf', panel);
    if (!tabla) return;

    const ciclos = r.totalCiclos;
    let thead = '<thead><tr><th class="col-proc">Proc</th>';
    for (let c = 1; c <= ciclos; c++) {
      thead += `<th>${c}</th>`;
    }
    thead += '</tr></thead>';

    let tbody = '<tbody>';
    r.procesos.forEach(p => {
      tbody += `<tr><th class="col-proc">${esc(p.codigo)}</th>`;
      for (let c = 0; c < ciclos; c++) {
        const dato = p.restantePorCiclo[c];
        if (!dato) {
          tbody += `<td></td>`;
        } else {
          let clase = 'srtf-listo';
          if (dato.estado === 'ejecutando') clase = 'srtf-ejecutando';
          else if (dato.estado === 'bloqueado') clase = 'srtf-bloqueado';
          tbody += `<td class="${clase}">${dato.restante}</td>`;
        }
      }
      tbody += '</tr>';
    });
    tbody += '</tbody>';

    tabla.innerHTML = thead + tbody;
  }

  function dibujarEstadisticas(panel, r) {
    const filas = r.procesos.map(p => `
      <tr>
        <td><strong>${esc(p.codigo)}</strong></td>
        <td>${p.ejecucion}</td>
        <td>${p.espera}</td>
        <td>${p.bloqueo}</td>
        <td>${p.fin}</td>
        <td>${p.retorno}</td>
        <td>${p.perdido}</td>
        <td>${fmtDec(p.penalidad, 3)}</td>
        <td>${p.respuesta}</td>
        <td>${fmtDec(p.usoCpu, 2)}%</td>
      </tr>`).join('');

    const a = r.promedios;
    $('.metricas', panel).innerHTML = `
      <thead>
        <tr>
          <th>Proceso</th>
          <th>Ejecución<br>t</th>
          <th>Espera</th>
          <th>Bloqueo</th>
          <th>Instante fin<br>If</th>
          <th>Retorno<br>T = If - Ii</th>
          <th>Tiempo perdido<br>T - t</th>
          <th>Penalidad<br>Ip = T/t</th>
          <th>Tiempo respuesta<br>Tr</th>
          <th>% uso CPU</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
      <tfoot>
        <tr class="promedio">
          <td colspan="2">Promedio</td>
          <td>${fmtDec(a.espera, 2)}</td>
          <td>${fmtDec(a.bloqueo, 2)}</td>
          <td>—</td>
          <td>${fmtDec(a.retorno, 2)}</td>
          <td>${fmtDec(a.perdido, 2)}</td>
          <td>${fmtDec(a.penalidad, 3)}</td>
          <td>${fmtDec(a.respuesta, 2)}</td>
          <td>${fmtDec(a.usoCpu, 2)}%</td>
        </tr>
      </tfoot>`;
  }

  function dibujarComparacion() {
    const mejores = {};
    METRICAS.forEach(m => {
      const vals = algoritmos.map(a => resultados[a.id].promedios[m]);
      mejores[m] = m === 'usoCpu' ? Math.max(...vals) : Math.min(...vals);
    });

    const filas = algoritmos.map(a => {
      const prom = resultados[a.id].promedios;
      const q = a.usaQuantum ? ` (Q=${resultados[a.id].quantum})` : '';
      const celdas = METRICAS.map(m => {
        const v = prom[m];
        const esMejor = Math.abs(v - mejores[m]) < 0.0001;
        const texto = m === 'usoCpu' ? fmtDec(v, 2) + '%' : fmtDec(v, m === 'penalidad' ? 3 : 2);
        return `<td class="${esMejor ? 'mejor' : ''}">${texto}</td>`;
      }).join('');
      return `<tr><td><strong>${esc(a.nombre)}${q}</strong></td>${celdas}</tr>`;
    }).join('');

    $('#panel-' + COMPARACION + ' .metricas').innerHTML = `
      <thead>
        <tr>
          <th>Algoritmo</th>
          <th>Espera</th>
          <th>Bloqueo</th>
          <th>Retorno (T)</th>
          <th>T. perdido</th>
          <th>Penalidad (Ip)</th>
          <th>T. respuesta (Tr)</th>
          <th>% uso CPU</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>`;
  }

  /* ================= Acciones ================= */
  function calcular(algoritmo) {
    const opciones = leerQuantum(algoritmo);
    if (opciones === null) return false;
    const r = Planificador.ejecutar(algoritmo.id, entrada, opciones);
    r.quantum = opciones.quantum;
    resultados[algoritmo.id] = r;

    const panel = $('#panel-' + algoritmo.id);
    dibujarGantt(panel, r);
    if (algoritmo.mostrarTablaRestante) dibujarTablaRestanteSrtf(panel, r);
    dibujarEstadisticas(panel, r);
    return true;
  }

  function simular() {
    const procesos = leerProcesos();
    if (!procesos) return;
    entrada = procesos;

    for (const a of algoritmos) {
      if (!calcular(a)) return;
    }
    dibujarComparacion();
    $('#resultados').hidden = false;
    mostrarVista(vistaActiva);
  }

  function recalcular(algoritmo) {
    if (!entrada) return;
    if (calcular(algoritmo)) dibujarComparacion();
  }

  /* ================= Inicialización ================= */
  $('#ramMiB').oninput = actualizarMemoria;
  $('#tamHeader').oninput = actualizarMemoria;
  $('#tamStack').oninput = actualizarMemoria;
  $('#tamHeap').oninput = actualizarMemoria;

  $('#btnAgregar').onclick = () => agregarFila();
  $('#btnEjemplo').onclick = cargarEjemplo;
  $('#btnLimpiar').onclick = limpiar;
  $('#btnSimular').onclick = simular;

  construirVistas();
  cargarEjemplo();
  simular();
})();