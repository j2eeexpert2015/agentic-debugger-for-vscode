// Connects the shared Agent Activity page (activity-app.js, also used by Eclipse and the HTML report) to VS Code:
// the extension sends the model ("update") and short messages ("toast"); the page's buttons call window.adAction,
// which is passed to the extension. Loaded after activity-app.js.
(function () {
  const vscode = acquireVsCodeApi();

  window.adAction = function (name, a, b) {
    vscode.postMessage({ type: 'action', name: String(name), a: a === undefined ? '' : String(a), b: b === undefined ? '' : String(b) });
    if (name === 'open') return 'Opening ' + a + (b ? ':' + b : '');
    if (name === 'openReport') return 'Opening the report';
    return '';
  };

  window.addEventListener('message', function (event) {
    const message = event.data || {};
    try {
      if (message.type === 'update' && typeof adUpdate === 'function') adUpdate(message.model);
      else if (message.type === 'toast' && typeof adToast === 'function') adToast(message.text);
    } catch (e) {
      console.error('Agent Activity: ' + e);
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
