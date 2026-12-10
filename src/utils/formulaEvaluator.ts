export type FormulaValue =
  | string
  | number
  | boolean
  | null
  | Date
  | FormulaValue[];

export type FormulaResultType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'array'
  | 'null'
  | 'unknown';

export interface FormulaEvaluation {
  value: FormulaValue;
  type: FormulaResultType;
  error?: string;
}

type Resolver = (propertyName: string) => FormulaValue;

class FormulaError extends Error {}

function typeOf(value: FormulaValue): FormulaResultType {
  if (value === null || value === undefined) return 'null';
  if (value instanceof Date) return 'date';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'string' || t === 'number' || t === 'boolean') return t;
  return 'unknown';
}

function isEmptyValue(value: FormulaValue): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function truthy(value: FormulaValue): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
  if (typeof value === 'string') return value !== '';
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function stringify(value: FormulaValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stringify).join(', ');
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  return String(value);
}

function toNumber(value: FormulaValue): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string') {
    const n = Number(value.replace(/,/g, ''));
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

function compareValues(
  left: FormulaValue,
  right: FormulaValue
): number | null {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() - right.getTime();
  }
  if (typeof left === 'number' || typeof right === 'number') {
    const a = toNumber(left);
    const b = toNumber(right);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  const a = stringify(left);
  const b = stringify(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

/* ---------------- Tokenizer ---------------- */

type TokenKind =
  | 'number'
  | 'string'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'dot';

interface Token {
  kind: TokenKind;
  value: string;
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const isDigit = (c: string) => c >= '0' && c <= '9';
  const isIdentStart = (c: string) =>
    (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c === '_';
  const isIdentPart = (c: string) => isIdentStart(c) || isDigit(c);

  while (i < source.length) {
    const c = source[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i++;
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(source[i + 1] || ''))) {
      let j = i;
      let seenDot = false;
      while (j < source.length) {
        const ch = source[j];
        if (isDigit(ch)) {
          j++;
        } else if (ch === '.' && !seenDot) {
          seenDot = true;
          j++;
        } else {
          break;
        }
      }
      tokens.push({ kind: 'number', value: source.slice(i, j) });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      let j = i + 1;
      let out = '';
      while (j < source.length && source[j] !== quote) {
        if (source[j] === '\\' && j + 1 < source.length) {
          const esc = source[j + 1];
          if (esc === 'n') out += '\n';
          else if (esc === 't') out += '\t';
          else if (esc === 'r') out += '\r';
          else out += esc;
          j += 2;
        } else {
          out += source[j];
          j++;
        }
      }
      if (j >= source.length) throw new FormulaError('Unterminated string');
      tokens.push({ kind: 'string', value: out });
      i = j + 1;
      continue;
    }
    if (isIdentStart(c)) {
      let j = i;
      while (j < source.length && isIdentPart(source[j])) j++;
      tokens.push({ kind: 'ident', value: source.slice(i, j) });
      i = j;
      continue;
    }
    const two = source.slice(i, i + 2);
    if (
      two === '==' ||
      two === '!=' ||
      two === '>=' ||
      two === '<=' ||
      two === '&&' ||
      two === '||'
    ) {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }
    if (c === '(') tokens.push({ kind: 'lparen', value: c });
    else if (c === ')') tokens.push({ kind: 'rparen', value: c });
    else if (c === ',') tokens.push({ kind: 'comma', value: c });
    else if (c === '.') tokens.push({ kind: 'dot', value: c });
    else if ('+-*/%<>!'.includes(c)) tokens.push({ kind: 'op', value: c });
    else throw new FormulaError(`Unexpected character "${c}"`);
    i++;
  }
  return tokens;
}

/* ---------------- Built-in functions ---------------- */

function addToDate(date: Date, amount: number, unitRaw: string): Date {
  const unit = unitRaw.toLowerCase().replace(/s$/, '');
  const d = new Date(date.getTime());
  switch (unit) {
    case 'year':
      d.setFullYear(d.getFullYear() + amount);
      break;
    case 'quarter':
      d.setMonth(d.getMonth() + amount * 3);
      break;
    case 'month':
      d.setMonth(d.getMonth() + amount);
      break;
    case 'week':
      d.setDate(d.getDate() + amount * 7);
      break;
    case 'day':
      d.setDate(d.getDate() + amount);
      break;
    case 'hour':
      d.setHours(d.getHours() + amount);
      break;
    case 'minute':
      d.setMinutes(d.getMinutes() + amount);
      break;
    case 'second':
      d.setSeconds(d.getSeconds() + amount);
      break;
    default:
      throw new FormulaError(`Unknown date unit "${unitRaw}"`);
  }
  return d;
}

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDateValue(date: Date, pattern: string): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const hours12 = date.getHours() % 12 === 0 ? 12 : date.getHours() % 12;
  const values: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MMMM: MONTHS_LONG[date.getMonth()],
    MMM: MONTHS_SHORT[date.getMonth()],
    YY: String(date.getFullYear()).slice(2),
    MM: pad(date.getMonth() + 1),
    DD: pad(date.getDate()),
    ddd: DAYS_SHORT[date.getDay()],
    HH: pad(date.getHours()),
    hh: pad(hours12),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds()),
    M: String(date.getMonth() + 1),
    D: String(date.getDate()),
    H: String(date.getHours()),
    h: String(hours12),
    A: date.getHours() >= 12 ? 'PM' : 'AM',
    a: date.getHours() >= 12 ? 'pm' : 'am',
  };
  return pattern.replace(
    /YYYY|MMMM|MMM|YY|MM|DD|ddd|HH|hh|mm|ss|M|D|H|h|A|a/g,
    (token) => values[token] ?? token
  );
}

function asDate(value: FormulaValue): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (typeof value === 'number') return new Date(value);
  throw new FormulaError('Expected a date value');
}

const FUNCTIONS: Record<
  string,
  (args: FormulaValue[]) => FormulaValue
> = {
  prop: () => {
    throw new FormulaError('prop() is handled specially');
  },
  if: (args) => {
    if (args.length < 2) throw new FormulaError('if() needs at least 2 arguments');
    return truthy(args[0]) ? args[1] : (args[2] ?? null);
  },
  empty: (args) => isEmptyValue(args[0] ?? null),
  isEmpty: (args) => isEmptyValue(args[0] ?? null),
  notEmpty: (args) => !isEmptyValue(args[0] ?? null),
  length: (args) => {
    const v = args[0] ?? null;
    if (typeof v === 'string' || Array.isArray(v)) return v.length;
    if (v === null) return 0;
    return stringify(v).length;
  },
  concat: (args) => args.map(stringify).join(''),
  and: (args) => args.every(truthy),
  or: (args) => args.some(truthy),
  not: (args) => !truthy(args[0] ?? null),
  now: () => new Date(),
  today: () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  },
  dateAdd: (args) =>
    addToDate(asDate(args[0]), toNumber(args[1]), stringify(args[2])),
  dateSubtract: (args) =>
    addToDate(asDate(args[0]), -toNumber(args[1]), stringify(args[2])),
  formatDate: (args) => {
    const pattern = args[1] ? stringify(args[1]) : 'MMM D, YYYY';
    return formatDateValue(asDate(args[0]), pattern);
  },
  year: (args) => asDate(args[0]).getFullYear(),
  month: (args) => asDate(args[0]).getMonth() + 1,
  day: (args) => asDate(args[0]).getDate(),
  hour: (args) => asDate(args[0]).getHours(),
  minute: (args) => asDate(args[0]).getMinutes(),
  second: (args) => asDate(args[0]).getSeconds(),
  timestamp: (args) => Math.floor(asDate(args[0]).getTime() / 1000),
  dateBetween: (args) => {
    const a = asDate(args[0]).getTime();
    const b = asDate(args[1]).getTime();
    return Math.abs(Math.round((a - b) / 86400000));
  },
  substring: (args) => {
    const s = stringify(args[0]);
    const start = Math.max(0, Math.floor(toNumber(args[1])));
    if (args[2] === undefined || args[2] === null) return s.slice(start);
    return s.slice(start, Math.floor(toNumber(args[2])));
  },
  slice: (args) => {
    const v = args[0];
    const start = Math.floor(toNumber(args[1]));
    const end =
      args[2] === undefined || args[2] === null
        ? undefined
        : Math.floor(toNumber(args[2]));
    if (typeof v === 'string' || Array.isArray(v)) return v.slice(start, end);
    return v ?? null;
  },
  lower: (args) => stringify(args[0]).toLowerCase(),
  upper: (args) => stringify(args[0]).toUpperCase(),
  trim: (args) => stringify(args[0]).trim(),
  replace: (args) =>
    stringify(args[0]).split(stringify(args[1])).join(stringify(args[2])),
  split: (args) => stringify(args[0]).split(stringify(args[1] ?? '')),
  join: (args) => {
    const sep = args[1] ? stringify(args[1]) : ', ';
    const v = args[0];
    return Array.isArray(v) ? v.map(stringify).join(sep) : stringify(v);
  },
  at: (args) => {
    const v = args[0];
    const idx = Math.floor(toNumber(args[1]));
    if (typeof v === 'string' || Array.isArray(v)) {
      const resolved = idx < 0 ? v.length + idx : idx;
      return v[resolved] ?? null;
    }
    return null;
  },
  contains: (args) => {
    const hay = args[0];
    const needle = args[1];
    if (typeof hay === 'string') return hay.includes(stringify(needle));
    if (Array.isArray(hay)) {
      return hay.some((item) => stringify(item) === stringify(needle));
    }
    return false;
  },
  includes: (args: FormulaValue[]) => FUNCTIONS.contains(args),
  startsWith: (args) => stringify(args[0]).startsWith(stringify(args[1])),
  endsWith: (args) => stringify(args[0]).endsWith(stringify(args[1])),
  abs: (args) => Math.abs(toNumber(args[0])),
  ceil: (args) => Math.ceil(toNumber(args[0])),
  floor: (args) => Math.floor(toNumber(args[0])),
  round: (args) => {
    const digits = args[1] === undefined ? 0 : Math.floor(toNumber(args[1]));
    const factor = Math.pow(10, digits);
    return Math.round(toNumber(args[0]) * factor) / factor;
  },
  min: (args) => Math.min(...args.map(toNumber)),
  max: (args) => Math.max(...args.map(toNumber)),
  sum: (args) => args.reduce<number>((acc, v) => acc + toNumber(v), 0),
  formatNumber: (args) => {
    const digits = args[1] === undefined ? undefined : Math.floor(toNumber(args[1]));
    return toNumber(args[0]).toLocaleString([], {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  },
  toString: (args: FormulaValue[]) => stringify(args[0]),
  string: (args) => stringify(args[0]),
  number: (args) => toNumber(args[0]),
  style: (args) => args[0] ?? null,
  repeat: (args) =>
    stringify(args[0]).repeat(Math.max(0, Math.floor(toNumber(args[1])))),
};

/* ---------------- Parser / evaluator ---------------- */

class Parser {
  private pos = 0;
  private tokens: Token[];
  private resolve: Resolver;
  constructor(tokens: Token[], resolve: Resolver) {
    this.tokens = tokens;
    this.resolve = resolve;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    return this.tokens[this.pos++];
  }

  private expect(kind: TokenKind, value?: string): Token {
    const token = this.next();
    if (!token || token.kind !== kind || (value !== undefined && token.value !== value)) {
      throw new FormulaError(
        `Expected ${value || kind} but found ${token ? `"${token.value}"` : 'end of formula'}`
      );
    }
    return token;
  }

  parse(): FormulaValue {
    if (this.tokens.length === 0) {
      throw new FormulaError('Empty formula');
    }
    const value = this.parseOr();
    if (this.pos < this.tokens.length) {
      throw new FormulaError(`Unexpected token "${this.peek()?.value}"`);
    }
    return value;
  }

  private parseOr(): FormulaValue {
    let left = this.parseAnd();
    while (this.peek()?.kind === 'op' && this.peek()?.value === '||') {
      this.next();
      const right = this.parseAnd();
      left = truthy(left) || truthy(right);
    }
    return left;
  }

  private parseAnd(): FormulaValue {
    let left = this.parseEquality();
    while (this.peek()?.kind === 'op' && this.peek()?.value === '&&') {
      this.next();
      const right = this.parseEquality();
      left = truthy(left) && truthy(right);
    }
    return left;
  }

  private parseEquality(): FormulaValue {
    let left = this.parseComparison();
    while (
      this.peek()?.kind === 'op' &&
      (this.peek()?.value === '==' || this.peek()?.value === '!=')
    ) {
      const op = this.next()!.value;
      const right = this.parseComparison();
      const cmp = compareValues(left, right);
      const equal =
        cmp === 0 &&
        !(left === null && right !== null) &&
        !(right === null && left !== null);
      left = op === '==' ? equal : !equal;
    }
    return left;
  }

  private parseComparison(): FormulaValue {
    let left = this.parseAdditive();
    while (
      this.peek()?.kind === 'op' &&
      ['>', '<', '>=', '<='].includes(this.peek()?.value || '')
    ) {
      const op = this.next()!.value;
      const right = this.parseAdditive();
      const cmp = compareValues(left, right) ?? 0;
      if (op === '>') left = cmp > 0;
      else if (op === '<') left = cmp < 0;
      else if (op === '>=') left = cmp >= 0;
      else left = cmp <= 0;
    }
    return left;
  }

  private parseAdditive(): FormulaValue {
    let left = this.parseMultiplicative();
    while (
      this.peek()?.kind === 'op' &&
      (this.peek()?.value === '+' || this.peek()?.value === '-')
    ) {
      const op = this.next()!.value;
      const right = this.parseMultiplicative();
      if (op === '+' && (typeof left === 'string' || typeof right === 'string')) {
        left = stringify(left) + stringify(right);
      } else {
        left =
          op === '+' ? toNumber(left) + toNumber(right) : toNumber(left) - toNumber(right);
      }
    }
    return left;
  }

  private parseMultiplicative(): FormulaValue {
    let left = this.parseUnary();
    while (
      this.peek()?.kind === 'op' &&
      ['*', '/', '%'].includes(this.peek()?.value || '')
    ) {
      const op = this.next()!.value;
      const right = this.parseUnary();
      const a = toNumber(left);
      const b = toNumber(right);
      if ((op === '/' || op === '%') && b === 0) {
        throw new FormulaError('Division by zero');
      }
      left = op === '*' ? a * b : op === '/' ? a / b : a % b;
    }
    return left;
  }

  private parseUnary(): FormulaValue {
    const token = this.peek();
    if (token?.kind === 'op' && token.value === '!') {
      this.next();
      return !truthy(this.parseUnary());
    }
    if (token?.kind === 'op' && token.value === '-') {
      this.next();
      return -toNumber(this.parseUnary());
    }
    if (token?.kind === 'op' && token.value === '+') {
      this.next();
      return toNumber(this.parseUnary());
    }
    return this.parsePostfix();
  }

  private parsePostfix(): FormulaValue {
    let value = this.parsePrimary();
    while (this.peek()?.kind === 'dot') {
      this.next();
      const member = this.next();
      if (!member || member.kind !== 'ident') {
        throw new FormulaError('Expected a method name after "."');
      }
      if (this.peek()?.kind === 'lparen') {
        const args = this.parseArguments();
        value = this.applyMethod(value, member.value, args);
      } else if (member.value === 'length') {
        value =
          typeof value === 'string' || Array.isArray(value)
            ? value.length
            : stringify(value).length;
      } else {
        throw new FormulaError(`Unknown property ".${member.value}"`);
      }
    }
    return value;
  }

  private applyMethod(
    target: FormulaValue,
    method: string,
    args: FormulaValue[]
  ): FormulaValue {
    switch (method) {
      case 'split':
        return stringify(target).split(stringify(args[0] ?? ''));
      case 'at':
        return FUNCTIONS.at([target, ...args]);
      case 'join':
        return Array.isArray(target)
          ? target.map(stringify).join(args[0] ? stringify(args[0]) : ', ')
          : stringify(target);
      case 'slice':
        return FUNCTIONS.slice([target, ...args]);
      case 'substring':
        return FUNCTIONS.substring([target, ...args]);
      case 'length':
        return typeof target === 'string' || Array.isArray(target)
          ? target.length
          : stringify(target).length;
      case 'style':
        return target;
      case 'lower':
        return stringify(target).toLowerCase();
      case 'upper':
        return stringify(target).toUpperCase();
      case 'trim':
        return stringify(target).trim();
      case 'contains':
        return FUNCTIONS.contains([target, ...args]);
      default:
        throw new FormulaError(`Unknown method ".${method}()"`);
    }
  }

  private parseArguments(): FormulaValue[] {
    this.expect('lparen');
    const args: FormulaValue[] = [];
    if (this.peek()?.kind === 'rparen') {
      this.next();
      return args;
    }
    for (;;) {
      args.push(this.parseOr());
      if (this.peek()?.kind === 'comma') {
        this.next();
        continue;
      }
      break;
    }
    this.expect('rparen');
    return args;
  }

  private parsePrimary(): FormulaValue {
    const token = this.next();
    if (!token) throw new FormulaError('Unexpected end of formula');

    if (token.kind === 'number') {
      const n = Number(token.value);
      if (Number.isNaN(n)) throw new FormulaError(`Invalid number "${token.value}"`);
      return n;
    }
    if (token.kind === 'string') return token.value;
    if (token.kind === 'lparen') {
      const value = this.parseOr();
      this.expect('rparen');
      return value;
    }
    if (token.kind === 'ident') {
      const name = token.value;
      if (name === 'true') return true;
      if (name === 'false') return false;
      if (name === 'null') return null;

      if (this.peek()?.kind === 'lparen') {
        if (name === 'prop') {
          this.next(); // consume '('
          const propToken = this.next();
          if (!propToken || propToken.kind !== 'string') {
            throw new FormulaError('prop() expects a property name string');
          }
          this.expect('rparen');
          return this.resolve(propToken.value);
        }
        const args = this.parseArguments();
        const fn = FUNCTIONS[name];
        if (!fn) throw new FormulaError(`Unknown function "${name}()"`);
        return fn(args);
      }

      // Bare identifier = property reference.
      return this.resolve(name);
    }
    throw new FormulaError(`Unexpected token "${token.value}"`);
  }
}

/* ---------------- Public API ---------------- */

export function evaluateFormula(
  expression: string,
  resolveProperty: Resolver
): FormulaEvaluation {
  const trimmed = (expression || '').trim();
  if (!trimmed) {
    return { value: null, type: 'unknown' };
  }
  try {
    const tokens = tokenize(trimmed);
    const parser = new Parser(tokens, resolveProperty);
    const value = parser.parse();
    return { value, type: typeOf(value) };
  } catch (error) {
    return {
      value: null,
      type: 'unknown',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function formatFormulaResult(result: FormulaEvaluation): string {
  if (result.error) return '';
  const { value } = result;
  if (value === null) return '';
  if (value instanceof Date) {
    return formatDateValue(value, 'MMM D, YYYY');
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(stringify).join(', ');
  return stringify(value);
}

export const FORMULA_BUILTINS: Array<{ name: string; signature: string }> = [
  { name: 'prop', signature: 'prop("Property")' },
  { name: 'if', signature: 'if(condition, then, else)' },
  { name: 'empty', signature: 'empty(value)' },
  { name: 'length', signature: 'length(value)' },
  { name: 'concat', signature: 'concat(a, b, ...)' },
  { name: 'and', signature: 'and(a, b, ...)' },
  { name: 'or', signature: 'or(a, b, ...)' },
  { name: 'not', signature: 'not(value)' },
  { name: 'now', signature: 'now()' },
  { name: 'today', signature: 'today()' },
  { name: 'dateAdd', signature: 'dateAdd(date, n, unit)' },
  { name: 'dateSubtract', signature: 'dateSubtract(date, n, unit)' },
  { name: 'formatDate', signature: 'formatDate(date, pattern)' },
  { name: 'year', signature: 'year(date)' },
  { name: 'month', signature: 'month(date)' },
  { name: 'day', signature: 'day(date)' },
  { name: 'substring', signature: 'substring(text, start, end)' },
  { name: 'split', signature: 'split(text, separator)' },
  { name: 'join', signature: 'join(list, separator)' },
  { name: 'at', signature: 'at(list, index)' },
  { name: 'lower', signature: 'lower(text)' },
  { name: 'upper', signature: 'upper(text)' },
  { name: 'contains', signature: 'contains(list, value)' },
  { name: 'startsWith', signature: 'startsWith(text, prefix)' },
  { name: 'endsWith', signature: 'endsWith(text, suffix)' },
  { name: 'abs', signature: 'abs(number)' },
  { name: 'ceil', signature: 'ceil(number)' },
  { name: 'floor', signature: 'floor(number)' },
  { name: 'round', signature: 'round(number, digits)' },
  { name: 'min', signature: 'min(a, b, ...)' },
  { name: 'max', signature: 'max(a, b, ...)' },
  { name: 'sum', signature: 'sum(a, b, ...)' },
  { name: 'formatNumber', signature: 'formatNumber(number, digits)' },
  { name: 'replace', signature: 'replace(text, old, new)' },
  { name: 'trim', signature: 'trim(text)' },
];
