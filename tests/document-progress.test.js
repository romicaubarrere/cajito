import test from 'node:test';
import assert from 'node:assert/strict';
import {documentProgressFrom,progressFrom} from '../progress.js';
import {makeTranslator} from '../i18n-core.js';
import {EN,PATTERNS as EN_PATTERNS} from '../i18n-en.js';
import {PT,PATTERNS as PT_PATTERNS} from '../i18n-pt.js';

test('OCR percentage is local to the current sheet or half, never the complete document',()=>{
 assert.deepEqual(documentProgressFrom('Hoja 2 de 6 · izquierda · OCR 60%'),{value:60,label:'OCR de la mitad actual',text:'60% de esta mitad (no del documento completo).'});
 const second=documentProgressFrom('Hoja 2 de 6 · derecha · OCR 10%');assert.equal(second.value,10);assert.equal(second.label,'OCR de la mitad actual');
 assert.equal(documentProgressFrom('Hoja 6 de 6 · OCR 100%').text,'100% de esta hoja (no del documento completo).');
 assert.equal(documentProgressFrom('Hoja 2 de 1 · OCR 50%'),null);
 assert.equal(documentProgressFrom('Hoja 1 de 2 · OCR 101%'),null);
});
test('document reading uses pages completed, not batch counter',()=>{
 assert.deepEqual(documentProgressFrom('Leyendo tanda 1 de 2 · página 250 de 700… El resultado será un solo archivo.'),{value:35,label:'Lectura del PDF',text:'Páginas leídas: 249 de 700.'});
 assert.equal(documentProgressFrom('Leyendo tanda 2 de 2 · página 700 de 700…').value,99);
 assert.equal(documentProgressFrom('Leyendo tanda 1 de 1 · página 1 de 1…').value,0);
 assert.equal(documentProgressFrom('Leyendo tanda 1 de 1 · página 2 de 1…'),null);
});
test('unknown stages are indeterminate, final/idle/error statuses have no bar',()=>{
 for(const msg of ['Preparando conversión…','Cargando OCR en español… La primera carga puede demorar.','Hoja 3 de 6 · ordenando texto…','Creando EPUB…','Cancelando…']){
  const result=documentProgressFrom(msg);assert.ok(result);assert.equal(result.value,null);assert.ok(result.text);
 }
 for(const msg of ['', 'Listo: EPUB · 24 KB','Conversión cancelada. Podés volver a intentarlo.', 'No se pudo convertir este documento.','Error 60%'])assert.equal(documentProgressFrom(msg),null);
});
test('labels and original OCR messages are translated in EN/PT, with scope and numbers intact',()=>{
 const en=makeTranslator(EN,EN_PATTERNS),pt=makeTranslator(PT,PT_PATTERNS);
 const msg='Hoja 2 de 6 · izquierda · OCR 60%';
 assert.equal(en(msg),'Sheet 2 of 6 · left · OCR 60%');
 assert.equal(pt(msg),'Folha 2 de 6 · esquerda · OCR 60%');
 const parsed=documentProgressFrom(msg);
 assert.equal(en(parsed.label),'OCR of the current half');assert.equal(pt(parsed.label),'OCR da metade atual');
 assert.equal(en(parsed.text),'60% of this half (not the whole document).');
 assert.equal(pt(parsed.text),'60% desta metade (não do documento completo).');
 assert.deepEqual(documentProgressFrom(en(msg)),parsed);assert.deepEqual(documentProgressFrom(pt(msg)),parsed);
 const reading='Leyendo tanda 1 de 2 · página 20 de 100… El resultado será un solo archivo.';
 assert.deepEqual(documentProgressFrom(en(reading)),documentProgressFrom(reading));
 assert.deepEqual(documentProgressFrom(pt(reading)),documentProgressFrom(reading));
});
test('legacy progress on non-document tools remains unchanged',()=>{
 assert.equal(progressFrom('Procesando 3 de 10 · foto.jpg…'),20);
 assert.equal(progressFrom('Leyendo el texto · 45%'),45);
 assert.equal(progressFrom('Listo. 120 KB → 60 KB (-50 %)'),null);
});
