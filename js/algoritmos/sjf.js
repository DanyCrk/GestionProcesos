/**
 * SJF (Shortest Job First) con Bloqueos
 * No expropiativo: mantiene el proceso en CPU hasta que termine o se bloquee.
 * Al quedar libre la CPU, selecciona el proceso listo con menor tiempo restante (o ráfaga).
 */
Planificador.registrar({
  id: 'SJF',
  nombre: 'SJF',
  descripcion: 'Shortest Job First: no expropiativo, al liberarse la CPU elige el proceso listo con menor tiempo de ejecución restante.',
  usaQuantum: false,

  simular(procesos) {
    let enCpu = null;

    return Planificador.correrMotor(procesos, {
      elegirSiguiente(listos) {
        if (!enCpu && listos.length > 0) {
          listos.sort((a, b) => a.restante - b.restante || Planificador.porLlegada(a, b));
          enCpu = listos[0];
        }
        return enCpu;
      },
      onBloquear() {
        enCpu = null;
      },
      onTerminar() {
        enCpu = null;
      }
    });
  }
});