// ==UserScript==
// @name         publicjobs.ch search link
// @namespace    https://github.com/marcchehab/userscripts
// @version      1.1.0
// @description  https://publicjobs.ch/jobs#q=<term>&cat=<id>[,<id>…] fills search + categories
// @match        https://publicjobs.ch/*
// @match        https://www.publicjobs.ch/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/marcchehab/userscripts/main/publicjobs-search.user.js
// @downloadURL  https://raw.githubusercontent.com/marcchehab/userscripts/main/publicjobs-search.user.js
// ==/UserScript==

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const count = () => document.body.innerText.match(/(\d+) Jobs, die/)?.[1]
  ?? document.body.innerText.match(/(\d+) offene Jobs/)?.[1];
const visible = (sel) => [...document.querySelectorAll(sel)].find((e) => e.offsetParent);
const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;

async function run() {
  const p = new URLSearchParams(location.hash.slice(1));
  const q = p.get('q');
  // z.B. cat=664 (Sek II) oder cat=664,670 (Sek II + Fachlehrperson)
  const cats = (p.get('cat') || '').split(',').map((c) => c.trim()).filter(Boolean);
  if ((!q && !cats.length) || !location.pathname.startsWith('/jobs')) return;

  let before;
  for (let i = 0; i < 50 && !before; i++) {
    before = count();
    if (!before) await sleep(200);
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    // Formular funktioniert nur mit offenem Such-Drawer
    let input = visible('form input[name=search]');
    if (!input) {
      document.querySelector('button[aria-label="toggle search"]')?.click();
      await sleep(800);
      input = visible('form input[name=search]');
    }
    if (!input) { await sleep(1000); continue; }
    const form = input.form;

    // 1. Suchbegriff setzen (noch nicht absenden)
    if (q) {
      setValue.call(input, q);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(300);
    }

    // 2. Kategorien anklicken – löst die Suche mit Begriff aus
    const has = (c) => form.querySelector('input[name=jobCategory]')?.value.split(',').includes(c);
    const todo = cats.filter((c) => !has(c));
    if (todo.length) {
      form.querySelector('.job-category-field .form-field__field-arrow')?.click();
      await sleep(600);
      for (const c of todo) {
        if (!form.querySelector(`li[data-value="${c}"] button`)) {
          // Elterngruppe aufklappen
          for (const g of form.querySelectorAll('li[role=group] > button[aria-expanded=false]')) {
            g.click();
            await sleep(300);
            if (form.querySelector(`li[data-value="${c}"] button`)) break;
          }
        }
        form.querySelector(`li[data-value="${c}"] button`)?.click();
        await sleep(800);
      }
      form.querySelector('.job-category-field .form-field__field-arrow[aria-expanded=true]')?.click();
    } else if (q && !cats.length) {
      form.requestSubmit();
    }

    await sleep(2000);
    if (count() && count() !== before) {
      if (visible('form input[name=search]')) {
        document.querySelector('button[aria-label="toggle search"]')?.click();
      }
      return;
    }
  }
}

run();
window.addEventListener('hashchange', run);
