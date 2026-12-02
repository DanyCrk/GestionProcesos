/**
 * FCFS (First Come, First Served) con Bloqueos
 * No expropiativo mientras el proceso no se bloquee ni termine.
 * Cuando regresa de un bloqueo, se encola al final de la cola FIFO.
 */
Planificador.registrar({
  id: 'FCFS',
  nombre: 'FCFS',
  descripcion: 'First Come, First Served: atiende en orden de llegada a la cola de listos. Si se bloquea, cede la CPU y vuelve al final al desbloquearse.',
  usaQuantum: false,

  simular(procesos) {
    const cola = [];
    let enCpu = null;

    return Planificador.correrMotor(procesos, {
      onLlegada(p) {
        cola.push(p);
      },
      onDesbloqueo(p) {
        cola.push(p);
      },
      elegirSiguiente() {
        if (!enCpu && cola.length > 0) {
          enCpu = cola.shift();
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