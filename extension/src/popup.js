// Kascade Agent v5 - Interactive Chat IDE

const backendUrl = 'http://localhost:3000';
let sessionId = generateSessionId();
let chatHistory = [];
let fixedCode = '';

document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupEventListeners();
  checkBackend();
  loadChatHistory();
});

function generateSessionId() {
  return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function setupTabs() {
  document.querySelectorAll('.tab-button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      document.getElementById(`${e.target.dataset.tab}-tab`).classList.add('active');
    });
  });
}

function setupEventListeners() {
  // Chat
  document.getElementById('send-btn')?.addEventListener('click', sendMessage);
  document.getElementById('chat-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  document.getElementById('clear-btn')?.addEventListener('click', clearChat);

  // Code
  document.getElementById('analyze-btn')?.addEventListener('click', analyzeCode);
  document.getElementById('fix-btn')?.addEventListener('click', fixCode);
  document.getElementById('copy-btn')?.addEventListener('click', copyCode);

  // APIs
  document.getElementById('test-api-btn')?.addEventListener('click', testAPI);
  document.getElementById('save-api-btn')?.addEventListener('click', saveAPI);
}

// ============================================================================
// CHAT FUNCTIONALITY
// ============================================================================

async function sendMessage() {
  const input = document.getElementById('chat-input');
  const message = input?.value?.trim();

  if (!message) return;

  // Add user message to UI
  addMessageToUI(message, 'user');
  input.value = '';

  const btn = document.getElementById('send-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Thinking...';

  try {
    const code = document.getElementById('code-input')?.value || '';
    const language = document.getElementById('code-language')?.value || 'javascript';

    const response = await fetch(`${backendUrl}/api/chat/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        message,
        code,
        language
      })
    });

    const data = await response.json();

    if (data.success) {
      addMessageToUI(data.response, 'assistant');
      chatHistory = data.history;
    } else {
      addMessageToUI(`Error: ${data.error}`, 'assistant');
    }
  } catch (error) {
    addMessageToUI(`Connection error: ${error.message}`, 'assistant');
  } finally {
    btn.disabled = false;
    btn.textContent = '📤 Send';
  }
}

function addMessageToUI(message, role) {
  const messagesDiv = document.getElementById('chat-messages');
  const messageEl = document.createElement('div');
  messageEl.className = `message ${role}`;
  
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  messageEl.innerHTML = `${message}<div class="message-time">${time}</div>`;
  
  messagesDiv.appendChild(messageEl);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function clearChat() {
  document.getElementById('chat-messages').innerHTML = '';
  chatHistory = [];
  sessionId = generateSessionId();
  addMessageToUI('Chat cleared. Ready for new conversation!', 'assistant');
}

function loadChatHistory() {
  fetch(`${backendUrl}/api/chat/history/${sessionId}`)
    .catch(() => {
      // Backend not running yet
    });
}

// ============================================================================
// CODE ANALYSIS & FIX
// ============================================================================

async function analyzeCode() {
  const code = document.getElementById('code-input')?.value?.trim();
  const language = document.getElementById('code-language')?.value;

  if (!code) {
    showAlert('code-alert', 'Please paste code to analyze', 'error');
    return;
  }

  const btn = document.getElementById('analyze-btn');
  btn.disabled = true;
  btn.textContent = '🔍 Analyzing...';

  try {
    const response = await fetch(`${backendUrl}/api/autofix/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language })
    });

    const data = await response.json();

    if (data.totalErrors > 0) {
      showAlert('code-alert', `🔴 ${data.totalErrors} errors detected`, 'error');
    } else {
      showAlert('code-alert', '✓ No errors detected!', 'success');
    }
  } catch (error) {
    showAlert('code-alert', `Error: ${error.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 Analyze';
  }
}

async function fixCode() {
  const code = document.getElementById('code-input')?.value?.trim();
  const language = document.getElementById('code-language')?.value;

  if (!code) {
    showAlert('code-alert', 'Please paste code to fix', 'error');
    return;
  }

  const btn = document.getElementById('fix-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Fixing...';

  try {
    // First detect errors
    const detectResponse = await fetch(`${backendUrl}/api/autofix/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language })
    });

    const detectData = await detectResponse.json();

    if (detectData.fixes.length === 0) {
      showAlert('code-alert', '✓ No fixes needed!', 'success');
      btn.disabled = false;
      btn.textContent = '✓ Fix All';
      return;
    }

    // Apply fixes
    const fixResponse = await fetch(`${backendUrl}/api/autofix/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, fixes: detectData.fixes })
    });

    const fixData = await fixResponse.json();

    if (fixData.success) {
      fixedCode = fixData.fixedCode;
      document.getElementById('fixed-code').textContent = fixedCode;
      showAlert('code-alert', `✅ Applied ${fixData.appliedFixes} fixes`, 'success');
    }
  } catch (error) {
    showAlert('code-alert', `Error: ${error.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '✓ Fix All';
  }
}

function copyCode() {
  if (!fixedCode) {
    showAlert('code-alert', 'No fixed code to copy', 'error');
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = fixedCode;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);

  const btn = document.getElementById('copy-btn');
  btn.textContent = '✓ Copied!';
  setTimeout(() => { btn.textContent = '📋 Copy Fixed Code'; }, 2000);
}

// ============================================================================
// API MANAGEMENT
// ============================================================================

async function testAPI() {
  const provider = document.getElementById('api-provider')?.value;
  const token = document.getElementById('api-key')?.value?.trim();

  if (!provider || !token) {
    showAlert('api-alert', 'Please select provider and enter API key', 'error');
    return;
  }

  const btn = document.getElementById('test-api-btn');
  btn.disabled = true;
  btn.textContent = 'Testing...';

  try {
    const response = await fetch(`${backendUrl}/api/validate/${provider}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });

    const data = await response.json();

    if (data.valid) {
      showAlert('api-alert', `✓ ${provider.toUpperCase()} API key is VALID!`, 'success');
    } else {
      showAlert('api-alert', `✗ Invalid: ${data.error}`, 'error');
    }
  } catch (error) {
    showAlert('api-alert', `Error: ${error.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Test';
  }
}

function saveAPI() {
  const provider = document.getElementById('api-provider')?.value;
  const token = document.getElementById('api-key')?.value?.trim();

  if (!provider || !token) {
    showAlert('api-alert', 'Please fill all fields', 'error');
    return;
  }

  chrome.storage.local.get(['apis'], (data) => {
    const apis = data.apis || {};
    apis[provider] = token;
    chrome.storage.local.set({ apis }, () => {
      document.getElementById('api-key').value = '';
      showAlert('api-alert', `✓ ${provider.toUpperCase()} API key saved`, 'success');
      updateSavedAPIs();
    });
  });
}

function updateSavedAPIs() {
  chrome.storage.local.get(['apis'], (data) => {
    const apis = data.apis || {};
    const savedDiv = document.getElementById('saved-apis');
    
    if (Object.keys(apis).length === 0) {
      savedDiv.textContent = 'No APIs saved yet';
    } else {
      savedDiv.innerHTML = Object.keys(apis).map(provider => 
        `✓ ${provider.toUpperCase()}`
      ).join('<br>');
    }
  });
}

// ============================================================================
// UTILITIES
// ============================================================================

function checkBackend() {
  fetch(`${backendUrl}/api/health`)
    .then(r => r.json())
    .then(() => {
      document.getElementById('backend-status').textContent = 'Online ✓';
      document.getElementById('backend-status').style.color = '#48bb78';
    })
    .catch(() => {
      document.getElementById('backend-status').textContent = 'Offline ✗';
      document.getElementById('backend-status').style.color = '#f56565';
    });
}

function showAlert(elementId, message, type) {
  const element = document.getElementById(elementId);
  if (!element) return;

  element.className = `alert alert-${type}`;
  element.textContent = message;
  element.style.display = 'block';

  setTimeout(() => {
    element.style.display = 'none';
  }, 5000);
}
