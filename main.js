const $ = (selector) => document.querySelector(selector);
const toast = (message) => {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), 3200);
};
$('#year').textContent = new Date().getFullYear();
$('#signin').addEventListener('click', () => toast('Sign-in is unavailable until email, database and session services are configured.'));
$('#register').addEventListener('click', () => toast('Registration is unavailable until verification email and operator requirements are configured.'));
$('#menuToggle').addEventListener('click', () => {
  const nav = $('.main-nav'); const open = nav.classList.toggle('open');
  $('#menuToggle').setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('.main-nav a').forEach(link => link.addEventListener('click', () => {
  $('.main-nav').classList.remove('open'); $('#menuToggle').setAttribute('aria-expanded','false');
}));
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.remove('active'));
  tab.classList.add('active');
  $('#gameGrid').innerHTML = '<div class="empty-state"><div class="empty-icon">✦</div><h3>' +
    tab.dataset.category + ' is not connected</h3><p>There are no verified provider titles to display in this category. Game availability will be loaded from the authorized provider only.</p></div>';
}));
