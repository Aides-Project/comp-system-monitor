import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync, mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import connector from '../component/connectors/system.json' with {type:'json'}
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
      if (control.type!=='table') assert.ok(!Object.values(control.columns??{}).some(c=>c.format))
    }
  }
  assert.equal(widget.target,manifest.views[0].id)
  assert.deepEqual(controls(widget).flatMap(c=>c.fields),['device','timestamp','cpuPercent','pressure'])
})
test('System snapshot previews localized static readings in three sizes',()=>{
  assert.equal(widget.size,'medium')
  assert.equal(view.widgetPresentation,undefined)
  const {version,variants,sample}=widget.widgetPresentation
  assert.equal(version,1)
  assert.deepEqual(variants,{small:{maxRows:1},medium:{maxRows:3},large:{maxRows:6}})
  for (const dict of [en,zh]){
    const local=key=>{
      assert.match(key,/^@l10n:/)
      return dict[key.slice(6)]
    }
    const readings=sample.rows.map(({title,value})=>[local(title),local(value)])
    assert.deepEqual(readings,[
      [dict['metric.cpuPercent'],'23%'],
      [dict['metric.pressure'],dict['ui.system.normal']],
      [dict['metric.timestamp'],'09:41:15'],
      [dict['metric.device'],dict['ui.system.paired']]
    ])
  }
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

test('The overview alone projects a single authorized read with no action or refresh',()=>{
  const [operation]=connector.operations
  assert.equal(widget.chat,undefined)
  assert.deepEqual(view.chat,[{
    mode:'summary',connector:'system',operation:operation.id,layout:'table',
    fields:['items.device','items.timestamp','items.cpuStatus','items.cpuPercent',
            'items.windowMs','items.pressure','items.volumeAvailableBytes']
  }])
  const columns=controls(view).find(n=>n.type==='table').columns
  const units={cpuPercent:'percent',windowMs:'milliseconds',volumeAvailableBytes:'bytes'}
  for(const [field,spec] of Object.entries(columns)){
    if(!units[field]) assert.equal(spec.format,undefined)
    else {
      // An integer percent is already on a 0–100 scale. A percent format
      // would multiply by 100 again. Page values already include units.
      assert.equal(spec.format,'decimal')
      assert.equal(spec.scale,0)
      assert.equal(spec.unit,'@l10n:unit.'+units[field])
    }
  }
  for (const locale of [en,zh]) {
    for (const key of ['connector.system.name','source.sample','view.overview.empty','view.overview.error'])
      assert.ok(locale[key]?.length)
    for (const path of view.chat[0].fields){
      const field=path.split('.')[1]
      const label=columns[field]?.label ?? controls(view).find(n=>n.columns?.[field])?.columns[field].label
      assert.ok(locale[label?.slice(6) ?? 'field.'+field])
      const spec=operation.output.properties.items.items.properties[field]
      for(const value of spec.enum??[]) {
        assert.ok(locale['ui.'+field+'.'+value])
        assert.equal(locale['ui.'+field+'.'+value],locale['ui.system.'+value])
      }
      if(spec.type==='integer'){
        const template=locale[columns[field].unit.slice(6)]
        assert.match(template.other??template,/\{count\}/)
      }
    }
  }
})

test('CLI rejects invented sample fields, delegation, polling, actions and older hosts',
  {skip:!process.env.AIDES_COMPONENT_CLI}, t=>{
    const dir=mkdtempSync(join(tmpdir(),'monitor-chat-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const root=join(dir,'component')
    cpSync(new URL('../component/',import.meta.url),root,{recursive:true})
    const inspect=()=>JSON.parse(execFileSync(process.execPath,
      [process.env.AIDES_COMPONENT_CLI,'inspect',root,'--json'],{stdio:'pipe'}))
    const info=inspect()
    assert.deepEqual(info.hostRequirements,{system:1,chatSummary:1,widgetPresentation:1})
    assert.deepEqual(info.chatPages,['views/overview.json'])
    const reject=code=>assert.throws(inspect,e=>e.status===1 && JSON.parse(e.stderr).code===code)
    for(const [patch,code] of [
      [{fields:['items.serial']},'chat'],[{fields:['items']},'chat'],
      [{connector:'other'},'dependency'],[{operation:'run'},'dependency'],
      [{refresh:5},'unknownField'],[{input:{target:'other'}},'unknownField'],
      [{action:'sample'},'dependency']
    ]){
      const chat=[{...view.chat[0],...patch}]
      writeFileSync(join(root,manifest.views[0].entry),JSON.stringify({...view,chat}))
      reject(code)
    }
    writeFileSync(join(root,manifest.views[0].entry),JSON.stringify(view))
    writeFileSync(join(root,'component.json'),JSON.stringify({...manifest,minAidesVersion:'0.8.2'}))
    reject('version')
  })
