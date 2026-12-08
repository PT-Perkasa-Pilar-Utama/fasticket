import type { Input, User } from "./api";
export interface Values {
  username: string;
  email: string;
  name: string;
  password: string;
  confirm: string;
  divisionId: string;
  roleId: string;
}
export function initialUser(user?: User): Values {
  if (!user)
    return {
      username: "",
      email: "",
      name: "",
      password: "",
      confirm: "",
      divisionId: "",
      roleId: "",
    };
  return {
    username: user.username,
    email: user.email,
    name: user.name,
    password: "",
    confirm: "",
    divisionId: user.division.id,
    roleId: user.role.id,
  };
}
export function userErrors(value: Values, editing: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  const labels = { username: "Username", email: "Email", name: "Name", divisionId: "Division" };
  for (const key of ["username", "email", "name", "divisionId"] as const)
    if (!value[key].trim()) errors[key] = `${labels[key]} is Required`;
  if (editing) return errors;
  if (!value.password) errors.password = "Password is Required";
  if (value.password !== value.confirm) errors.confirm = "Password Confirmation does not Match";
  return errors;
}
export function userInput(value: Values, editing: boolean): Input {
  const input: Input = {
    username: value.username.trim(),
    email: value.email.trim(),
    name: value.name.trim(),
    divisionId: value.divisionId,
    roleId: value.roleId || undefined,
  };
  if (!editing) input.password = value.password;
  return input;
}
