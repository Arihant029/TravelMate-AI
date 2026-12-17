const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateSignInForm({ email, password }) {
  const errors = {}
  const cleanEmail = String(email || '').trim()
  if (!EMAIL_RE.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!password || String(password).length < 6) {
    errors.password = 'Password must be at least 6 characters.'
  }
  return errors
}

export function validateRegisterForm({
  fullName,
  email,
  password,
  confirmPassword,
}) {
  const errors = {}
  const cleanName = String(fullName || '').trim()
  const cleanEmail = String(email || '').trim()

  if (cleanName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.'
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    errors.email = 'Please enter a valid email address.'
  }
  if (!password || String(password).length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  }
  if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  return errors
}
