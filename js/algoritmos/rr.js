/**
 * Round Robin con Bloqueos
 * Expropiativo por Quantum (Q): cada proceso recibe hasta Q ciclos continuos.
 * Si consume su quantum sin bloquearse ni terminar, vuelve al final de la cola.
 */
Planificador.registrar({
  id: 'RR',
  nombre: 'Round Robin',
  descripcion: 'Round Robin: expropiativo por quantum, los procesos rotan en cola circular y ceden CPU al agotarse el quantum o al bloquearse.',
  usaQuantum: true,

  simular(procesos, { quantum = 3 } = {}) {
    const cola = [];
    let enCpu = null;
    let contadorQ = 0;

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
          contadorQ = 0;
        }
        return enCpu;
      },
      onBloquear() {
        enCpu = null;
        contadorQ = 0;
      },
      onTerminar() {
        enCpu = null;
        contadorQ = 0;
      },
      postCiclo(actual) {
        contadorQ++;
        if (contadorQ >= quantum) {
          cola.push(actual);
          enCpu = null;
          contadorQ = 0;
        }
        return enCpu;
      }
    });
  }
});