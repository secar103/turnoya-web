/* TurnoYa · configuración
   Scripts clásicos (sin módulos): todo cuelga del objeto global TY, así la app funciona abriendo
   los HTML con doble clic, sin servidor. Orden de carga: config → i18n → seguridad → queue → agenda → store → … */
window.TY = window.TY || {};

TY.config = (function () {
  var MIN = 60000;
  return {
    MIN: MIN,

    // --- Prioridad (ver queue.js): clave = elegibleDesde − bonos; menor clave = se llama antes ---
    BONO_PREF: 30 * MIN,          // atención preferencial: como haber llegado 30 min antes
    BONO_PRESENCIAL: 10 * MIN,    // estar en sala: como haber llegado 10 min antes que un virtual
    BONO_CITA: 15 * MIN,          // cita a tiempo: como llegar 5 min antes de su hora
    MAX_LLAMADOS: 3,
    REACTIVAR_MAX: 15 * MIN,      // tiempo para reactivar a un ausente
    VENCE_CAMINO: 45 * MIN,       // turno virtual sin check-in: expira
    MINUTOS_POR_TURNO: 3,         // promedio inicial mientras no hay datos reales
    PROMEDIO_MUESTRAS: 10,
    SLA_ESPERA_MIN: 15,           // meta de espera máxima para cumplimiento de servicio

    // --- Citas (turno virtual con hora escogida), ver agenda.js ---
    FRANJA_MIN: 10,
    CUOTA_CITAS: 0.5,             // fracción de cada franja reservada para citas (el resto, para quien llega sin cita)
    T_PROM_AGENDA: 5,             // minutos por atención para calcular cupos
    ANTELACION_MIN: 5,
    HOLGURA_BACKLOG: 10,
    CHECKIN_ABRE: 30,             // el check-in abre 30 min antes de la hora
    ADELANTO_LLAMADO: 5,          // se puede llamar desde 5 min antes de la hora
    TOLERANCIA: 10,               // hasta 10 min tarde conserva la prioridad de cita
    LIMITE_TARDE: 30,             // de +10 a +30 min pasa a turno presencial normal; después, no llegó
    MAX_REPROG: 2,
    CORTE_CAMBIOS: 30,            // se cancela o reprograma hasta 30 min antes de la hora
    P_ASISTE: 0.85,
    HORARIO: { abre: "07:20", cierra: "17:00" },   // horario de atención

    INTERVALO_SIM: 5000,          // el simulador mueve la fila cada 5 s
    CLAVE: "ty-filas-v2",
    CLAVE_MIS: "ty-mis-turnos-v2",
    CLAVE_EMITIDOS: "ty-emitidos-v1"
  };
})();

TY.PREFERENCIAL = {
  "discapacidad": "Discapacidad",
  "embarazo": "Embarazo",
  "adulto-mayor": "Adulto mayor",
  "ninos-brazos": "Niño en brazos"
};

TY.PREFERENCIAL_EN = {
  "discapacidad": "Disability",
  "embarazo": "Pregnancy",
  "adulto-mayor": "Older adult",
  "ninos-brazos": "Child in arms"
};

TY.CIUDADES = [
  { id: "tulua", nombre: "Tuluá", lat: 4.0846, lng: -76.1953 },
  { id: "cali", nombre: "Cali", lat: 3.4516, lng: -76.5320 },
  { id: "buga", nombre: "Buga", lat: 3.9009, lng: -76.2978 },
  { id: "zarzal", nombre: "Zarzal", lat: 4.3944, lng: -76.0715 }
];

// Cada servicio se atiende en su módulo: el Módulo 1 llama los turnos del primer servicio, y así.
TY.ENTIDADES = [
  {
    id: "univalle",
    grupo: "univalle",
    sigla: "UV",
    nombre: "Universidad del Valle",
    nombreEn: "Universidad del Valle",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Educación",
    tipoEn: "Education",
    sede: "Sede Tuluá · Registro académico",
    sedeEn: "Tuluá Campus · Academic Registrar",
    direccion: "Calle 43 # 43-33, Villa Campestre",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0725,
    lng: -76.1912,
    color: "cobalt",
    servicios: [
      { letra: "A", nombre: "Matrículas", nombreEn: "Enrollment" },
      { letra: "B", nombre: "Tesorería", nombreEn: "Treasury" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" },
      { letra: "D", nombre: "Admisiones", nombreEn: "Admissions" }
    ]
  },
  {
    id: "univalle-cali",
    grupo: "univalle",
    sigla: "UV",
    nombre: "Universidad del Valle",
    nombreEn: "Universidad del Valle",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Educación",
    tipoEn: "Education",
    sede: "Sede Meléndez · Registro académico",
    sedeEn: "Meléndez Campus · Academic Registrar",
    direccion: "Calle 13 # 100-00, Ciudadela Meléndez",
    horarioTexto: "07:20 – 17:00",
    lat: 3.3752,
    lng: -76.5335,
    color: "cobalt",
    servicios: [
      { letra: "A", nombre: "Matrículas", nombreEn: "Enrollment" },
      { letra: "B", nombre: "Tesorería", nombreEn: "Treasury" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" },
      { letra: "D", nombre: "Admisiones", nombreEn: "Admissions" }
    ]
  },
  {
    id: "univalle-buga",
    grupo: "univalle",
    sigla: "UV",
    nombre: "Universidad del Valle",
    nombreEn: "Universidad del Valle",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Educación",
    tipoEn: "Education",
    sede: "Sede Buga · Registro académico",
    sedeEn: "Buga Campus · Academic Registrar",
    direccion: "Carrera 13 # 5-21, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 3.9019,
    lng: -76.2995,
    color: "cobalt",
    servicios: [
      { letra: "A", nombre: "Matrículas", nombreEn: "Enrollment" },
      { letra: "B", nombre: "Tesorería", nombreEn: "Treasury" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" },
      { letra: "D", nombre: "Admisiones", nombreEn: "Admissions" }
    ]
  },
  {
    id: "univalle-zarzal",
    grupo: "univalle",
    sigla: "UV",
    nombre: "Universidad del Valle",
    nombreEn: "Universidad del Valle",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Educación",
    tipoEn: "Education",
    sede: "Sede Zarzal · Registro académico",
    sedeEn: "Zarzal Campus · Academic Registrar",
    direccion: "Calle 14 # 8-30, Las Mercedes",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3932,
    lng: -76.0731,
    color: "cobalt",
    servicios: [
      { letra: "A", nombre: "Matrículas", nombreEn: "Enrollment" },
      { letra: "B", nombre: "Tesorería", nombreEn: "Treasury" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" },
      { letra: "D", nombre: "Admisiones", nombreEn: "Admissions" }
    ]
  },
  {
    id: "banco-andino",
    grupo: "banco-andino",
    sigla: "BA",
    nombre: "Banco Andino",
    nombreEn: "Andino Bank",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Bancos",
    tipoEn: "Banking",
    sede: "Oficina Centro",
    sedeEn: "Downtown Branch",
    direccion: "Carrera 26 # 27-45, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0832,
    lng: -76.1936,
    color: "ochre",
    servicios: [
      { letra: "C", nombre: "Caja", nombreEn: "Teller" },
      { letra: "A", nombre: "Asesoría", nombreEn: "Advisory" },
      { letra: "R", nombre: "Créditos", nombreEn: "Loans" },
      { letra: "T", nombre: "Tarjetas", nombreEn: "Cards" }
    ]
  },
  {
    id: "banco-andino-cali",
    grupo: "banco-andino",
    sigla: "BA",
    nombre: "Banco Andino",
    nombreEn: "Andino Bank",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Bancos",
    tipoEn: "Banking",
    sede: "Oficina Chipichape",
    sedeEn: "Chipichape Branch",
    direccion: "Avenida 6A Norte # 37N-25",
    horarioTexto: "07:20 – 17:00",
    lat: 3.4765,
    lng: -76.5276,
    color: "ochre",
    servicios: [
      { letra: "C", nombre: "Caja", nombreEn: "Teller" },
      { letra: "A", nombre: "Asesoría", nombreEn: "Advisory" },
      { letra: "R", nombre: "Créditos", nombreEn: "Loans" },
      { letra: "T", nombre: "Tarjetas", nombreEn: "Cards" }
    ]
  },
  {
    id: "banco-andino-buga",
    grupo: "banco-andino",
    sigla: "BA",
    nombre: "Banco Andino",
    nombreEn: "Andino Bank",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Bancos",
    tipoEn: "Banking",
    sede: "Oficina Parque Cabal",
    sedeEn: "Parque Cabal Branch",
    direccion: "Calle 6 # 13-48, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 3.9006,
    lng: -76.2981,
    color: "ochre",
    servicios: [
      { letra: "C", nombre: "Caja", nombreEn: "Teller" },
      { letra: "A", nombre: "Asesoría", nombreEn: "Advisory" },
      { letra: "R", nombre: "Créditos", nombreEn: "Loans" },
      { letra: "T", nombre: "Tarjetas", nombreEn: "Cards" }
    ]
  },
  {
    id: "banco-andino-zarzal",
    grupo: "banco-andino",
    sigla: "BA",
    nombre: "Banco Andino",
    nombreEn: "Andino Bank",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Bancos",
    tipoEn: "Banking",
    sede: "Oficina Parque Principal",
    sedeEn: "Main Square Branch",
    direccion: "Carrera 9 # 10-32, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3939,
    lng: -76.0702,
    color: "ochre",
    servicios: [
      { letra: "C", nombre: "Caja", nombreEn: "Teller" },
      { letra: "A", nombre: "Asesoría", nombreEn: "Advisory" },
      { letra: "R", nombre: "Créditos", nombreEn: "Loans" },
      { letra: "T", nombre: "Tarjetas", nombreEn: "Cards" }
    ]
  },
  {
    id: "hospital-central",
    grupo: "hospital-central",
    sigla: "HC",
    nombre: "Hospital Central",
    nombreEn: "Central Hospital",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Consulta externa",
    sedeEn: "Outpatient Care",
    direccion: "Calle 27 # 39-02, Tomás Uribe",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0789,
    lng: -76.2015,
    color: "terracotta",
    servicios: [
      { letra: "P", nombre: "Admisión prioritaria", nombreEn: "Priority Admission" },
      { letra: "C", nombre: "Consulta externa", nombreEn: "Outpatient Consultation" },
      { letra: "L", nombre: "Laboratorio", nombreEn: "Laboratory" },
      { letra: "F", nombre: "Farmacia", nombreEn: "Pharmacy" }
    ]
  },
  {
    id: "hospital-central-cali",
    grupo: "hospital-central",
    sigla: "HC",
    nombre: "Hospital Central",
    nombreEn: "Central Hospital",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede San Fernando · Consulta externa",
    sedeEn: "San Fernando Wing · Outpatient Care",
    direccion: "Calle 5 # 36-08, San Fernando",
    horarioTexto: "07:20 – 17:00",
    lat: 3.4310,
    lng: -76.5458,
    color: "terracotta",
    servicios: [
      { letra: "P", nombre: "Admisión prioritaria", nombreEn: "Priority Admission" },
      { letra: "C", nombre: "Consulta externa", nombreEn: "Outpatient Consultation" },
      { letra: "L", nombre: "Laboratorio", nombreEn: "Laboratory" },
      { letra: "F", nombre: "Farmacia", nombreEn: "Pharmacy" }
    ]
  },
  {
    id: "hospital-central-buga",
    grupo: "hospital-central",
    sigla: "HC",
    nombre: "Hospital Central",
    nombreEn: "Central Hospital",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede San José · Consulta externa",
    sedeEn: "San José Wing · Outpatient Care",
    direccion: "Carrera 8 # 17-52, Buga",
    horarioTexto: "07:20 – 17:00",
    lat: 3.9082,
    lng: -76.3025,
    color: "terracotta",
    servicios: [
      { letra: "P", nombre: "Admisión prioritaria", nombreEn: "Priority Admission" },
      { letra: "C", nombre: "Consulta externa", nombreEn: "Outpatient Consultation" },
      { letra: "L", nombre: "Laboratorio", nombreEn: "Laboratory" },
      { letra: "F", nombre: "Farmacia", nombreEn: "Pharmacy" }
    ]
  },
  {
    id: "hospital-central-zarzal",
    grupo: "hospital-central",
    sigla: "HC",
    nombre: "Hospital Central",
    nombreEn: "Central Hospital",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede San Rafael · Consulta externa",
    sedeEn: "San Rafael Wing · Outpatient Care",
    direccion: "Calle 12 # 11-40, Bolívar",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3965,
    lng: -76.0742,
    color: "terracotta",
    servicios: [
      { letra: "P", nombre: "Admisión prioritaria", nombreEn: "Priority Admission" },
      { letra: "C", nombre: "Consulta externa", nombreEn: "Outpatient Consultation" },
      { letra: "L", nombre: "Laboratorio", nombreEn: "Laboratory" },
      { letra: "F", nombre: "Farmacia", nombreEn: "Pharmacy" }
    ]
  },
  {
    id: "eps-vida-sana",
    grupo: "eps-vida-sana",
    sigla: "EV",
    nombre: "EPS Vida Sana",
    nombreEn: "Vida Sana Health Plan",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Punto de atención al afiliado",
    sedeEn: "Member Service Desk",
    direccion: "Carrera 28 # 26-18, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0831,
    lng: -76.1981,
    color: "forest",
    servicios: [
      { letra: "A", nombre: "Autorizaciones", nombreEn: "Authorizations" },
      { letra: "C", nombre: "Citas médicas", nombreEn: "Medical Appointments" },
      { letra: "F", nombre: "Afiliaciones", nombreEn: "Enrollments" },
      { letra: "M", nombre: "Medicamentos", nombreEn: "Medications" }
    ]
  },
  {
    id: "eps-vida-sana-cali",
    grupo: "eps-vida-sana",
    sigla: "EV",
    nombre: "EPS Vida Sana",
    nombreEn: "Vida Sana Health Plan",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Centro de atención Norte",
    sedeEn: "North Member Center",
    direccion: "Avenida 4N # 23N-40, Versalles",
    horarioTexto: "07:20 – 17:00",
    lat: 3.4628,
    lng: -76.5290,
    color: "forest",
    servicios: [
      { letra: "A", nombre: "Autorizaciones", nombreEn: "Authorizations" },
      { letra: "C", nombre: "Citas médicas", nombreEn: "Medical Appointments" },
      { letra: "F", nombre: "Afiliaciones", nombreEn: "Enrollments" },
      { letra: "M", nombre: "Medicamentos", nombreEn: "Medications" }
    ]
  },
  {
    id: "eps-vida-sana-buga",
    grupo: "eps-vida-sana",
    sigla: "EV",
    nombre: "EPS Vida Sana",
    nombreEn: "Vida Sana Health Plan",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Punto de atención Buga",
    sedeEn: "Buga Member Service Desk",
    direccion: "Carrera 14 # 6-35, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 3.9034,
    lng: -76.2962,
    color: "forest",
    servicios: [
      { letra: "A", nombre: "Autorizaciones", nombreEn: "Authorizations" },
      { letra: "C", nombre: "Citas médicas", nombreEn: "Medical Appointments" },
      { letra: "F", nombre: "Afiliaciones", nombreEn: "Enrollments" },
      { letra: "M", nombre: "Medicamentos", nombreEn: "Medications" }
    ]
  },
  {
    id: "eps-vida-sana-zarzal",
    grupo: "eps-vida-sana",
    sigla: "EV",
    nombre: "EPS Vida Sana",
    nombreEn: "Vida Sana Health Plan",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Punto de atención Zarzal",
    sedeEn: "Zarzal Member Desk",
    direccion: "Carrera 10 # 9-18, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3951,
    lng: -76.0710,
    color: "forest",
    servicios: [
      { letra: "A", nombre: "Autorizaciones", nombreEn: "Authorizations" },
      { letra: "C", nombre: "Citas médicas", nombreEn: "Medical Appointments" },
      { letra: "F", nombre: "Afiliaciones", nombreEn: "Enrollments" },
      { letra: "M", nombre: "Medicamentos", nombreEn: "Medications" }
    ]
  },
  {
    id: "alcaldia",
    grupo: "alcaldia",
    sigla: "AM",
    nombre: "Alcaldía Municipal",
    nombreEn: "Municipal City Hall",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Gobierno",
    tipoEn: "Government",
    sede: "Atención al ciudadano",
    sedeEn: "Citizen Service Center",
    direccion: "Calle 25 # 25-04, Parque Boyacá",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0858,
    lng: -76.1976,
    color: "slate",
    servicios: [
      { letra: "I", nombre: "Impuestos", nombreEn: "Taxes" },
      { letra: "S", nombre: "SISBÉN", nombreEn: "Social Registry" },
      { letra: "V", nombre: "Ventanilla única", nombreEn: "Single Desk" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" }
    ]
  },
  {
    id: "alcaldia-cali",
    grupo: "alcaldia",
    sigla: "AM",
    nombre: "Alcaldía Municipal",
    nombreEn: "Municipal City Hall",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Gobierno",
    tipoEn: "Government",
    sede: "CAM · Atención al ciudadano",
    sedeEn: "CAM · Citizen Service Center",
    direccion: "Avenida 2N # 10-70, Centro Administrativo",
    horarioTexto: "07:20 – 17:00",
    lat: 3.4551,
    lng: -76.5338,
    color: "slate",
    servicios: [
      { letra: "I", nombre: "Impuestos", nombreEn: "Taxes" },
      { letra: "S", nombre: "SISBÉN", nombreEn: "Social Registry" },
      { letra: "V", nombre: "Ventanilla única", nombreEn: "Single Desk" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" }
    ]
  },
  {
    id: "alcaldia-buga",
    grupo: "alcaldia",
    sigla: "AM",
    nombre: "Alcaldía Municipal",
    nombreEn: "Municipal City Hall",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Gobierno",
    tipoEn: "Government",
    sede: "Atención al ciudadano · Buga",
    sedeEn: "Citizen Service Center · Buga",
    direccion: "Carrera 13 # 6-50, Parque Cabal",
    horarioTexto: "07:20 – 17:00",
    lat: 3.9012,
    lng: -76.2974,
    color: "slate",
    servicios: [
      { letra: "I", nombre: "Impuestos", nombreEn: "Taxes" },
      { letra: "S", nombre: "SISBÉN", nombreEn: "Social Registry" },
      { letra: "V", nombre: "Ventanilla única", nombreEn: "Single Desk" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" }
    ]
  },
  {
    id: "alcaldia-zarzal",
    grupo: "alcaldia",
    sigla: "AM",
    nombre: "Alcaldía Municipal",
    nombreEn: "Municipal City Hall",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Gobierno",
    tipoEn: "Government",
    sede: "Atención al ciudadano · Zarzal",
    sedeEn: "Citizen Service Center · Zarzal",
    direccion: "Calle 10 # 9-25, Parque Principal",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3947,
    lng: -76.0718,
    color: "slate",
    servicios: [
      { letra: "I", nombre: "Impuestos", nombreEn: "Taxes" },
      { letra: "S", nombre: "SISBÉN", nombreEn: "Social Registry" },
      { letra: "V", nombre: "Ventanilla única", nombreEn: "Single Desk" },
      { letra: "C", nombre: "Certificados", nombreEn: "Certificates" }
    ]
  },
  {
    id: "laboratorio-vital",
    grupo: "laboratorio-vital",
    sigla: "LV",
    nombre: "Laboratorio Vital",
    nombreEn: "Vital Clinical Lab",
    ciudad: "Tuluá",
    ciudadId: "tulua",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Toma de muestras",
    sedeEn: "Sample Collection",
    direccion: "Carrera 25 # 29-14, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.0862,
    lng: -76.1930,
    color: "teal",
    servicios: [
      { letra: "T", nombre: "Toma de muestras", nombreEn: "Sample Collection" },
      { letra: "R", nombre: "Entrega de resultados", nombreEn: "Results Pickup" },
      { letra: "F", nombre: "Facturación", nombreEn: "Billing" }
    ]
  },
  {
    id: "laboratorio-vital-cali",
    grupo: "laboratorio-vital",
    sigla: "LV",
    nombre: "Laboratorio Vital",
    nombreEn: "Vital Clinical Lab",
    ciudad: "Cali",
    ciudadId: "cali",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede Tequendama",
    sedeEn: "Tequendama Branch",
    direccion: "Calle 5B # 42-16, Tequendama",
    horarioTexto: "07:20 – 17:00",
    lat: 3.4215,
    lng: -76.5442,
    color: "teal",
    servicios: [
      { letra: "T", nombre: "Toma de muestras", nombreEn: "Sample Collection" },
      { letra: "R", nombre: "Entrega de resultados", nombreEn: "Results Pickup" },
      { letra: "F", nombre: "Facturación", nombreEn: "Billing" }
    ]
  },
  {
    id: "laboratorio-vital-buga",
    grupo: "laboratorio-vital",
    sigla: "LV",
    nombre: "Laboratorio Vital",
    nombreEn: "Vital Clinical Lab",
    ciudad: "Buga",
    ciudadId: "buga",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede Estambul · Toma de muestras",
    sedeEn: "Estambul Branch · Sample Collection",
    direccion: "Calle 4 # 12-28, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 3.8988,
    lng: -76.3005,
    color: "teal",
    servicios: [
      { letra: "T", nombre: "Toma de muestras", nombreEn: "Sample Collection" },
      { letra: "R", nombre: "Entrega de resultados", nombreEn: "Results Pickup" },
      { letra: "F", nombre: "Facturación", nombreEn: "Billing" }
    ]
  },
  {
    id: "laboratorio-vital-zarzal",
    grupo: "laboratorio-vital",
    sigla: "LV",
    nombre: "Laboratorio Vital",
    nombreEn: "Vital Clinical Lab",
    ciudad: "Zarzal",
    ciudadId: "zarzal",
    tipo: "Salud",
    tipoEn: "Healthcare",
    sede: "Sede Centro · Toma de muestras",
    sedeEn: "Downtown Branch · Sample Collection",
    direccion: "Carrera 11 # 8-45, Centro",
    horarioTexto: "07:20 – 17:00",
    lat: 4.3921,
    lng: -76.0724,
    color: "teal",
    servicios: [
      { letra: "T", nombre: "Toma de muestras", nombreEn: "Sample Collection" },
      { letra: "R", nombre: "Entrega de resultados", nombreEn: "Results Pickup" },
      { letra: "F", nombre: "Facturación", nombreEn: "Billing" }
    ]
  }
];

TY.entidad = function (id) { return TY.ENTIDADES.filter(function (e) { return e.id === id; })[0] || null; };
TY.sedesDe = function (grupo) { return TY.ENTIDADES.filter(function (e) { return e.grupo === grupo; }); };
TY.ciudad = function (id) { return TY.CIUDADES.filter(function (c) { return c.id === id; })[0] || TY.CIUDADES[0]; };
TY.servicio = function (ent, letra) { return ent && ent.servicios ? ent.servicios.filter(function (s) { return s.letra === letra; })[0] || null : null; };

TY.GRUPOS = (function () {
  var mapa = {}, orden = [];
  TY.ENTIDADES.forEach(function (e) {
    if (!mapa[e.grupo]) {
      mapa[e.grupo] = {
        grupo: e.grupo,
        sigla: e.sigla,
        nombre: e.nombre,
        nombreEn: e.nombreEn,
        tipo: e.tipo,
        tipoEn: e.tipoEn,
        color: e.color,
        servicios: e.servicios,
        sedes: []
      };
      orden.push(mapa[e.grupo]);
    }
    mapa[e.grupo].sedes.push(e);
  });
  return orden;
})();
TY.grupo = function (id) { return TY.GRUPOS.filter(function (g) { return g.grupo === id; })[0] || null; };
