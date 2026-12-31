/** Types into an input or textarea the way a user would, so reactive forms see the change. */
export function typeInto(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
}

/** Submits a form through its submit event, like pressing Enter or clicking the submit button. */
export function submit(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit'));
}
