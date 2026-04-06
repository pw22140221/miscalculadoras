/* ===========================
   MisCalculadoras.com.mx
   script.js — Calculator Logic
   =========================== */

'use strict';

/* --- TABLA DE VACACIONES LFT --- */
// Art. 76 LFT (reforma 2023): mínimo de días por años trabajados
const TABLA_VACACIONES = [
  { anios: 1,  dias: 12 },
  { anios: 2,  dias: 14 },
  { anios: 3,  dias: 16 },
  { anios: 4,  dias: 18 },
  { anios: 5,  dias: 20 },
  { anios: 6,  dias: 22 },
  { anios: 7,  dias: 24 },
  { anios: 8,  dias: 26 },
  { anios: 9,  dias: 28 },
  { anios: 10, dias: 30 },
  // Por cada 5 años adicionales, 2 días más
];

/* --- CONSTANTES LFT --- */
const DIAS_AGUINALDO_MIN = 15;   // Art. 87 LFT
const PRIMA_VACACIONAL   = 0.25; // Art. 80 LFT (25%)
const DIAS_MES           = 30;   // Convención laboral MX

/* --- UTILIDADES --- */

/**
 * Obtiene días de vacaciones correspondientes según años trabajados
 * @param {number} anios
 * @returns {number}
 */
function getDiasVacaciones(anios) {
  if (anios <= 0) return 0;

  // Hasta 10 años: tabla fija
  const entrada = TABLA_VACACIONES.find(t => t.anios === Math.floor(anios));
  if (entrada) return entrada.dias;

  // Más de 10 años: incremento de 2 días cada 5 años
  const aniosExceso = Math.floor(anios) - 10;
  const periodosExtra = Math.floor(aniosExceso / 5);
  return 30 + (periodosExtra * 2);
}

/**
 * Formatea número como pesos mexicanos
 * @param {number} n
 * @returns {string}
 */
function formatMXN(n) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Anima un número de 0 hasta el valor destino
 * @param {HTMLElement} el
 * @param {number} target
 * @param {number} duration ms
 */
function animateNumber(el, target, duration = 800) {
  const start     = performance.now();
  const startVal  = 0;

  function update(now) {
    const elapsed  = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const ease     = 1 - Math.pow(1 - progress, 3);
    const current  = startVal + (target - startVal) * ease;
    el.textContent = formatMXN(current);
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

/* --- VALIDACIÓN --- */

/**
 * Valida un campo numérico y muestra error si aplica
 * @param {string} id - id del input
 * @param {string} errorId - id del span de error
 * @param {object} opts - { min, max, required, label }
 * @returns {number|null}
 */
function validarCampo(id, errorId, opts = {}) {
  const input    = document.getElementById(id);
  const errorEl  = document.getElementById(errorId);
  const wrapper  = input.closest('.input-wrapper');
  const rawValue = input.value.trim();

  // Reset
  errorEl.textContent = '';
  wrapper.classList.remove('error');
  input.setAttribute('aria-invalid', 'false');

  if (rawValue === '') {
    if (opts.required !== false) {
      errorEl.textContent = `El campo "${opts.label}" es obligatorio.`;
      wrapper.classList.add('error');
      input.setAttribute('aria-invalid', 'true');
      return null;
    }
    return 0;
  }

  const value = parseFloat(rawValue);

  if (isNaN(value) || !isFinite(value)) {
    errorEl.textContent = `Ingresa un número válido.`;
    wrapper.classList.add('error');
    input.setAttribute('aria-invalid', 'true');
    return null;
  }

  if (opts.min !== undefined && value < opts.min) {
    errorEl.textContent = `El valor mínimo es ${opts.min}.`;
    wrapper.classList.add('error');
    input.setAttribute('aria-invalid', 'true');
    return null;
  }

  if (opts.max !== undefined && value > opts.max) {
    errorEl.textContent = `El valor máximo es ${opts.max}.`;
    wrapper.classList.add('error');
    input.setAttribute('aria-invalid', 'true');
    return null;
  }

  return value;
}

/**
 * Valida todos los campos del formulario
 * @returns {object|null} valores validados o null si hay error
 */
function validarFormulario() {
  const salario = validarCampo(
    'salario', 'salario-error',
    { min: 1, label: 'Salario mensual', required: true }
  );

  const anios = validarCampo(
    'anios', 'anios-error',
    { min: 0, max: 50, label: 'Años trabajados', required: true }
  );

  const diasAnio = validarCampo(
    'dias-anio', 'diasanio-error',
    { min: 1, max: 365, label: 'Días trabajados en el año', required: true }
  );

  const vacaciones = validarCampo(
    'vacaciones', 'vacaciones-error',
    { min: 0, max: 365, label: 'Vacaciones no disfrutadas', required: false }
  );

  if (
    salario === null ||
    anios === null ||
    diasAnio === null ||
    vacaciones === null
  ) {
    return null;
  }

  return { salario, anios, diasAnio, vacaciones };
}

/* --- CÁLCULO PRINCIPAL --- */

/**
 * Calcula el finiquito según LFT
 * @param {object} p - parámetros validados
 * @returns {object} resultado desglosado
 */
function calcular(p) {
  const { salario, anios, diasAnio, vacaciones } = p;

  // Salario diario (art. 84 LFT — integrado se agregarían bonos, aquí básico)
  const salarioDiario = salario / DIAS_MES;

  // 1. Aguinaldo proporcional (art. 87 LFT)
  //    = (salario_diario × 15) × (días_trabajados_en_el_año / 365)
  const aguinaldoProporcional = (salarioDiario * DIAS_AGUINALDO_MIN) * (diasAnio / 365);

  // 2. Vacaciones no disfrutadas (art. 76 LFT)
  //    Si el usuario indicó días no disfrutados, se pagan esos días.
  //    Si indicó 0 pero tiene años trabajados, calculamos lo correspondiente.
  let diasVacPendientes = vacaciones;
  let diasVacLFT = 0;

  if (anios >= 1) {
    diasVacLFT = getDiasVacaciones(anios);
  }

  // Si el usuario no ingresó vacaciones y tiene antigüedad, estimamos con LFT
  if (diasVacPendientes === 0 && anios >= 1) {
    diasVacPendientes = diasVacLFT;
  }

  const montoVacaciones = diasVacPendientes * salarioDiario;

  // 3. Prima vacacional (art. 80 LFT)
  //    = 25% del valor de las vacaciones
  const montoPrivaVacacional = montoVacaciones * PRIMA_VACACIONAL;

  // 4. Total
  const total = aguinaldoProporcional + montoVacaciones + montoPrivaVacacional;

  return {
    salarioDiario,
    aguinaldoProporcional,
    diasAguinaldo: +(DIAS_AGUINALDO_MIN * (diasAnio / 365)).toFixed(2),
    montoVacaciones,
    diasVacPendientes,
    diasVacLFT,
    montoPrivaVacacional,
    total,
  };
}

/* --- UI --- */

/**
 * Muestra el panel de resultados con animación
 * @param {object} resultado
 */
function mostrarResultados(resultado) {
  const placeholder  = document.getElementById('results-placeholder');
  const content      = document.getElementById('results-content');
  const totalEl      = document.getElementById('result-total');
  const resAguinaldo = document.getElementById('res-aguinaldo');
  const resVac       = document.getElementById('res-vacaciones');
  const resPrima     = document.getElementById('res-prima');
  const resTotalBk   = document.getElementById('res-total-breakdown');

  const detAguinaldo = document.getElementById('detail-aguinaldo-days');
  const detVacDays   = document.getElementById('detail-vac-days');
  const detPrimaDays = document.getElementById('detail-prima-days');

  // Ocultar placeholder
  placeholder.hidden = true;
  placeholder.setAttribute('aria-hidden', 'true');

  // Restablecer animation (force reflow)
  content.hidden = false;
  content.setAttribute('aria-hidden', 'false');
  content.style.animation = 'none';
  void content.offsetWidth; // reflow
  content.style.animation = '';

  // Detalles textuales
  detAguinaldo.textContent = `${resultado.diasAguinaldo} días proporcionales`;
  detVacDays.textContent   = `${resultado.diasVacPendientes} días × ${formatMXN(resultado.salarioDiario)}/día`;
  detPrimaDays.textContent = `25% sobre vacaciones`;

  // Animaciones de números
  animateNumber(totalEl, resultado.total, 900);
  animateNumber(resAguinaldo, resultado.aguinaldoProporcional, 600);
  animateNumber(resVac, resultado.montoVacaciones, 650);
  animateNumber(resPrima, resultado.montoPrivaVacacional, 700);
  animateNumber(resTotalBk, resultado.total, 900);

  // Scroll suave hacia el panel de resultados en mobile
  if (window.innerWidth < 1024) {
    setTimeout(() => {
      document.getElementById('results-panel').scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 100);
  }
}

/**
 * Función principal llamada por el botón "Calcular"
 */
function calcularFiniquito() {
  const datos = validarFormulario();
  if (!datos) {
    // Vibrar el botón en caso de error
    const btn = document.getElementById('calcular-btn');
    btn.classList.add('shake');
    setTimeout(() => btn.classList.remove('shake'), 500);
    return;
  }

  const resultado = calcular(datos);
  mostrarResultados(resultado);

  // Tracking (simulado)
  trackEvent('calcular_finiquito', {
    salario: datos.salario,
    anios: datos.anios,
    total: resultado.total.toFixed(2),
  });
}

/**
 * Resetea la calculadora
 */
function resetCalculadora() {
  // Limpiar inputs
  ['salario', 'anios', 'dias-anio', 'vacaciones'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = '';
      const wrapper = el.closest('.input-wrapper');
      if (wrapper) wrapper.classList.remove('error');
      el.setAttribute('aria-invalid', 'false');
    }
  });

  // Limpiar errores
  ['salario-error', 'anios-error', 'diasanio-error', 'vacaciones-error'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });

  // Mostrar placeholder, ocultar resultados
  const placeholder = document.getElementById('results-placeholder');
  const content     = document.getElementById('results-content');

  content.hidden = true;
  content.setAttribute('aria-hidden', 'true');
  placeholder.hidden = false;
  placeholder.setAttribute('aria-hidden', 'false');

  // Focus en primer campo
  document.getElementById('salario').focus();

  // Scroll suave hacia el formulario
  document.getElementById('calculadora').scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

/* --- FAQ ACCORDION --- */

/**
 * Toggle FAQ item
 * @param {HTMLButtonElement} btn
 */
function toggleFaq(btn) {
  const expanded = btn.getAttribute('aria-expanded') === 'true';
  const answerId = btn.getAttribute('aria-controls');
  const answer   = document.getElementById(answerId);

  // Cerrar todos los demás
  document.querySelectorAll('.faq-question').forEach(q => {
    if (q !== btn) {
      q.setAttribute('aria-expanded', 'false');
      const ans = document.getElementById(q.getAttribute('aria-controls'));
      if (ans) ans.hidden = true;
    }
  });

  // Toggle actual
  const newState = !expanded;
  btn.setAttribute('aria-expanded', String(newState));
  answer.hidden = !newState;
}

/* --- ANALYTICS (Simulado) --- */

/**
 * Track evento de afiliado
 * @param {string} id
 * @returns {boolean} false para prevenir navegación
 */
function trackAffiliate(id) {
  trackEvent('affiliate_click', { product: id });
  // En producción: window.location.href = URL_DEL_AFILIADO
  console.info(`[MisCalculadoras] Affiliate click: ${id}`);
  return false; // Previene navegación en demo
}

/**
 * Track evento genérico
 * @param {string} name
 * @param {object} params
 */
function trackEvent(name, params = {}) {
  // Integrar con GA4, GTM, o Plausible en producción
  // gtag('event', name, params);
  console.info(`[MisCalculadoras] Event: ${name}`, params);
}

/* --- INICIALIZACIÓN --- */

document.addEventListener('DOMContentLoaded', () => {

  /* ---- INPUT: Formateo visual de salario ---- */
  const salarioInput = document.getElementById('salario');
  if (salarioInput) {
    salarioInput.addEventListener('blur', function () {
      if (this.value) {
        const num = parseFloat(this.value);
        if (!isNaN(num) && num > 0) {
          // Mostrar como entero si no tiene decimales
          this.value = Number.isInteger(num) ? num : num.toFixed(2);
        }
      }
    });
  }

  /* ---- ENTER key en formulario ---- */
  const inputs = document.querySelectorAll('.input-field');
  inputs.forEach((input, idx) => {
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        const next = inputs[idx + 1];
        if (next) {
          next.focus();
        } else {
          calcularFiniquito();
        }
      }
    });
  });

  /* ---- SHAKE animation for invalid submit ---- */
  const style = document.createElement('style');
  style.textContent = `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      20%       { transform: translateX(-8px); }
      40%       { transform: translateX(8px); }
      60%       { transform: translateX(-5px); }
      80%       { transform: translateX(5px); }
    }
    .shake { animation: shake 0.4s ease !important; }
  `;
  document.head.appendChild(style);

  /* ---- NAVBAR: Activa link según sección visible ---- */
  const sections = document.querySelectorAll('section[id], main[id]');
  const navLinks = document.querySelectorAll('.nav-link');

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');
          navLinks.forEach(link => {
            link.classList.toggle(
              'nav-link-active',
              link.getAttribute('href') === `#${id}`
            );
          });
        }
      });
    },
    { threshold: 0.3, rootMargin: '-64px 0px 0px 0px' }
  );

  sections.forEach(s => observer.observe(s));

  /* ---- LAZY: animación de entrada en scroll ---- */
  const animateEls = document.querySelectorAll(
    '.product-card, .content-article, .faq-item'
  );

  if ('IntersectionObserver' in window) {
    const fadeObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, i) => {
          if (entry.isIntersecting) {
            entry.target.style.transitionDelay = `${i * 0.06}s`;
            entry.target.classList.add('visible');
            fadeObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    animateEls.forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(16px)';
      el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      fadeObserver.observe(el);
    });

    // Añadir clase visible para los que ya están en el viewport
    document.addEventListener('scroll', () => {}, { passive: true });
  }

  /* ---- Clase visible para animación ---- */
  const visibleStyle = document.createElement('style');
  visibleStyle.textContent = `.visible { opacity: 1 !important; transform: translateY(0) !important; }`;
  document.head.appendChild(visibleStyle);

  /* ---- INPUT VALIDATION: real-time feedback ---- */
  const inputMappings = [
    { id: 'salario',    errId: 'salario-error',   opts: { min: 1, max: 9999999, label: 'Salario' } },
    { id: 'anios',      errId: 'anios-error',      opts: { min: 0, max: 50, label: 'Años trabajados' } },
    { id: 'dias-anio',  errId: 'diasanio-error',   opts: { min: 1, max: 365, label: 'Días trabajados' } },
    { id: 'vacaciones', errId: 'vacaciones-error',  opts: { min: 0, max: 365, label: 'Vacaciones', required: false } },
  ];

  inputMappings.forEach(({ id, errId, opts }) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      // Solo validar si hay valor (no molestar con errores en campo vacío)
      if (this.value.trim() !== '') {
        validarCampo(id, errId, opts);
      }
    });
  });

  /* ---- SMOOTH SCROLL para links internos ---- */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href').slice(1);
      const target   = document.getElementById(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  console.info('🟢 MisCalculadoras.com.mx — Iniciado correctamente');
});
