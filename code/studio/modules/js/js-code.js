// modules/js/js-code.js
// ─────────────────────────────────────────────────────────────
// JavaScript as text, both ways. The parser is acorn (loaded in
// index.html), the one many real tools use.
//
//   JSCode.lint(code)     → syntax errors (with where they are) and
//                           warnings: == for ===, = inside if (…),
//                           var, a name used but never made …
//   JSCode.toBlocks(code) → Blockly JSON for the JS blocks. Each
//                           statement becomes its block where one
//                           exists; what has none becomes a raw JS
//                           block holding the exact text, so nothing
//                           is lost and the code still runs the same.
//
// Brackets typed in the code are kept (a ( ) block), so a + b * c and
// (a + b) * c come back out as they went in.
// ─────────────────────────────────────────────────────────────
(function () {
  if (typeof Blockly === 'undefined') return;

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'js_raw',
      message0: 'code %1',
      args0: [{ type: 'field_input', name: 'CODE', text: 'console.log("hi");' }],
      previousStatement: null,
      nextStatement: null,
      colour: '#607D8B',
      tooltip: 'JavaScript you type yourself, run exactly as written'
    },
    {
      type: 'js_expr_raw',
      message0: '%1',
      args0: [{ type: 'field_input', name: 'CODE', text: 'x * 2' }],
      output: null,
      colour: '#607D8B',
      tooltip: 'Any value or expression, typed'
    },
    {
      type: 'js_group',
      message0: '( %1 )',
      args0: [{ type: 'input_value', name: 'VALUE' }],
      inputsInline: true,
      output: null,
      colour: '#1565C0',
      tooltip: 'Brackets: work this out first'
    }
  ]);

  const acornReady = () => typeof window.acorn !== 'undefined';
  const OPTIONS = { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, locations: true };

  function parse(code, extra = {}) {
    if (!acornReady()) throw new Error('The JavaScript reader is still loading');
    return window.acorn.parse(code, { ...OPTIONS, ...extra });
  }

  /* ── walking the tree ──────────────────────────────────── */
  function walk(node, visit, parent = null) {
    if (!node || typeof node.type !== 'string') return;
    if (visit(node, parent) === false) return;
    for (const key in node) {
      if (key === 'loc' || key === 'start' || key === 'end') continue;
      const v = node[key];
      if (Array.isArray(v)) v.forEach(c => walk(c, visit, node));
      else if (v && typeof v.type === 'string') walk(v, visit, node);
    }
  }

  /* names the page and the browser give a script for free */
  const GLOBALS = new Set(('window document console Math JSON Object Array String Number Boolean Date RegExp Map Set ' +
    'WeakMap WeakSet Promise Symbol Error TypeError parseInt parseFloat isNaN isFinite setTimeout setInterval ' +
    'clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame alert confirm prompt fetch localStorage ' +
    'sessionStorage navigator location history screen event undefined NaN Infinity globalThis Intl URL ' +
    'URLSearchParams FormData Image Audio Event CustomEvent KeyboardEvent MouseEvent structuredClone ' +
    'performance crypto getComputedStyle innerWidth innerHeight scrollX scrollY devicePixelRatio ' +
    'Phaser THREE BABYLON BigInt Reflect Proxy queueMicrotask atob btoa encodeURIComponent decodeURIComponent ' +
    'arguments this self').split(' '));

  function lint(code, offset = 0) {
    const out = [];
    if (!acornReady()) return out;
    let ast;
    try {
      ast = parse(code);
    } catch (e) {
      const at = typeof e.pos === 'number' ? e.pos : 0;
      const msg = String(e.message || e).replace(/\s*\(\d+:\d+\)$/, '');
      out.push({ from: at + offset, to: Math.min(code.length, at + 1) + offset, severity: 'error', message: friendly(msg, code, at) });
      return out;
    }
    const warn = (n, message, severity = 'warning') => out.push({ from: n.start + offset, to: n.end + offset, severity, message });

    /* every name made anywhere (a simple, generous scope: enough to catch typos) */
    const made = new Set();
    walk(ast, n => {
      if (n.type === 'VariableDeclarator') walk(n.id, m => { if (m.type === 'Identifier') made.add(m.name); });
      if ((n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ClassDeclaration') && n.id) made.add(n.id.name);
      if (/Function/.test(n.type)) n.params.forEach(p => walk(p, m => { if (m.type === 'Identifier') made.add(m.name); }));
      if (n.type === 'CatchClause' && n.param) walk(n.param, m => { if (m.type === 'Identifier') made.add(m.name); });
      if (n.type === 'ImportSpecifier' || n.type === 'ImportDefaultSpecifier') made.add(n.local.name);
    });
    const pageIds = (window.HTMLChecks && typeof workspaceHtml !== 'undefined' && workspaceHtml) ? HTMLChecks.idsIn(workspaceHtml) : [];
    pageIds.forEach(id => made.add(id));   // an element's id is a global name too

    walk(ast, (n, parent) => {
      if (n.type === 'BinaryExpression' && (n.operator === '==' || n.operator === '!=') &&
          !(n.right.type === 'Literal' && n.right.value === null))
        warn(n, `Use ${n.operator}= instead of ${n.operator}: it checks the type too, so "5" ${n.operator} 5 surprises nobody.`);
      if ((n.type === 'IfStatement' || n.type === 'WhileStatement') && n.test.type === 'AssignmentExpression')
        warn(n.test, 'This = sets a value. To compare, use ===.', 'error');
      if (n.type === 'VariableDeclaration' && n.kind === 'var')
        out.push({ from: n.start + offset, to: n.start + 3 + offset, severity: 'info', message: 'let or const are safer than var: they stay inside their { }.' });
      if (n.type === 'Identifier' && !made.has(n.name) && !GLOBALS.has(n.name) && isRead(n, parent))
        warn(n, `"${n.name}" is used but never made. A typo, or a missing let / const?`);
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed &&
          n.callee.property.name === 'getElementById' && n.arguments[0] && n.arguments[0].type === 'Literal' &&
          pageIds.length && !pageIds.includes(n.arguments[0].value))
        warn(n.arguments[0], `No element on the page has id = "${n.arguments[0].value}", so this gives null.`);
    });
    return out;
  }

  /* is this identifier a name being read (not a property name or a new name)? */
  function isRead(n, parent) {
    if (!parent) return true;
    if ((parent.type === 'MemberExpression') && parent.property === n && !parent.computed) return false;
    if (parent.type === 'Property' && parent.key === n && !parent.computed) return parent.shorthand;
    if (parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') return false;
    if (parent.type === 'VariableDeclarator' && parent.id === n) return false;
    if (/Function|Class/.test(parent.type) && (parent.id === n || (parent.params || []).includes(n))) return false;
    if (parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement') return false;
    if (parent.type === 'CatchClause') return false;
    if (parent.type === 'AssignmentPattern' && parent.left === n) return false;
    if (parent.type === 'ArrayPattern' || parent.type === 'RestElement') return false;
    return true;
  }

  function friendly(msg, code, at) {
    if (/Unexpected token/.test(msg)) {
      const ch = code[at];
      if (ch === undefined) return 'The code stops too soon: a } or ) is missing at the end.';
      return `"${ch}" is not expected here. Check the line before for a missing ) } , or quote.`;
    }
    if (/Unterminated string/.test(msg)) return 'This text is never closed: end it with the same quote it started with.';
    if (/Unterminated template/.test(msg)) return 'This `template text` is never closed: end it with a backtick.';
    if (/Unterminated comment/.test(msg)) return 'This comment is never closed: end it with */';
    if (/has already been declared/.test(msg)) return msg.replace("Identifier '", 'The name "').replace("' has", '" has') + ': use a new name, or drop the let/const.';
    if (/Unexpected keyword/.test(msg)) return msg + '. A reserved word cannot be used as a name.';
    return msg;
  }

  /* ── code → blocks ─────────────────────────────────────── */
  let SRC = '';
  const text = n => SRC.slice(n.start, n.end);
  /* the exact text of a statement, its later lines moved back to its own indent */
  const rawText = n => {
    const t = text(n), col = n.loc ? n.loc.start.column : 0;
    const strip = new RegExp(`^[ \\t]{0,${col}}`);
    return t.split('\n').map((l, i) => i ? l.replace(strip, '') : l).join('\n');
  };
  const raw = n => ({ type: 'js_raw', fields: { CODE: rawText(n) } });
  const rawExpr = n => ({ type: 'js_expr_raw', fields: { CODE: text(n) } });
  const V = b => ({ block: b });
  const isStr = n => n && n.type === 'Literal' && typeof n.value === 'string';
  const isNum = n => n && ((n.type === 'Literal' && typeof n.value === 'number') ||
    (n.type === 'UnaryExpression' && n.operator === '-' && n.argument.type === 'Literal' && typeof n.argument.value === 'number'));
  const numOf = n => n.type === 'Literal' ? n.value : -n.argument.value;
  const isId = (n, name) => n && n.type === 'Identifier' && (name === undefined || n.name === name);
  const member = (n, obj, prop) => n && n.type === 'MemberExpression' && !n.computed &&
    (obj === undefined || isId(n.object, obj)) && (prop === undefined || n.property.name === prop);
  const escapeInner = s => JSON.stringify(s).slice(1, -1);

  const DOM_GET = ['getElementById', 'querySelector', 'querySelectorAll'];
  const DOM_PROPS_GET = ['innerHTML', 'textContent', 'value', 'src', 'href', 'className', 'id', 'checked'];
  const DOM_PROPS_SET = ['innerHTML', 'textContent', 'value', 'src', 'href', 'className', 'id', 'placeholder', 'disabled'];
  const MATH_1 = ['abs', 'ceil', 'floor', 'round', 'sqrt', 'cbrt', 'log', 'log2', 'log10', 'sign', 'trunc'];
  const MATH_2 = ['max', 'min', 'pow'];
  const MATH_C = ['PI', 'E', 'SQRT2', 'LN2', 'LN10'];
  const COMPARE = ['===', '!==', '==', '!=', '>', '>=', '<', '<='];
  const ARITH = ['+', '-', '*', '/', '%', '**'];
  const COMPOUND = ['+=', '-=', '*=', '/=', '**=', '%='];
  const EVENTS = ['click', 'dblclick', 'mouseover', 'mouseout', 'mousemove', 'keydown', 'keyup', 'keypress', 'submit',
    'change', 'input', 'focus', 'blur', 'load', 'scroll', 'resize'];
  const STR_0 = ['toUpperCase', 'toLowerCase', 'trim', 'trimStart', 'trimEnd'];

  function expr(n) {
    if (!n) return { type: 'js_nullish', fields: { VAL: 'undefined' } };
    switch (n.type) {
      case 'Literal':
        if (typeof n.value === 'string') return { type: 'js_string', fields: { TEXT: escapeInner(n.value) } };
        if (typeof n.value === 'number') return { type: 'js_number', fields: { NUM: n.value } };
        if (typeof n.value === 'boolean') return { type: 'js_bool', fields: { BOOL: String(n.value) } };
        if (n.value === null && n.raw === 'null') return { type: 'js_nullish', fields: { VAL: 'null' } };
        return rawExpr(n);
      case 'Identifier':
        if (n.name === 'undefined' || n.name === 'NaN') return { type: 'js_nullish', fields: { VAL: n.name } };
        return { type: 'js_var_ref', fields: { NAME: n.name } };
      case 'TemplateLiteral':
        return { type: 'js_template_literal', fields: { TEXT: text(n).slice(1, -1) } };
      case 'ParenthesizedExpression':
        return { type: 'js_group', inputs: { VALUE: V(expr(n.expression)) } };
      case 'UnaryExpression':
        if (isNum(n)) return { type: 'js_number', fields: { NUM: numOf(n) } };
        if (n.operator === '!') return { type: 'js_not', inputs: { VALUE: V(expr(n.argument)) } };
        if (n.operator === 'typeof') return { type: 'js_typeof', inputs: { VALUE: V(expr(n.argument)) } };
        return rawExpr(n);
      case 'BinaryExpression':
        if (COMPARE.includes(n.operator)) return { type: 'js_compare', fields: { OP: n.operator }, inputs: { LEFT: V(expr(n.left)), RIGHT: V(expr(n.right)) } };
        if (ARITH.includes(n.operator)) return { type: 'js_math_op', fields: { OP: n.operator }, inputs: { LEFT: V(expr(n.left)), RIGHT: V(expr(n.right)) } };
        return rawExpr(n);
      case 'LogicalExpression':
        return { type: 'js_logic', fields: { OP: n.operator }, inputs: { LEFT: V(expr(n.left)), RIGHT: V(expr(n.right)) } };
      case 'ConditionalExpression':
        return { type: 'js_ternary', inputs: { CONDITION: V(expr(n.test)), IF_TRUE: V(expr(n.consequent)), IF_FALSE: V(expr(n.alternate)) } };
      case 'ArrayExpression':
        return { type: 'js_array_literal', fields: { ITEMS: SRC.slice(n.start + 1, n.end - 1).trim() } };
      case 'ObjectExpression':
        if (!n.properties.length) return { type: 'js_object_literal', fields: { PAIRS: '' } };
        return n.properties.length === 1 && n.properties[0].type === 'SpreadElement'
          ? { type: 'js_spread_object', inputs: { OBJ: V(expr(n.properties[0].argument)) } }
          : { type: 'js_object_literal', fields: { PAIRS: SRC.slice(n.start + 1, n.end - 1).trim() } };
      case 'MemberExpression': return memberExpr(n);
      case 'CallExpression': return callExpr(n);
      default:
        return rawExpr(n);
    }
  }

  function memberExpr(n) {
    if (member(n, 'event', 'target')) return { type: 'js_event_target' };
    if (member(n, 'Math') && MATH_C.includes(n.property.name)) return { type: 'js_math_const', fields: { CONST: n.property.name } };
    if (n.computed) {
      if (n.property.type === 'Literal' && Number.isInteger(n.property.value) && n.property.value >= 0)
        return { type: 'js_array_get', fields: { INDEX: n.property.value }, inputs: { ARR: V(expr(n.object)) } };
      return { type: 'js_object_get_bracket', inputs: { OBJ: V(expr(n.object)), KEY: V(expr(n.property)) } };
    }
    if (n.optional || n.property.type !== 'Identifier') return rawExpr(n);
    const p = n.property.name;
    if (p === 'length') return { type: 'js_array_length', inputs: { ARR: V(expr(n.object)) } };
    if (DOM_PROPS_GET.includes(p)) return { type: 'js_dom_get_prop', fields: { PROP: p }, inputs: { ELEM: V(expr(n.object)) } };
    return { type: 'js_object_get', fields: { KEY: p }, inputs: { OBJ: V(expr(n.object)) } };
  }

  function callExpr(n) {
    const c = n.callee, a = n.arguments;
    const one = a.length === 1, none = a.length === 0;
    if (a.some(x => x.type === 'SpreadElement') || n.optional) return genericCall(n);
    if (isId(c)) {
      if (c.name === 'confirm' && one) return { type: 'js_confirm', inputs: { VALUE: V(expr(a[0])) } };
      if (c.name === 'prompt' && one) return { type: 'js_prompt', inputs: { VALUE: V(expr(a[0])) } };
      if (c.name === 'parseFloat' && one) return { type: 'js_parse_float', inputs: { VALUE: V(expr(a[0])) } };
      if (c.name === 'parseInt' && a.length === 2 && isNum(a[1])) return { type: 'js_parse_int', fields: { RADIX: numOf(a[1]) }, inputs: { VALUE: V(expr(a[0])) } };
      return genericCall(n);
    }
    if (c.type !== 'MemberExpression' || c.computed) return genericCall(n);
    const obj = c.object, m = c.property.name;
    if (isId(obj, 'document')) {
      if (DOM_GET.includes(m) && one && isStr(a[0]) && !/"/.test(a[0].value)) return { type: 'js_dom_get', fields: { METHOD: m, SELECTOR: a[0].value } };
      if (m === 'createElement' && one && isStr(a[0])) return { type: 'js_create_element', fields: { TAG: a[0].value } };
    }
    if (isId(obj, 'Math')) {
      if (m === 'random' && none) return { type: 'js_math_random' };
      if (MATH_1.includes(m) && one) return { type: 'js_math_single', fields: { METHOD: m }, inputs: { VALUE: V(expr(a[0])) } };
      if (MATH_2.includes(m) && a.length === 2) return { type: 'js_math_double', fields: { METHOD: m }, inputs: { A: V(expr(a[0])), B: V(expr(a[1])) } };
    }
    if (isId(obj, 'JSON') && one && (m === 'stringify' || m === 'parse')) return { type: 'js_json_' + m, inputs: { VALUE: V(expr(a[0])) } };
    if (isId(obj, 'Object')) {
      if (['keys', 'values', 'entries'].includes(m) && one) return { type: 'js_object_' + m, inputs: { OBJ: V(expr(a[0])) } };
      if (m === 'assign' && a.length === 2) return { type: 'js_object_assign', inputs: { TARGET: V(expr(a[0])), SOURCE: V(expr(a[1])) } };
    }
    const on = V(expr(obj));
    if (m === 'getAttribute' && one && isStr(a[0])) return { type: 'js_get_attr', fields: { ATTR: a[0].value }, inputs: { ELEM: on } };
    if (m === 'pop' && none) return { type: 'js_array_pop', inputs: { ARR: on } };
    if (m === 'shift' && none) return { type: 'js_array_shift', inputs: { ARR: on } };
    if (m === 'includes' && one) return { type: 'js_array_includes', inputs: { ARR: on, ITEM: V(expr(a[0])) } };
    if (m === 'indexOf' && one) return { type: 'js_array_index_of', inputs: { ARR: on, ITEM: V(expr(a[0])) } };
    if (m === 'join' && one) return { type: 'js_array_join', inputs: { ARR: on, SEP: V(expr(a[0])) } };
    if (m === 'concat' && one) return { type: 'js_array_concat', inputs: { ARR1: on, ARR2: V(expr(a[0])) } };
    if (m === 'split' && one) return { type: 'js_str_split', inputs: { STR: on, SEP: V(expr(a[0])) } };
    if (m === 'replace' && a.length === 2) return { type: 'js_str_replace', inputs: { STR: on, FROM: V(expr(a[0])), TO: V(expr(a[1])) } };
    if (m === 'replaceAll' && a.length === 2) return { type: 'js_str_replace_all', inputs: { STR: on, FROM: V(expr(a[0])), TO: V(expr(a[1])) } };
    if ((m === 'startsWith' || m === 'endsWith') && one) return { type: 'js_str_starts_ends', fields: { METHOD: m }, inputs: { STR: on, SEARCH: V(expr(a[0])) } };
    if (STR_0.includes(m) && none) return { type: 'js_str_method_0', fields: { METHOD: m }, inputs: { STR: on } };
    if (m === 'charAt' && one && isNum(a[0])) return { type: 'js_str_char_at', fields: { INDEX: numOf(a[0]) }, inputs: { STR: on } };
    if (m === 'repeat' && one && isNum(a[0])) return { type: 'js_str_repeat', fields: { TIMES: numOf(a[0]) }, inputs: { STR: on } };
    if (m === 'slice' && a.length === 2 && isNum(a[0]) && isNum(a[1])) return { type: 'js_str_slice', fields: { START: numOf(a[0]), END: numOf(a[1]) }, inputs: { STR: on } };
    if ((m === 'padStart' || m === 'padEnd') && a.length === 2 && isNum(a[0]) && isStr(a[1]) && !/"/.test(a[1].value))
      return { type: 'js_str_pad', fields: { METHOD: m, LEN: numOf(a[0]), FILL: a[1].value }, inputs: { STR: on } };
    return genericCall(n);
  }

  const genericCall = n => ({ type: 'js_call_expr', fields: { NAME: text(n.callee), ARGS: n.arguments.map(text).join(', ') } });

  /* a function's body as statements (an arrow's single value becomes a return) */
  function bodyOf(fn) {
    if (fn.body.type === 'BlockStatement') return statements(fn.body.body, fn.body.start + 1, fn.body.end - 1);
    return { type: 'js_return', inputs: { VALUE: V(expr(fn.body)) } };
  }
  const isFn = n => n && (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression') && !n.async && !n.generator;
  /* a handler named e (or anything) gets "const e = event;" first, so its body still works */
  function handlerBody(fn) {
    const body = bodyOf(fn);
    const p = fn.params[0];
    if (!p || isId(p, 'event')) return body;
    if (!isId(p)) return null;
    const alias = { type: 'js_declare', fields: { KIND: 'const', NAME: p.name }, inputs: { VALUE: V({ type: 'js_var_ref', fields: { NAME: 'event' } }) } };
    if (body) alias.next = { block: body };
    return alias;
  }
  const withBody = (json, name, body) => { if (body) (json.inputs = json.inputs || {})[name] = { block: body }; return json; };

  function statement(n) {
    switch (n.type) {
      case 'VariableDeclaration': {
        if (n.declarations.some(d => d.id.type !== 'Identifier')) return raw(n);
        const list = n.declarations.map(d => {
          if (n.kind === 'const' && isFn(d.init) && d.init.type === 'ArrowFunctionExpression' && d.init.params.every(p => p.type === 'Identifier'))
            return withBody({ type: 'js_arrow_function', fields: { NAME: d.id.name, PARAMS: d.init.params.map(text).join(', ') } }, 'BODY', bodyOf(d.init));
          return { type: 'js_declare', fields: { KIND: n.kind, NAME: d.id.name }, inputs: { VALUE: V(expr(d.init)) } };
        });
        return list;
      }
      case 'FunctionDeclaration':
        if (n.async || n.generator) return raw(n);
        return withBody({ type: 'js_function', fields: { NAME: n.id.name, PARAMS: n.params.map(text).join(', ') } }, 'BODY', bodyOf(n));
      case 'ReturnStatement':
        return n.argument ? { type: 'js_return', inputs: { VALUE: V(expr(n.argument)) } } : raw(n);
      case 'IfStatement': {
        const cond = V(expr(n.test));
        const then = blockOf(n.consequent);
        if (!n.alternate) return withBody({ type: 'js_if', inputs: { CONDITION: cond } }, 'BODY', then);
        const json = withBody({ type: 'js_if_else', inputs: { CONDITION: cond } }, 'DO', then);
        return withBody(json, 'ELSE', blockOf(n.alternate));
      }
      case 'ForStatement': {
        const init = n.init, test = n.test, up = n.update;
        if (init && init.type === 'VariableDeclaration' && init.kind === 'let' && init.declarations.length === 1 &&
            isId(init.declarations[0].id) && isNum(init.declarations[0].init) &&
            test && test.type === 'BinaryExpression' && test.operator === '<' && isId(test.left, init.declarations[0].id.name) && isNum(test.right) &&
            up && up.type === 'UpdateExpression' && up.operator === '++' && isId(up.argument, init.declarations[0].id.name))
          return withBody({ type: 'js_for', fields: { VAR: init.declarations[0].id.name, FROM: numOf(init.declarations[0].init), TO: numOf(test.right) } }, 'BODY', blockOf(n.body));
        return raw(n);
      }
      case 'ForOfStatement':
        if (n.left.type === 'VariableDeclaration' && isId(n.left.declarations[0].id) && n.left.kind === 'const' && !n.await)
          return withBody({ type: 'js_for_of', fields: { ITEM: n.left.declarations[0].id.name }, inputs: { ARRAY: V(expr(n.right)) } }, 'BODY', blockOf(n.body));
        return raw(n);
      case 'WhileStatement':
        return withBody({ type: 'js_while', inputs: { CONDITION: V(expr(n.test)) } }, 'BODY', blockOf(n.body));
      case 'BreakStatement':
      case 'ContinueStatement':
        return n.label ? raw(n) : { type: 'js_break', fields: { TYPE: n.type === 'BreakStatement' ? 'break' : 'continue' } };
      case 'ExpressionStatement': return expressionStatement(n);
      default:
        return raw(n);
    }
  }

  function expressionStatement(s) {
    const n = s.expression;
    if (n.type === 'UpdateExpression' && isId(n.argument)) return { type: 'js_increment', fields: { NAME: n.argument.name, OP: n.operator } };
    if (n.type === 'UnaryExpression' && n.operator === 'delete' && member(n.argument))
      return { type: 'js_object_delete', fields: { KEY: n.argument.property.name }, inputs: { OBJ: V(expr(n.argument.object)) } };
    if (n.type === 'AssignmentExpression') {
      const L = n.left, val = V(expr(n.right));
      if (isId(L)) {
        if (n.operator === '=') return { type: 'js_assign', fields: { NAME: L.name }, inputs: { VALUE: val } };
        if (COMPOUND.includes(n.operator)) return { type: 'js_compound_assign', fields: { NAME: L.name, OP: n.operator }, inputs: { VALUE: val } };
        return raw(s);
      }
      if (n.operator !== '=') return raw(s);
      if (member(L) && member(L.object, undefined, 'style')) return { type: 'js_set_style', fields: { PROP: L.property.name }, inputs: { ELEM: V(expr(L.object.object)), VALUE: val } };
      if (member(L) && DOM_PROPS_SET.includes(L.property.name)) return { type: 'js_dom_set', fields: { PROP: L.property.name }, inputs: { ELEM: V(expr(L.object)), VALUE: val } };
      if (member(L)) return { type: 'js_object_set', fields: { KEY: L.property.name }, inputs: { OBJ: V(expr(L.object)), VALUE: val } };
      if (L.type === 'MemberExpression' && L.computed && L.property.type === 'Literal' && Number.isInteger(L.property.value) && L.property.value >= 0)
        return { type: 'js_array_set', fields: { INDEX: L.property.value }, inputs: { ARR: V(expr(L.object)), VALUE: val } };
      return raw(s);
    }
    if (n.type !== 'CallExpression' || n.optional || n.arguments.some(x => x.type === 'SpreadElement')) return raw(s);
    const c = n.callee, a = n.arguments;
    if (isId(c)) {
      if (c.name === 'alert' && a.length === 1) return { type: 'js_alert', inputs: { VALUE: V(expr(a[0])) } };
      if ((c.name === 'setTimeout' || c.name === 'setInterval') && a.length === 2 && isFn(a[0]) && !a[0].params.length && isNum(a[1]))
        return withBody(c.name === 'setTimeout'
          ? { type: 'js_set_timeout', fields: { DELAY: numOf(a[1]) } }
          : { type: 'js_set_interval', fields: { INTERVAL: numOf(a[1]) } }, 'BODY', bodyOf(a[0]));
      return { type: 'js_call_stmt', fields: { NAME: c.name, ARGS: a.map(text).join(', ') } };
    }
    if (member(c)) {
      const m = c.property.name, on = () => V(expr(c.object));
      if (member(c, 'console', 'log') && a.length === 1) return { type: 'js_console_log', inputs: { VALUE: V(expr(a[0])) } };
      if (isId(c.object, 'event') && !a.length && (m === 'preventDefault' || m === 'stopPropagation'))
        return { type: m === 'preventDefault' ? 'js_prevent_default' : 'js_stop_propagation' };
      if (m === 'addEventListener' && a.length === 2 && isStr(a[0]) && isFn(a[1])) {
        const ev = a[0].value;
        if (isId(c.object, 'window') && ev === 'load' && !a[1].params.length) return withBody({ type: 'js_window_onload' }, 'BODY', bodyOf(a[1]));
        if (isId(c.object, 'document') && ev === 'DOMContentLoaded' && !a[1].params.length) return withBody({ type: 'js_dom_content_loaded' }, 'BODY', bodyOf(a[1]));
        if (EVENTS.includes(ev) && a[1].params.length <= 1) {
          const body = handlerBody(a[1]);
          if (body !== null) return withBody({ type: 'js_add_event_listener', fields: { EVENT: ev }, inputs: { ELEM: on() } }, 'BODY', body);
        }
      }
      if ((m === 'push' || m === 'unshift') && a.length === 1) return { type: 'js_array_' + m, inputs: { ARR: on(), ITEM: V(expr(a[0])) } };
      if (m === 'forEach' && a.length === 1 && isFn(a[0]) && a[0].params.length === 1 && isId(a[0].params[0]))
        return withBody({ type: 'js_array_foreach', fields: { ITEM: a[0].params[0].name }, inputs: { ARR: on() } }, 'BODY', bodyOf(a[0]));
      if (member(c.object, undefined, 'classList') && ['add', 'remove', 'toggle'].includes(m) && a.length === 1 && isStr(a[0]) && !/"/.test(a[0].value))
        return { type: 'js_classlist', fields: { METHOD: m, CLASS: a[0].value }, inputs: { ELEM: V(expr(c.object.object)) } };
      if (m === 'setAttribute' && a.length === 2 && isStr(a[0])) return { type: 'js_set_attr', fields: { ATTR: a[0].value }, inputs: { ELEM: on(), VALUE: V(expr(a[1])) } };
      if (m === 'appendChild' && a.length === 1) return { type: 'js_append_child', inputs: { PARENT: on(), CHILD: V(expr(a[0])) } };
      if (m === 'remove' && !a.length) return { type: 'js_remove_element', inputs: { ELEM: on() } };
      return { type: 'js_call_stmt', fields: { NAME: text(c), ARGS: a.map(text).join(', ') } };
    }
    return raw(s);
  }

  /* the statements of { … } (or one statement) as a chain */
  function blockOf(n) {
    if (n.type === 'BlockStatement') return statements(n.body, n.start + 1, n.end - 1);
    return chain([].concat(statement(n)));
  }

  /* statements in order, with the comments between them kept as raw lines */
  let COMMENTS = [];
  function statements(list, from, to) {
    const out = [];
    let at = from;
    const commentsUpTo = (end) => {
      COMMENTS.filter(c => c.start >= at && c.end <= end && !c.used).forEach(c => {
        c.used = true;
        out.push({ type: 'js_raw', fields: { CODE: c.type === 'Line' ? '//' + c.value : `/*${c.value}*/` } });
      });
    };
    list.forEach(s => {
      commentsUpTo(s.start);
      [].concat(statement(s)).forEach(b => out.push(b));
      at = s.end;
    });
    commentsUpTo(to);
    return chain(out);
  }

  function chain(list) {
    const b = list.filter(Boolean);
    for (let k = b.length - 2; k >= 0; k--) {
      let last = b[k];
      while (last.next) last = last.next.block;
      last.next = { block: b[k + 1] };
    }
    return b[0] || null;
  }

  /* → the first block of the chain (or null). Throws on a syntax error. */
  function toBlocks(code) {
    SRC = String(code || '');
    COMMENTS = [];
    const ast = parse(SRC, { preserveParens: true, onComment: COMMENTS });
    return statements(ast.body, 0, SRC.length);
  }

  window.JSCode = { lint, toBlocks, ready: acornReady };
})();
