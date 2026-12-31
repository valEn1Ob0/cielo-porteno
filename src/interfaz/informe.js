/* --- Informe de problemas y creditos --- */
let infDe = 'ajustes';
function abrirInforme(de) {
  infDe = de;
  $('inf-t').value = informe();
  $('inf-e').textContent = '';
  show('informe');
  $('b-icop').focus();
}
$('b-inf').onclick = () => abrirInforme('ajustes');
$('b-rinf').onclick = () => abrirInforme('roto');
$('b-einf').onclick = () => abrirInforme('error');
$('b-icop').onclick = copiarInforme;
$('b-imed').onclick = async () => {
  const b = $('b-imed');
  if (MED.on) return;
  b.disabled = true;
  $('inf-e').textContent = 'Midiendo. Tarda menos de medio minuto y la imagen de atrás va a cambiar.';
  try {
    await medirRendimiento((k) => (b.textContent = `Midiendo, ${Math.round(k * 100)}%`));
    $('inf-e').textContent = 'Listo. Ahora tocá Copiar.';
  } catch (e) {
    anotarError('medición', e);
    $('inf-e').textContent = 'No se pudo medir, pero el informe igual sirve.';
  }
  b.disabled = false;
  b.textContent = 'Medir rendimiento';
  $('inf-t').value = informe();
  $('b-icop').focus();
};
$('b-ivol').onclick = () => {
  show(infDe);
  $({ ajustes: 'b-inf', roto: 'b-rinf', error: 'b-einf' }[infDe]).focus();
};
$('b-rcarga').onclick = $('b-gcarga').onclick = () => location.reload();
$('b-cred').onclick = () => {
  show('creditos');
  $('creditos').scrollTop = 0;
  $('b-cvol').focus({ preventScroll: true });
};
$('b-cvol').onclick = () => {
  show('menu');
  $('b-cred').focus();
};
$('ver').textContent = `Versión ${VERSION}, ${FECHA}`;
