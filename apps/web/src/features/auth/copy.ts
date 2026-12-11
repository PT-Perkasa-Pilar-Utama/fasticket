// UI copy for the auth screens. Entries tagged [COPY-TBD Q-NN] are not in the BA text yet.
export const LABELS = {
  name: "Name",
  username: "Username",
  email: "Email",
  password: "Password",
  confirmPassword: "Confirm Password",
  divisionId: "Division",
} as const;

export type FieldName = keyof typeof LABELS;

export const COPY = {
  invalidCredentials: "Incorrect Username or Password",
  generic: "Terjadi kesalahan. Silakan coba lagi.",
  pending: "Memproses...",
  // [COPY-TBD Q-NN] required, invalid, and success messages below
  required: (field: FieldName) => `${LABELS[field]} is Required`,
  invalid: {
    name: "Name must be 2 to 120 characters",
    username: "Username must be 3 to 60 characters",
    email: "Email format is invalid",
    password: "Password must be 8 to 128 characters",
    confirmPassword: "Password does not match",
    divisionId: "Division is Required",
  } satisfies Record<FieldName, string>,
  registered: "Account was Registered",
  resetRequested: "If the email is registered, a reset link has been sent",
  passwordReset: "Password Reset Successfully",
  // [COPY-TBD Q-NN]
  invalidToken: "Reset link is invalid or has expired",
} as const;
