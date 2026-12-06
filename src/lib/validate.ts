/** Small checks shared by the forms, so a rep sees the problem under the field before anything is sent. */

/** The 10-digit mobile number inside whatever was typed ("+91 98765 43210" -> "9876543210"), or null. */
export function mobile10(text: string): string | null {
  let d = text.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  return d.length === 10 ? d : null;
}

/** Problem with a phone field, or null when it is fine. */
export function phoneProblem(text: string): string | null {
  const d = text.replace(/\D/g, '');
  if (!d || d === '91') return 'Enter the 10-digit mobile number.';
  if (!mobile10(text)) return d.length < 10 ? 'Mobile number is too short.' : 'Check the number: it should be 10 digits after +91.';
  return null;
}

/** Problem with an optional email, or null when it is empty or looks valid. */
export function emailProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) ? null : 'Check the email, e.g. name@gmail.com.';
}
