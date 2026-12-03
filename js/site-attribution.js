/* Scenario IDs belong to the NZMO Roistat project. */
(() => {
  'use strict';
  const section = location.pathname.split('/')[1];
  const scenarios = {potolki: 5, 'suspended-ceiling': 5, 'chistye-pomeshcheniya': 6, cleanmodule: 6, maf: 4};
  const scenario = Object.hasOwn(scenarios, section) ? scenarios[section] : 1;
  const storageKey = 'nzmo-entry-v1';
  const params = new URLSearchParams(location.search);
  let entry, started = false;

  function captureEntry() {
    let referrer = '';
    try { referrer = new URL(document.referrer).hostname; } catch {}
    const external = referrer && referrer !== location.hostname;
    const utm = {};
    for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) {
      if (params.get(key)) utm[key] = params.get(key).slice(0, 300);
    }
    const clicks = {};
    for (const key of ['yclid','gclid','roistat']) {
      if (params.get(key)) clicks[key] = params.get(key).slice(0, 300);
    }
    try { entry = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
    if (!entry || external || Object.keys(utm).length || Object.keys(clicks).length) {
      entry = {landing_page: location.pathname, referrer_host: external ? referrer : '', utm, ...clicks};
      try { sessionStorage.setItem(storageKey, JSON.stringify(entry)); } catch {}
    }
  }

  window.nzmoLeadAttribution = () => {
    const result = {source: 'website', site_section: section || 'home', calltracking_scenario: scenario};
    if (!window.nzmoConsent || !entry) {
      // A submitted form can carry campaign tags already present on its URL.
      const utm = {};
      for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) {
        if (params.get(key)) utm[key] = params.get(key).slice(0, 300);
      }
      return {...result, utm};
    }
    const visit = document.cookie.match(/(?:^|;\s*)roistat_visit=(\d+)(?:;|$)/);
    return {...result, ...entry, roistat_visit: visit ? visit[1] : ''};
  };

  function start() {
    if (started || !window.nzmoConsent) return;
    started = true;
    captureEntry();
    if (!['nzmo.ru','www.nzmo.ru'].includes(location.hostname)) return;
    window.roistatCalltrackingScripts = [scenario];
    window.roistatProjectId = '1e2d013ad27d7da326ce06e2beffaf9c';
    window.roistatHost = 'cloud.roistat.com';
    window.roistatPage = location.href;
    window.roistatReferrer = document.referrer;
    const links = document.querySelectorAll('a[href="tel:+73832349152"]');
    window.onRoistatAllModulesLoaded = () => {
      const syncPhone = () => {
        const raw = String(window.roistat.callTracking?.phone || '');
        const match = raw.replace(/\D/g, '').match(/^[78](\d{3})(\d{3})(\d{2})(\d{2})$/);
        if (!match) return;
        for (const link of links) {
          link.href = 'tel:+7' + match.slice(1).join('');
          link.textContent = '+7 (' + match[1] + ') ' + match[2] + '-' + match[3] + '-' + match[4];
        }
      };
      window.roistat.registerOnCalltrackingPhoneReceivedCallback(syncPhone);
      syncPhone();
    };
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://cloud.roistat.com' + (/(?:^|;\s*)roistat_visit=[^;]+/.test(document.cookie)
      ? '/dist/module.js'
      : '/api/site/1.0/' + window.roistatProjectId + '/init?referrer=' + encodeURIComponent(location.href));
    document.head.append(script);
  }
  document.addEventListener('nzmo:consent', start);
  document.addEventListener('DOMContentLoaded', start);
  start();
})();
