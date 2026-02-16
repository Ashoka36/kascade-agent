chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getBackendUrl') {
    chrome.storage.local.get(['backendUrl'], (data) => {
      sendResponse({ url: data.backendUrl || 'http://localhost:3000' });
    });
    return true;
  }
});
