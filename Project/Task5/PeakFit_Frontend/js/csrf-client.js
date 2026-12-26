(() => {
  if (window.__peakfitCsrfFetchInstalled) return;
  window.__peakfitCsrfFetchInstalled = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url, window.location.href);
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase());
    if (url.origin === window.location.origin && mutating) {
      const cookie = document.cookie.split('; ').find((item) => item.startsWith('peakfit_csrf='));
      const token = cookie ? decodeURIComponent(cookie.slice('peakfit_csrf='.length)) : '';
      if (token) request.headers.set('X-CSRF-Token', token);
    }
    return nativeFetch(request);
  };
})();
