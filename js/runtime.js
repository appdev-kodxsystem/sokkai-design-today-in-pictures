/* Sokkai prototype runtime.
   A small standalone renderer for the prototype pages in this repo.
   Templates live in <template id="view">, logic in a Component class with
   state, setState() and renderVals(). Supports {{path}} bindings, <sc-if> and
   <sc-for>, on* event bindings and ref callbacks. Updates are patched into the
   page with morphdom, so only what changed is touched. */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch, cb) {
      const p = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, p);
      schedule(cb);
    }
    forceUpdate(cb) { schedule(cb); }
  }
  window.DCLogic = DCLogic;

  let comp = null, root = null, tpl = null, handlers = [], refs = [], pending = false, cbs = [];

  const exprCache = new Map();
  function compile(src) {
    let f = exprCache.get(src);
    if (!f) {
      try { f = new Function('$s', 'with ($s) { return (' + src + '); }'); }
      catch (e) { f = () => undefined; }
      exprCache.set(src, f);
    }
    return f;
  }
  function ev(src, scope) {
    try { return compile(src.trim())(scope); } catch (e) { return undefined; }
  }
  const ONE = /^\s*\{\{([\s\S]+?)\}\}\s*$/;
  const ANY = /\{\{([\s\S]+?)\}\}/g;
  function interp(str, scope) {
    return str.replace(ANY, (m, e) => { const v = ev(e, scope); return v == null ? '' : String(v); });
  }

  const EVENTS = { click: 'click', change: 'input', input: 'input', keydown: 'keydown', keyup: 'keyup', submit: 'submit', focus: 'focusin', blur: 'focusout' };

  function build(src, scope, out) {
    for (const node of src.childNodes) {
      if (node.nodeType === 3) {
        out.appendChild(document.createTextNode(node.nodeValue.indexOf('{{') < 0 ? node.nodeValue : interp(node.nodeValue, scope)));
        continue;
      }
      if (node.nodeType !== 1) continue;
      const tag = node.localName;
      if (tag === 'sc-if') {
        if (ev((node.getAttribute('value') || '').replace(/^\s*\{\{|\}\}\s*$/g, ''), scope)) build(node, scope, out);
        continue;
      }
      if (tag === 'sc-for') {
        const list = ev((node.getAttribute('list') || '').replace(/^\s*\{\{|\}\}\s*$/g, ''), scope) || [];
        const as = node.getAttribute('as') || 'item';
        Array.from(list).forEach((item, i) => {
          const s = Object.create(scope);
          s[as] = item; s.index = i;
          build(node, s, out);
        });
        continue;
      }
      const el = node.namespaceURI === 'http://www.w3.org/2000/svg'
        ? document.createElementNS(node.namespaceURI, tag)
        : document.createElement(tag);
      for (const a of Array.from(node.attributes)) {
        const name = a.name, val = a.value;
        if (name.startsWith('hint-')) continue;
        const one = val.match(ONE);
        if (name === 'ref') {
          if (one) { const fn = ev(one[1], scope); if (typeof fn === 'function') { refs.push(fn); el.setAttribute('data-ref', refs.length - 1); } }
          continue;
        }
        if (name.startsWith('on') && one) {
          const fn = ev(one[1], scope);
          const type = EVENTS[name.slice(2)] || name.slice(2);
          if (typeof fn === 'function') { handlers.push(fn); el.setAttribute('data-on-' + type, handlers.length - 1); }
          continue;
        }
        if (one) {
          const v = ev(one[1], scope);
          if (v === false || v == null) continue;
          el.setAttribute(name, v === true ? '' : String(v));
          if (name === 'value' && 'value' in el) el.value = String(v);
        } else {
          el.setAttribute(name, val.indexOf('{{') < 0 ? val : interp(val, scope));
        }
      }
      if (tag === 'template') { out.appendChild(el); continue; }
      build(node, scope, el);
      out.appendChild(el);
    }
  }

  function render() {
    pending = false;
    handlers = []; refs = [];
    const vals = comp.renderVals ? (comp.renderVals() || {}) : {};
    const next = document.createElement('div');
    build(tpl.content, vals, next);
    window.morphdom(root, next, {
      childrenOnly: true,
      onBeforeElUpdated(fromEl, toEl) {
        if (fromEl === document.activeElement && (fromEl.tagName === 'INPUT' || fromEl.tagName === 'TEXTAREA')) {
          for (const a of Array.from(toEl.attributes)) if (a.name !== 'value') fromEl.setAttribute(a.name, a.value);
          if (toEl.value !== fromEl.value) fromEl.value = toEl.value;
          return false;
        }
        return true;
      }
    });
    root.querySelectorAll('[data-ref]').forEach(el => { const fn = refs[+el.getAttribute('data-ref')]; if (fn) fn(el); });
    const q = cbs; cbs = [];
    q.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  }
  function schedule(cb) {
    if (cb) cbs.push(cb);
    if (!pending && comp) { pending = true; Promise.resolve().then(render); }
  }

  function dispatch(e) {
    const type = e.type;
    let stopped = false;
    const stop = e.stopPropagation.bind(e);
    e.stopPropagation = () => { stopped = true; stop(); };
    let el = e.target;
    while (el && el !== root.parentNode) {
      if (el.nodeType === 1 && el.hasAttribute('data-on-' + type)) {
        const fn = handlers[+el.getAttribute('data-on-' + type)];
        if (fn) fn(e);
        if (stopped) break;
      }
      el = el.parentNode;
    }
  }

  window.mountPrototype = function (Component, props) {
    tpl = document.getElementById('view');
    root = document.getElementById('app');
    comp = new Component(props || {});
    ['click', 'input', 'keydown', 'keyup', 'submit', 'focusin', 'focusout'].forEach(t => root.addEventListener(t, dispatch));
    render();
    if (comp.componentDidMount) comp.componentDidMount();
    window.addEventListener('pagehide', () => { if (comp.componentWillUnmount) comp.componentWillUnmount(); });
  };
})();
