/** Stops password managers treating identity fields as logins. */
export const passwordManagerIgnore = {
  autoComplete: "off",
  "data-1p-ignore": "",
  "data-lpignore": "true",
  "data-bwignore": "",
  "data-form-type": "other",
} as const;

export function textFieldGuard(id: string) {
  return {
    id,
    name: id,
    type: "text" as const,
    ...passwordManagerIgnore,
  };
}
