(() => {
  const original = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>): Promise<Response> => {
    return original(...args);
  };
})();
