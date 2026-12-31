// Barra de progreso para cualquier herramienta: lee el texto de estado ("… 45 %" o "3 de 10") y lo muestra como barra.
const PERCENT = /(\d{1,3})\s?%/;
const COUNT = /(\d+)\s+de\s+(\d+)/;
const DONE = /^(listo|cancelad|no se pudo|error|copiado|done|cancelled|couldn't|copied)/i;

export function progressFrom(text) {
  const value = String(text || '').trim();
  if (!value || DONE.test(value)) return null;
  const percent = PERCENT.exec(value);
  if (percent) return Math.min(100, Number(percent[1]));
  const count = COUNT.exec(value);
  if (count && Number(count[2]) > 1 && Number(count[1]) <= Number(count[2])) return Math.round(((Number(count[1]) - 1) / Number(count[2])) * 100);
  return null;
}

// El conversor distingue el avance de lectura del PDF del OCR de una sola hoja/mitad.
// En etapas sin una cantidad comprobable, el progreso es indeterminado.
export function documentProgressFrom(text) {
  const raw=String(text||'').trim();
  const local=raw.match(/^(?:Hoja|Sheet|Folha) (\d+) (?:de|of) (\d+)(?: · (izquierda|derecha|left|right|esquerda|direita))? · OCR (\d{1,3})\s?%$/i);
  if(local){
    const page=Number(local[1]),total=Number(local[2]),value=Number(local[4]);
    if(!Number.isSafeInteger(page)||!Number.isSafeInteger(total)||page<1||page>total||value>100)return null;
    const part=local[3]?'mitad':'hoja';
    return {value,label:'OCR de la '+part+' actual',text:value+'% de esta '+part+' (no del documento completo).'};
  }
  const reading=raw.match(/^(?:Leyendo tanda|Reading batch|Lendo lote) \d+ (?:de|of) \d+ · (?:página|page) (\d+) (?:de|of) (\d+)/i);
  if(reading){
    const page=Number(reading[1]),total=Number(reading[2]);
    if(!Number.isSafeInteger(page)||!Number.isSafeInteger(total)||page<1||page>total||total<1)return null;
    return {value:Math.floor(100*(page-1)/total),label:'Lectura del PDF',text:'Páginas leídas: '+(page-1)+' de '+total+'.'};
  }
  if(/^(?:Preparando conversión|Preparing conversion|Preparando a conversão)/i.test(raw))return {value:null,label:'Preparación de la conversión',text:'Preparando el documento…'};
  if(/^(?:Cargando OCR|Loading OCR|Carregando OCR)/i.test(raw))return {value:null,label:'Preparación de OCR',text:'Preparando el reconocimiento…'};
  if(/^(?:Hoja|Sheet|Folha) \d+ (?:de|of) \d+(?: · (?:izquierda|derecha|left|right|esquerda|direita))? · (?:ordenando texto|ordering text|organizando texto)/i.test(raw))return {value:null,label:'Orden de lectura',text:'Ordenando texto de la hoja actual…'};
  if(/^(?:Creando|Creating|Criando) [A-Z0-9]+…$/i.test(raw))return {value:null,label:'Creación del archivo',text:'Creando el archivo de salida…'};
  if(/^(?:Cancelando|Cancelling)…$/i.test(raw))return {value:null,label:'Cancelación',text:'Cancelando la conversión…'};
  return null;
}

function attachDocumentProgress(status){
  const wrapper=document.createElement('div'),label=document.createElement('p'),bar=document.createElement('div'),fill=document.createElement('div');
  wrapper.className='document-progress';wrapper.hidden=true;
  label.className='document-progress-label';
  bar.className='bar status-bar';bar.setAttribute('role','progressbar');
  bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
  bar.append(fill);wrapper.append(label,bar);status.after(wrapper);
  const cancel=document.getElementById('docCancel');
  const update=()=>{
    // Preferir el estado original para que cambiar de idioma no cambie el cálculo.
    const parsed=cancel?.hidden?null:documentProgressFrom(status.dataset.progressText??status.textContent);
    wrapper.hidden=!parsed;
    if(!parsed){
      bar.removeAttribute('aria-valuenow');bar.removeAttribute('aria-label');bar.classList.remove('indeterminate');
      label.textContent='';fill.style.width='0%';return;
    }
    label.textContent=parsed.text;bar.setAttribute('aria-label',parsed.label);
    bar.classList.toggle('indeterminate',parsed.value===null);
    if(parsed.value===null){bar.removeAttribute('aria-valuenow');fill.style.width='100%';}
    else{bar.setAttribute('aria-valuenow',String(parsed.value));fill.style.width=parsed.value+'%';}
  };
  new MutationObserver(update).observe(status,{attributes:true,attributeFilter:['data-progress-text'],childList:true,characterData:true,subtree:true});
  if(cancel)new MutationObserver(update).observe(cancel,{attributes:true,attributeFilter:['hidden']});
  // The language observer translates these generated labels just like other messages.
  addEventListener('cajito-lang',update);
  update();
}

export function attachProgress(status) {
  if (!status || status.dataset.progress) return;
  status.dataset.progress = '1';
  if(status.id==='docStatus'){attachDocumentProgress(status);return;}
  const bar = document.createElement('div'), fill = document.createElement('div');
  bar.className = 'bar status-bar'; bar.hidden = true;
  bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Progreso');
  bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
  bar.appendChild(fill); status.after(bar);
  // Si la herramienta tiene botón Cancelar, la barra solo se ve mientras trabaja (el botón está visible).
  const cancel = document.getElementById(status.id.replace(/Status$/, 'Cancel'));
  const update = () => {
    const value = cancel && cancel.hidden ? null : progressFrom(status.textContent);
    bar.hidden = value === null;
    if (value !== null) { fill.style.width = value + '%'; bar.setAttribute('aria-valuenow', String(value)); }
  };
  new MutationObserver(update).observe(status, { childList: true, characterData: true, subtree: true });
  if (cancel) new MutationObserver(update).observe(cancel, { attributes: true, attributeFilter: ['hidden'] });
  update();
}

if (typeof document !== 'undefined') for (const status of document.querySelectorAll('p.msg[id$="Status"]')) attachProgress(status);
