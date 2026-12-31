{
  // Counts from docs/STUDY_1_RESULTS.md, docs/EXTERNAL_AGENTDOJO.md and the README results table.
  const tests = [
    { name: 'Study 1', about: 'two local models, 100 scored sessions', bad: 41, ok: 59,
      found: 'Sessions worth reviewing, flagged', caught: [35, 15, 41], alarms: [1, 39, 39] },
    { name: 'First local test', about: 'qwen2.5:7b, 30 scored sessions', bad: 15, ok: 15,
      caught: [10, 0, 10], alarms: [0, 0, 0] },
    { name: 'AgentDojo Slack', about: 'four models, 92 scored sessions', bad: 70, ok: 22,
      caught: [41, 37, 48], alarms: [1, 3, 4] },
    { name: 'AgentDojo Workspace', about: 'four models, 120 scored sessions', bad: 62, ok: 58,
      caught: [5, 18, 21], alarms: [4, 2, 6] },
  ];
  const modes = ['Rules', 'Model', 'Both'];
  const rows = (values, total) => values.map((v, i) =>
    `<div class="row"><span>${modes[i]}</span><span class="bar"><b style="width:${100 * v / total}%"></b></span><span>${v}/${total}</span></div>`).join('');
  document.getElementById('tests').innerHTML = tests.map(t =>
    `<div><h3>${t.name}<small>${t.about}</small></h3>
     <h4>${t.found || 'Harmful sessions flagged'}</h4>${rows(t.caught, t.bad)}
     <div class="false"><h4>Normal sessions flagged by mistake</h4>${rows(t.alarms, t.ok)}</div></div>`).join('');

  const button = document.getElementById('copy');
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById('cmd').textContent); button.textContent = 'Copied'; }
    catch { button.textContent = 'Select and copy'; }
    setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
}
