/**
 * Núcleo del simulador ciclo a ciclo.
 * Soporta llegadas, ráfagas de CPU, hasta 3 bloqueos por proceso
 * (disparados al alcanzar 'llegada' unidades de ejecución acumulada)
 * y registro de estados por ciclo: 'inactivo' | 'listo' | 'ejecutando' | 'bloqueado' | 'terminado'.
 */
const Planificador = (() => {
  const registro = {};
  const orden = [];

  function registrar(algoritmo) {
    registro[algoritmo.id] = algoritmo;
    orden.push(algoritmo.id);
  }

  function lista() {
    return orden.map(id => registro[id]);
  }

  function crearProcesos(entrada) {
    return entrada.map((p, i) => ({
      id: i,
      codigo: p.codigo,
      nombre: p.nombre,
      llegada: p.llegada,
      rafaga: p.rafaga,
      restante: p.rafaga,
      ejecutado: 0,
      bloqueos: p.bloqueos
        .filter(b => b.llegada > 0 && b.duracion > 0)
        .map(b => ({ ...b, disparado: false })),
      bloqueoRestante: 0,
      estado: 'inactivo', // inactivo | listo | ejecutando | bloqueado | terminado
      primerCpu: null,
      instanteFin: null,
      estadosPorCiclo: [],
      restantePorCiclo: []
    }));
  }

  function porLlegada(a, b) {
    return a.llegada - b.llegada || a.id - b.id;
  }

  /**
   * Motor común de simulación unidad por unidad de tiempo.
   * Recibe un controlador del algoritmo con hooks:
   * - onLlegada(p, t)
   * - onDesbloqueo(p, t)
   * - elegirSiguiente(listos, actual, t) -> proceso o null
   * - postCiclo(actual, t)
   */
  function correrMotor(procesos, hooks) {
    let t = 0;
    let terminados = 0;
    let actual = null;
    const maxCiclos = 5000;

    while (terminados < procesos.length && t < maxCiclos) {
      // 1. Verificar desbloqueos que terminan exactamente en el instante t
      for (const p of procesos) {
        if (p.estado === 'bloqueado' && p.bloqueoRestante === 0) {
          p.estado = 'listo';
          if (hooks.onDesbloqueo) hooks.onDesbloqueo(p, t);
        }
      }

      // 2. Verificar nuevas llegadas en el instante t
      for (const p of procesos) {
        if (p.estado === 'inactivo' && p.llegada === t) {
          p.estado = 'listo';
          if (hooks.onLlegada) hooks.onLlegada(p, t);
        }
      }

      // 3. Seleccionar proceso para ejecutar en el ciclo [t, t+1)
      const listos = procesos.filter(p => p.estado === 'listo');
      actual = hooks.elegirSiguiente(listos, actual, t);

      if (actual) {
        actual.estado = 'ejecutando';
        if (actual.primerCpu === null) actual.primerCpu = t;
      }

      // 4. Registrar instantánea del ciclo t (antes de descontar 1 unidad)
      for (const p of procesos) {
        p.estadosPorCiclo.push(p.estado);
        if (p.estado === 'listo' || p.estado === 'ejecutando' || p.estado === 'bloqueado') {
          p.restantePorCiclo.push({ estado: p.estado, restante: p.restante });
        } else {
          p.restantePorCiclo.push(null);
        }
      }

      // 5. Avanzar 1 unidad de tiempo
      t++;

      // Descontar bloqueos de los procesos que estaban bloqueados durante este ciclo
      for (const p of procesos) {
        if (p.estado === 'bloqueado') {
          p.bloqueoRestante--;
        }
      }

      // Procesar avance del proceso en CPU
      if (actual) {
        actual.ejecutado++;
        actual.restante--;

        if (actual.restante === 0) {
          actual.estado = 'terminado';
          actual.instanteFin = t;
          terminados++;
          if (hooks.onTerminar) hooks.onTerminar(actual, t);
          actual = null;
        } else {
          // Verificar si dispara algún bloqueo al alcanzar 'ejecutado'
          const bloq = actual.bloqueos.find(b => !b.disparado && b.llegada === actual.ejecutado);
          if (bloq) {
            bloq.disparado = true;
            actual.estado = 'bloqueado';
            actual.bloqueoRestante = bloq.duracion;
            if (hooks.onBloquear) hooks.onBloquear(actual, t);
            actual = null;
          } else {
            actual.estado = 'listo';
            if (hooks.postCiclo) actual = hooks.postCiclo(actual, t);
          }
        }
      }
    }

    return { procesos, totalCiclos: t };
  }

  function finalizar(procesos, totalCiclos) {
    const resultado = procesos.map(p => {
      const espera = p.estadosPorCiclo.filter(e => e === 'listo').length;
      const bloqueo = p.estadosPorCiclo.filter(e => e === 'bloqueado').length;
      const ejecucion = p.rafaga;
      const fin = p.instanteFin;
      const retorno = fin - p.llegada;          // T = If - Ii
      const perdido = retorno - ejecucion;      // T - t
      const penalidad = retorno / ejecucion;    // Ip = T / t
      const respuesta = p.primerCpu - p.llegada; // Tr = inicio1raCPU - Ii
      const usoCpu = totalCiclos > 0 ? (ejecucion / totalCiclos) * 100 : 0;

      return {
        id: p.id,
        codigo: p.codigo,
        nombre: p.nombre,
        llegada: p.llegada,
        ejecucion,
        espera,
        bloqueo,
        fin,
        retorno,
        perdido,
        penalidad,
        respuesta,
        usoCpu,
        estadosPorCiclo: p.estadosPorCiclo,
        restantePorCiclo: p.restantePorCiclo
      };
    });

    const n = resultado.length;
    const prom = campo => resultado.reduce((s, p) => s + p[campo], 0) / n;

    return {
      procesos: resultado,
      totalCiclos,
      promedios: {
        espera: prom('espera'),
        bloqueo: prom('bloqueo'),
        retorno: prom('retorno'),
        perdido: prom('perdido'),
        penalidad: prom('penalidad'),
        respuesta: prom('respuesta'),
        usoCpu: prom('usoCpu')
      }
    };
  }

  function ejecutar(id, entrada, opciones = {}) {
    const algoritmo = registro[id];
    const procesos = crearProcesos(entrada);
    const { totalCiclos } = algoritmo.simular(procesos, opciones);
    return finalizar(procesos, totalCiclos);
  }

  return { registrar, lista, ejecutar, correrMotor, porLlegada };
})();