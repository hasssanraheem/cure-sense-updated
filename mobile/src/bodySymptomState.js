let pending = null;

export function setPendingSymptomText(text) {
  pending = text;
}

export function consumePendingSymptomText() {
  const t = pending;
  pending = null;
  return t;
}
