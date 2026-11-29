export function buttonPressHandler(type, onClick, onSubmit) {
  if (type !== 'submit' || !onSubmit) return onClick;
  return event => {
    onClick?.(event);
    if (!event.defaultPrevented) onSubmit(event);
  };
}

export async function focusNextInput(current, fields, rtl = false) {
  if (!fields.has(current)) return;
  const positions = await Promise.all(Array.from(fields, field => new Promise(resolve => {
    field.measureInWindow((x, y) => resolve({field, x, y}));
  })));
  if (!fields.has(current) || !current.isFocused()) return;
  const ordered = positions.filter(({field}) => fields.has(field))
    .sort((a, b) => a.y - b.y || (rtl ? b.x - a.x : a.x - b.x));
  const next = ordered[ordered.findIndex(({field}) => field === current) + 1]?.field;
  if (next) next.focus();
  else current.blur();
}
