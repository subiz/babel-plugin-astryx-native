export function splitCSSArguments(input) {
  const args = [];
  let depth = 0, start = 0;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (!depth && c === ',') { args.push(input.slice(start, i).trim()); start = i + 1; }
  }
  args.push(input.slice(start).trim());
  return args;
}

// CSS length arithmetic used by layout and form controls. Percentages stay
// with Yoga unless the caller knows the dimension they are relative to.
export function cssLength(expression, vars, units, seen = new Set()) {
  if (typeof expression === 'number') return expression;
  if (typeof expression !== 'string') return;
  const input = expression.trim();
  if (input.startsWith('(') && input.endsWith(')')) {
    let depth = 0;
    for (let i = 0; i < input.length; i++) {
      if (input[i] === '(') depth++;
      if (input[i] === ')') depth--;
      if (depth === 0 && i < input.length - 1) return;
    }
    return cssLength('calc(' + input.slice(1, -1) + ')', vars, units, seen);
  }
  const literal = /^(-?(?:\d*\.)?\d+)([a-z%]*)$/i.exec(input);
  if (literal) {
    const factor = units[literal[2]] ?? (['', 'px'].includes(literal[2]) ? 1 : undefined);
    if (factor != null) return +literal[1] * factor;
    return;
  }
  const fn = /^(var|calc|min|max|clamp|env)\((.*)\)$/.exec(input);
  if (!fn) return;
  const args = splitCSSArguments(fn[2]);
  const resolve = value => cssLength(value, vars, units, seen);
  if (fn[1] === 'var') {
    const name = args[0];
    const val = seen.has(name) ? undefined : cssLength(vars[name], vars, units, new Set([...seen, name]));
    return val ?? resolve(args[1]);
  }
  if (fn[1] === 'env') return resolve(args[1]);
  if (fn[1] === 'calc') {
    // Scan right-to-left, first for addition/subtraction, then multiplication.
    for (const ops of ['+-', '*/']) {
      let depth = 0;
      for (let i = args[0].length - 1; i > 0; i--) {
        const c = args[0][i];
        if (c === ')') depth++;
        if (c === '(') depth--;
        if (depth || !ops.includes(c) || !/\s/.test(args[0][i-1])) continue;
        const a = resolve('calc(' + args[0].slice(0,i) + ')');
        const b = resolve('calc(' + args[0].slice(i+1) + ')');
        if (a == null || b == null) return;
        if (c === '+') return a+b;
        if (c === '-') return a-b;
        if (c === '*') return a*b;
        if (b !== 0) return a/b;
        return;
      }
    }
    return resolve(args[0]);
  }
  // Each argument of min(), max() and clamp() is a calculation of its own ("var(--a) - var(--b)"), not one value.
  const values = args.map(arg => resolve('calc(' + arg + ')'));
  if (values.some(n => n == null)) return;
  if (fn[1] === 'min') return Math.min(...values);
  if (fn[1] === 'max') return Math.max(...values);
  if (values.length === 3) return Math.max(values[0], Math.min(values[1], values[2]));
}
