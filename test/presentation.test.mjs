import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync, mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import manifest from '../component/component.json' with {type:'json'}
import view from '../component/views/overview.json' with {type:'json'}
import widget from '../component/widgets/summary.json' with {type:'json'}
import en from '../component/locales/en.json' with {type:'json'}
import zh from '../component/locales/zh-Hans.json' with {type:'json'}

const controls = page => page.layout.flatMap(node=>node.children ?? [node])
test('View and Widget each use one managed read, no explicit refresh or writes',()=>{
  for(const [page,entry] of [[view,manifest.views[0]],[widget,manifest.widgets[0]]]){
    assert.equal(page.presentationVersion,4)
    assert.deepEqual(entry.requires,['connector:system'])
    assert.deepEqual(page.actions,[])
    assert.deepEqual(page.dataSources,[{id:'samples',operation:'sample',name:'@l10n:source.sample'}])
    for (const key of ['accessibility','errorState','emptyState','title']) assert.ok(en[page[key].slice(6)])
    assert.ok(controls(page).every(c=>['badge','text','table','stat'].includes(c.type)))
    for(const control of controls(page).filter(c=>c.fields)) {
      assert.equal(control.source,'samples')
      assert.ok(!Object.values(control.columns??{}).some(c=>c.format))
    }
  }
  assert.equal(widget.target,manifest.views[0].id)
  assert.deepEqual(controls(widget).flatMap(c=>c.fields),['device','timestamp','cpuPercent','pressure'])
})
test('Overview includes the CPU interval, both capacities and a timestamped trend',()=>{
  const nodes=controls(view)
  assert.deepEqual(nodes.filter(n=>n.type==='stat').flatMap(c=>c.fields),
    ['cpuPercent','windowMs','pressure','memoryUsedBytes','memoryTotalBytes','volumeUsedBytes','volumeAvailableBytes'])
  const table=nodes.find(n=>n.type==='table')
  assert.deepEqual(table.fields,Object.keys(table.columns))
  assert.ok(table.fields.includes('timestamp') && table.fields.includes('cpuPercent'))
})
test('Both dictionaries include status and device labels used by the native formatter',()=>{
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for(const key of ['host','paired','ready','collecting','unavailable','normal','warning','critical']){
    assert.ok(en['ui.system.'+key] && zh['ui.system.'+key])
  }
})
test('Partial translations are discovered without any change to the package manifest',
  {skip:!process.env.AIDES_COMPONENT_CLI},t=>{
    const dir=mkdtempSync(join(tmpdir(),'monitor-ui-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const project=join(dir,'component')
    cpSync(new URL('../component/',import.meta.url),project,{recursive:true})
    writeFileSync(join(project,'locales/fr.json'),JSON.stringify({'view.overview.name':'Ressources'}))
    const {locales}=JSON.parse(execFileSync(process.execPath,[process.env.AIDES_COMPONENT_CLI,'locales',project,'--json']))
    assert.equal(locales.coverage.fr.translated,1)
    assert.ok(locales.coverage.fr.missing.includes('ui.system.collecting'))
    assert.deepEqual(locales.coverage['zh-Hans'].missing,[])
  })
