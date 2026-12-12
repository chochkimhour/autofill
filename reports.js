// Shared by the review window and the keyboard shortcut service worker.
const RunReports = (() => {
  const privateWindow = chrome.extension.inIncognitoContext;
  const area = privateWindow ? chrome.storage.session : chrome.storage.local;
  const key = privateWindow ? 'privateFillReports' : 'fillReports';
  const list = async () => (await area.get(key))[key] || [];

  function begin(mode, url) {
    let site = '';
    try {
      const page = new URL(url);
      if (['http:', 'https:'].includes(page.protocol)) site = page.hostname;
      const registration = page.pathname.match(/^\/application\/register\/[a-z]+(?:-[a-z]+)*\/?$/);
      if (site && registration) site += registration[0];
    } catch { /* Restricted tabs may have no URL. */ }
    return { id: crypto.randomUUID(), version: chrome.runtime.getManifest().version, started: new Date().toISOString(),
      mode, site, status: 'reportUnfinished', events: [] };
  }

  async function save(report) {
    try {
      await navigator.locks.request(key, async () => {
        const runs = (await list()).filter(r => r.id !== report.id);
        runs.push(report);
        runs.sort((a, b) => b.started.localeCompare(a.started));
        await area.set({ [key]: runs.slice(0, 50) });
      });
    } catch {
      // Keep the form usable if the browser runs out of storage.
      if (typeof document !== 'undefined') document.dispatchEvent(new Event('reportwriteerror'));
      else console.warn('AutoFill could not save the run report.');
    }
  }

  function event(report, action, step, details = {}) {
    report.events.push({ at: new Date().toISOString(), action, step, details });
    return save(report);
  }

  function finish(report, status) {
    report.status = status;
    report.ended = new Date().toISOString();
    return save(report);
  }

  function format(runs, t) {
    const text = value => String(value).replace(/[\r\n]+/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/[\\`*_\[\]~|]/g, '\\$&');
    const stamp = (iso, day) => {
      if (!iso) return '—';
      const [date, time] = iso.replace(/Z$/, '').split('T');
      return date === day ? time.split('.')[0] : [date, time.split('.')[0]].filter(Boolean).join(' ');
    };
    const took = (from, to) => {
      const ms = Date.parse(to) - Date.parse(from);
      if (!Number.isFinite(ms) || ms < 0) return '—';
      const sec = Math.round(ms / 100) / 10;
      return sec < 60 ? sec + ' s' : Math.floor(sec / 60) + ' min ' + Math.round(sec % 60) + ' s';
    };
    const groups = {
      reportDone: 'reportCompleted', wizardReview: 'reportReady', reportNoChanges: 'reportNoChanges',
      wizardStopped: 'reportStopped', reportUnfinished: 'reportUnfinished'
    };
    const icons = { reportCompleted: '✅', reportReady: '✅', reportNoChanges: '➖', reportStopped: '⏹️', reportUnfinished: '⏳', reportAttention: '⚠️' };
    const totals = new Map();
    const entries = runs.map((r, index) => {
      const events = r.events || [];
      const status = r.status || 'reportUnfinished';
      const group = groups[status] || 'reportAttention';
      totals.set(group, (totals.get(group) || 0) + 1);
      const step = events.findLast(e => e.step)?.step;
      const passes = events.filter(e => e.action === 'reportFields');
      const counted = passes.length && passes.every(e => Number.isInteger(e.details?.filled) && Number.isInteger(e.details?.attempted));
      const filled = counted ? passes.reduce((n, e) => n + e.details.filled, 0) : null;
      const attempted = counted ? passes.reduce((n, e) => n + e.details.attempted, 0) : null;
      const failed = counted ? passes.reduce((n, e) => n + (e.details.failed || 0), 0) : null;
      const failedLabels = [...new Set(passes.flatMap(e => (e.details?.failedLabels || '').split(' · ')).filter(Boolean))];
      const fields = [...new Set([...(r.fields || []), ...failedLabels])];
      const slow = passes.map(e => e.details?.slowRows).filter(Boolean).join(', ');
      return { r, events, status, group, step, filled, attempted, failed, fields, slow, number: index + 1,
        icon: icons[group], duration: took(r.started, r.ended) };
    });
    const lines = ['# AutoFill · ' + t('reportTitle'), ''];
    if (!entries.length) return [...lines, t('reportEmpty'), ''].join('\r\n');
    const good = (totals.get('reportCompleted') || 0) + (totals.get('reportReady') || 0) + (totals.get('reportNoChanges') || 0);

    // 1. Overview: the answer first
    lines.push('## ' + t('reportOverview'), '',
      '**' + text(t('reportOkRate', { ok: good, n: runs.length })) + '**', '',
      [...totals].map(([key, count]) => icons[key] + ' ' + text(t(key)) + ' **' + count + '**').join(' · '), '');

    // 2. Needs attention: what went wrong and what to check
    const problems = entries.filter(e => e.group === 'reportAttention' || e.group === 'reportUnfinished');
    lines.push('## ⚠️ ' + t('reportNeedList'), '');
    if (!problems.length) lines.push(t('reportNeedNone'), '');
    for (const e of problems) {
      lines.push('- **' + text(t('reportRun')) + ' ' + e.number + '** · ' + text(t(e.r.mode)) + (e.step ? ' · ' + text(t('reportStep', { n: e.step })) : '') +
        (e.r.site ? ' · ' + text(e.r.site) : ''));
      lines.push('  - ' + text(t('reportWhy')) + ': ' + text(t(e.status)));
      if (e.fields.length) lines.push('  - ' + text(t('reportFieldsAffected')) + ': ' + e.fields.map(text).join(' · '));
      if (e.slow) lines.push('  - ' + text(t('reportSlowest')) + ': ' + text(e.slow));
    }
    if (problems.length) lines.push('');

    // 3. Summary table
    lines.push('## ' + t('reportSummary'), '',
      '| # | ' + ['reportColStatus', 'reportStarted', 'fillModeLabel', 'reportColSite', 'reportColSteps', 'reportFieldWrites', 'reportColFailed', 'reportColDuration'].map(k => t(k)).join(' | ') + ' |',
      '| ---: | --- | --- | --- | --- | ---: | ---: | ---: | ---: |');
    for (const e of entries) {
      lines.push('| ' + [e.number, e.icon + ' ' + t(e.group), stamp(e.r.started), t(e.r.mode), e.r.site || '—', e.step ?? '—',
        e.filled === null ? '—' : e.filled + ' / ' + e.attempted, e.failed === null ? '—' : e.failed, e.duration].map(text).join(' | ') + ' |');
    }
    lines.push('', t('reportCountsNote'), '', '## ' + t('reportDetails'));

    // 4. Each run: key facts, then the step log
    for (const e of entries) {
      const { r, events } = e;
      const day = r.started?.slice(0, 10);
      lines.push('', '### ' + e.icon + ' ' + text(t('reportRun')) + ' ' + e.number + ' · ' + text(t(r.mode)), '',
        '| ' + t('reportFacts') + ' | ' + t('reportValue') + ' |', '| --- | --- |',
        '| ' + t('reportColStatus') + ' | **' + text(t(e.status)) + '** |',
        '| ' + t('reportColSite') + ' | ' + text(r.site || '—') + ' |',
        '| ' + t('reportStarted') + ' | ' + text(stamp(r.started)) + ' |',
        '| ' + t('reportColDuration') + ' | ' + text(e.duration) + ' |',
        '| ' + t('reportColSteps') + ' | ' + text(e.step ?? '—') + ' |',
        '| ' + t('reportFieldsTotal') + ' | ' + text(e.filled === null ? '—' : e.filled + ' / ' + e.attempted + (e.failed ? ' (' + e.failed + ' ✗)' : '')) + ' |',
        ...(e.fields.length ? ['| ' + t('reportFieldsAffected') + ' | ' + e.fields.map(text).join(' · ') + ' |'] : []),
        '| ' + t('reportVersion') + ' | ' + text(r.version ? 'v' + r.version : '—') + ' |',
        '', '**' + text(t('reportLog')) + '**', '');
      for (const ev of events) {
        const details = ev.details || {};
        const step = ev.step ? t('reportStep', { n: ev.step }) : '';
        lines.push('- ' + [stamp(ev.at, day), step, t(ev.action, details)].filter(Boolean).map(text).join(' · '));
        if (details.filledTypes) lines.push('  - ' + text(t('reportFilledTypes', { types: details.filledTypes })));
        if (details.slowRows) lines.push('  - ' + text(t('reportSlowRows', { rows: details.slowRows })));
        if (details.failedRows) lines.push('  - ' + text(t('reportFailedRows', { rows: details.failedRows })));
      }
      if (r.ended) lines.push('- ' + text(stamp(r.ended, day)) + ' · ' + t('reportEnded'));
    }
    return lines.join('\r\n') + '\r\n';
  }
  return { key, list, begin, event, finish, format, save };
})();
