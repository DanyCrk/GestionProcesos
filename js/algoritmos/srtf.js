
Planificador.registrar({
  id: 'SRTF',
  nombre: 'SRTF',
  descripcion: 'Shortest Remaining Time First: expropiativo, en cada instante ejecuta el proceso listo con menor tiempo restante.',
  usaQuantum: false,
  mostrarTablaRestante: true,

  simular(procesos) {
    return Planificador.correrMotor(procesos, {
      elegirSiguiente(listos, actual) {
        if (listos.length === 0) return null;
        listos.sort((a, b) =>
          a.restante - b.restante ||
          (b === actual) - (a === actual) ||
          Planificador.porLlegada(a, b)
        );
        return listos[0];
      }
    });
  }
});