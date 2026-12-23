export function onlyDigits(raw) {
  return String(raw ?? '').replace(/\D/g, '');
}

// RG: 00.000.000-0 (somente números, 9 dígitos)
export function formatRgValue(raw) {
  const d = onlyDigits(raw).slice(0, 9);
  let out = d.slice(0, 2);
  if (d.length > 2) out += `.${d.slice(2, 5)}`;
  if (d.length > 5) out += `.${d.slice(5, 8)}`;
  if (d.length > 8) out += `-${d.slice(8, 9)}`;
  return out;
}

// CPF: 000.000.000-00 (somente números, 11 dígitos)
export function formatCpfValue(raw) {
  const d = onlyDigits(raw).slice(0, 11);
  let out = d.slice(0, 3);
  if (d.length > 3) out += `.${d.slice(3, 6)}`;
  if (d.length > 6) out += `.${d.slice(6, 9)}`;
  if (d.length > 9) out += `-${d.slice(9, 11)}`;
  return out;
}

// Telefone brasileiro: (00) 00000-0000 ou (00) 0000-0000
export function formatPhoneValue(raw) {
  const v = onlyDigits(raw).slice(0, 11);
  if (v.length > 10) return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
  if (v.length > 6) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
  if (v.length > 2) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  if (v.length > 0) return `(${v}`;
  return '';
}

// Validação real dos dígitos verificadores do CPF
export function isValidCpf(raw) {
  const d = onlyDigits(raw);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(d[i]) * (10 - i);
  let check1 = (sum * 10) % 11;
  if (check1 === 10) check1 = 0;
  if (check1 !== Number(d[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(d[i]) * (11 - i);
  let check2 = (sum * 10) % 11;
  if (check2 === 10) check2 = 0;
  return check2 === Number(d[10]);
}

export function attachMask(inputEl, formatter) {
  if (!inputEl) return;
  inputEl.addEventListener('input', () => {
    inputEl.value = formatter(inputEl.value);
  });
}