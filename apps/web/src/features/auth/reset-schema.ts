import { COPY } from "./copy";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function emailError(value: string): string | undefined {
  const email = value.trim();
  if (!email) return COPY.required("email");
  return EMAIL.test(email) ? undefined : COPY.invalid.email;
}

export function resetErrors(password: string, confirmPassword: string) {
  const errors: { password?: string; confirmPassword?: string } = {};
  if (!password) errors.password = "New Password is Required";
  else if (password.length < 8 || password.length > 128) errors.password = COPY.invalid.password;
  if (!confirmPassword) errors.confirmPassword = "Confirm New Password is Required";
  else if (confirmPassword !== password) errors.confirmPassword = COPY.invalid.confirmPassword;
  return errors;
}
