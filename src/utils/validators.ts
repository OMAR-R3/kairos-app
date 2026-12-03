import { esFechaCivil, esFinDeSemana, fechaMexico } from "./fechasVisita";

/**
 * Validador de formulario de login para Kairos Visitas.
 * Función de lógica pura: no depende de React ni de llamadas a la API,
 * solo recibe datos y regresa un resultado de validación.
 */

export type LoginFormValues = {
  email: string;
  password: string;
};

export type LoginFormErrors = {
  email?: string;
  password?: string;
};

export type LoginValidationResult = {
  valid: boolean;
  errors: LoginFormErrors;
};

const MIN_PASSWORD_LENGTH = 8;

export function validateLoginForm(values: LoginFormValues): LoginValidationResult {
  const errors: LoginFormErrors = {};

  const email = values.email?.trim() ?? "";
  const password = values.password ?? "";

  if (email.length === 0) {
    errors.email = "El correo es obligatorio.";
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = "El correo no tiene un formato válido.";
  }

  if (password.length === 0) {
    errors.password = "La contraseña es obligatoria.";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ---------- Agendar visita (HU-02) ----------

export type VisitaForm = {
  departamento: string;
  fecha: string;
  horaLlegada: string;
  motivo: string;
};

export type VisitaErrors = Partial<Record<keyof VisitaForm, string>>;

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HORA_REGEX = /^\d{2}:\d{2}$/;

export function validateVisitaForm(form: VisitaForm, festivos?: ReadonlySet<string>) {
  const errors: VisitaErrors = {};

  if (!form.departamento) errors.departamento = "Selecciona un departamento.";

  if (!form.fecha) {
    errors.fecha = "La fecha es obligatoria.";
  } else if (!FECHA_REGEX.test(form.fecha)) {
    errors.fecha = "Usa el formato AAAA-MM-DD para la fecha.";
  } else if (!esFechaCivil(form.fecha)) {
    errors.fecha = "Selecciona una fecha válida.";
  } else if (form.fecha < fechaMexico()) {
    errors.fecha = "Selecciona la fecha de hoy o una fecha posterior.";
  } else if (esFinDeSemana(form.fecha)) {
    errors.fecha = "Solo se permiten días de lunes a viernes.";
  } else if (festivos?.has(form.fecha)) {
    errors.fecha = "Selecciona una fecha que no sea festivo nacional.";
  }

  if (!form.horaLlegada) {
    errors.horaLlegada = "La hora es obligatoria.";
  } else if (!HORA_REGEX.test(form.horaLlegada)) {
    errors.horaLlegada = "Usa el formato HH:MM para la hora.";
  }

  if (!form.motivo.trim()) {
    errors.motivo = "El motivo es obligatorio.";
  } else if (!/[a-zA-ZáéíóúÁÉÍÓÚñÑ]/.test(form.motivo)) {
    errors.motivo = "Escribe un motivo que incluya al menos una letra.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ---------- Registro de visitante (Crear cuenta) ----------

export type RegistroForm = {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  correo: string;
  telefono: string;
  password: string;
  confirmarPassword: string;
};

export type RegistroErrors = Partial<Record<keyof RegistroForm, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistroForm(form: RegistroForm) {
  const errors: RegistroErrors = {};

  const nombre = form.nombre.trim();
  const apellidoPaterno = form.apellidoPaterno.trim();
  const apellidoMaterno = form.apellidoMaterno.trim();
  const correo = form.correo.trim().toLowerCase();
  const telefono = form.telefono.replace(/\D/g, ""); // solo dígitos

  if (!nombre) errors.nombre = "Escribe tu nombre.";
  if (!apellidoPaterno) errors.apellidoPaterno = "Escribe tu apellido paterno.";

  if (!correo) errors.correo = "Escribe tu correo.";
  else if (!EMAIL_REGEX.test(correo)) errors.correo = "El correo no es válido.";

  // Quitar este bloque si el backend deja el teléfono como opcional
  if (!telefono) errors.telefono = "Escribe tu teléfono.";
  else if (telefono.length !== 10) errors.telefono = "El teléfono debe tener 10 dígitos.";

  if (!form.password) errors.password = "Escribe una contraseña.";
  else if (form.password.length < 8)
    errors.password = "La contraseña debe tener al menos 8 caracteres.";

  if (!form.confirmarPassword) errors.confirmarPassword = "Confirma tu contraseña.";
  else if (form.password !== form.confirmarPassword)
    errors.confirmarPassword = "Las contraseñas no coinciden.";

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    // Datos ya normalizados, listos para mandar al backend
    values: {
      nombre,
      apellido_paterno: apellidoPaterno,
      apellido_materno: apellidoMaterno || null,
      correo,
      telefono,
      password: form.password,
    },
  };
}
