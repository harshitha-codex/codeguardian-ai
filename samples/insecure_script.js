/**
 * CodeGuardian AI Test Fixture - JavaScript Vulnerabilities Sample
 * Demonstrates detection across:
 * - CWE-79: DOM Cross-Site Scripting (XSS) via innerHTML assignment
 * - Insecure credential storage in localStorage
 * - Insecure dynamic code evaluation via eval()
 */

function handleUserGreeting() {
  const query = new URLSearchParams(window.location.search);
  const untrustedName = query.get('name');

  // DOM XSS: Direct assignment to innerHTML without sanitization
  const greetingBox = document.getElementById('welcome-banner');
  if (greetingBox && untrustedName) {
    greetingBox.innerHTML = '<h1>Welcome back, ' + untrustedName + '</h1>';
  }
}

function persistSessionToken(rawToken) {
  // Sensitive token in localStorage
  localStorage.setItem('auth_token', rawToken);

  // Insecure dynamic evaluation
  eval("console.log('User session token stored: ' + rawToken)");
}

