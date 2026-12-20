(() => {
  const openLinkedAnswer = () => {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const question = document.getElementById(id);
    if (!question?.matches('details.faq-item')) return;
    question.open = true;
    requestAnimationFrame(() => question.scrollIntoView({ block: 'start', behavior: 'auto' }));
  };
  addEventListener('hashchange', openLinkedAnswer);
  openLinkedAnswer();
})();
