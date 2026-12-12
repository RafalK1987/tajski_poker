const form = document.querySelector('form');
if (location.hostname === 'rafalk1987.github.io') {
 form.replaceWith(Object.assign(document.createElement('a'),{
  href:'https://tajski-poker.rafal-klodos-tajski-poker.workers.dev/konto.html?lang='+encodeURIComponent(document.documentElement.lang),
  textContent:'Przejdź do formularza usunięcia konta'
 }));
}
form.addEventListener('submit', async event => {
 event.preventDefault();
 const button = form.querySelector('button');
 button.disabled = true;
 const fields = new FormData(form);
 const message = document.getElementById('message');
 try {
  const response = await fetch('/api/auth/delete',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({login:fields.get('login'),password:fields.get('password'),confirm:true})});
  if (!response.ok) throw Error((await response.json()).error || 'Spróbuj ponownie.');
  form.reset();
  form.hidden=true;
  message.textContent='Konto zostało usunięte.';
 } catch (error) {
  message.textContent=error.message;
 } finally {button.disabled=false;}
});
