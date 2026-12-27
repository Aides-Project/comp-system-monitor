// Explicit opt-in only. Use a disposable debug server, never a running service.
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {cpSync,readFileSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {isAbsolute,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'

const executable=process.env.AIDES_DEBUG_SERVER
const cli=process.env.AIDES_COMPONENT_CLI
const file=process.argv[2]
assert(executable && isAbsolute(executable) && cli && isAbsolute(cli) && file)
const {planWidgetPlacement,checkWidgetPlacement}=await import(new URL('./lib/isolated.mts',pathToFileURL(cli)))
const verified=JSON.parse(execFileSync(process.execPath,[cli,'verify',file,file+'.sha256','--json']))
assert(verified.ok && verified.id==='system-monitor')
const zip=readFileSync(file).toString('base64')
const uuid=()=>randomUUID().toUpperCase()
const socket=createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const url='http://127.0.0.1:'+socket.address().port+'/api/v1/'
socket.close()
await once(socket,'close')
const dir=realpathSync(mkdtempSync(join(tmpdir(),'monitor-debug-')))
const data=join(dir,'workspace')
const env={
  PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:dir,TMPDIR:dir,AIDES_DATA_DIR:data,
  AIDES_TEST_COMPONENT_ROOT:data,AIDES_MODEL_CACHE_DIR:join(dir,'models'),
  AIDES_HOST:'127.0.0.1',AIDES_PORT:new URL(url).port
}
const child=spawn(executable,['serve'],{env,cwd:dir,stdio:'ignore'})
const stopped=once(child,'exit').catch(()=>[])
const interrupt=()=>child.kill('SIGTERM')
process.once('SIGINT',interrupt)
process.once('SIGTERM',interrupt)
const run=(...args)=>execFileSync(executable,args,{env,cwd:dir,encoding:'utf8'}).trim()
async function call(route,body,token){
  const res=await fetch(url+route,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(12000),
    body:body?JSON.stringify(body):undefined,
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}})
  if (!res.ok) throw new Error(route+' '+body?.action+' returned '+res.status)
  return res.json()
}
try {
  for(let i=0;;i++){
    assert(child.pid && child.exitCode===null && i<100,'Isolated debug server unavailable')
    if(await call('health').then(v=>v.status==='ok',()=>false))break
    await delay(100)
  }
  const pair=()=>call('pair',{name:'Same name',code:run('invite')})
  const host=await pair(),peer=await pair()
  assert(host.token && peer.token && host.deviceID!==peer.deviceID)
  const area=uuid(),second=uuid()
  for (const id of [area,second])await call('areas',{name:'Demo',icon:'book',id},host.token)
  const hostCapabilities={system:1,chatSummary:1,widgetPresentation:1}
  const api=(action,fields={},sender=host)=>call('components/manage',{action,...(['bind','catalog','page','invoke'].includes(action)?{hostCapabilities}:{}),...fields},sender.token)
  const catalog=(id=area)=>api('catalog',{area:id,localeCapability:3})
  const edit=async(action,fields)=>api(action,{revision:(await catalog()).revision,...fields})
  const {workspaceID,installations}=await catalog()
  assert(workspaceID && !installations.length)
  const register=(client,systemGrant)=>call('device-files',{
    workspace:workspaceID,action:'register',
    ...(client===host?{localProof:run('desktop-proof',workspaceID,host.deviceID)}:{}),
    profile:{id:client.deviceID,enabled:false,alias:'Synthetic',version:1,lastSeen:new Date().toISOString(),systemGrant}
  },client.token)
  const local=uuid(),remote=uuid()
  assert.equal((await register(host,local)).board.host,host.deviceID)
  await register(peer,remote)
  const registered=performance.now()
  const {installation,generation}=await edit('install',{zip})
  assert(installation && generation)
  const [installed]=(await catalog()).installations
  assert.deepEqual(installed.hostRequirements,hostCapabilities)
  const {size,widgetPresentation}=JSON.parse(readFileSync(new URL('../component/widgets/summary.json',import.meta.url)))
  assert.deepEqual(installed.widgetTemplates.summary,{size,widgetPresentation})
  const legacy=await api('catalog',{area,localeCapability:3,hostCapabilities:{system:1,chatSummary:1}})
  assert.equal(legacy.installations[0].widgetTemplates,undefined)
  assert.equal(legacy.installations[0].incompatible,false)
  async function setup(area,client,grant){
    await edit('join',{area,workspaceID,installation,generation})
    async function bind(kind,entry,fields){
      await edit('bind',{binding:{area,installation,kind,entry,enabled:true,...fields}})
      const snapshot=await catalog(area)
      const row=snapshot.bindings.find(b=>b.kind===kind && b.entry===entry && b.area===area)
      assert(row?.enabled)
      return {row,snapshot}
    }
    const {row:device}=await bind('connector','system',{resources:['startup:'+client.deviceID+':'+grant],operations:['sample']})
    const source={connector:device.id}
    await bind('skill','report',source)
    async function page(kind,entry){
      const {row:surface,snapshot}=await bind(kind,entry,source)
      const request={area,binding:surface.id,version:surface.version,presentationVersion:4}
      if(kind==='widget'){
        const placement=planWidgetPlacement(snapshot,surface,uuid())
        if(placement){
          await assert.rejects(api('page',request,peer),/page returned 403$/)
          await assert.rejects(invoke(request,{},peer),/invoke returned 403$/)
          const receipt=await api('widgetLayout',placement)
          checkWidgetPlacement(await catalog(area),placement,receipt)
          console.log('Hidden Widget denied page and sampling until verified dashboard placement')
        }
      }
      const {page}=await api('page',request,peer)
      assert.equal(page.presentationVersion,4)
      assert.equal(page.widgetPresentation,undefined)
      assert.equal(page.dataSources[0].operation,'sample')
      return request
    }
    return {device,view:await page('view','overview'),widget:await page('widget','summary')}
  }
  const a=await setup(area,host,local)
  const b=await setup(second,peer,remote)
  console.log('Two same-name clients and two Areas with separate grants, both pages and Skills')
  async function invoke(page,fields={},sender=host){
    const r=await api('invoke',{...page,operation:'sample',requestID:uuid(),readOnly:true,input:{},...fields},sender)
    if(r.status!=='ok')throw new Error('Sample status '+r.status)
    const text=JSON.stringify(r.data)
    for (const secret of [host.deviceID,peer.deviceID,local,remote,'Synthetic','Same name','/System','process'])assert(!text.includes(secret))
    return r.data.items
  }
  const first=await invoke(a.view)
  assert.equal(first[0].device,'host')
  assert.equal(first[0].cpuStatus,'collecting')
  assert(!('cpuPercent' in first[0]))
  await delay(1100)
  const later=await invoke(a.view)
  assert.equal(later.length,2)
  assert.equal(later[0].cpuStatus,'ready')
  assert(later[0].cpuPercent>=0 && later[0].cpuPercent<=100 && later[0].windowMs>=1000)
  assert(later[0].memoryTotalBytes>0 && later[0].volumeAvailableBytes>=0)
  assert.equal((await invoke(a.widget)).length,1)
  assert.equal((await invoke(a.view,{},peer)).length,1)
  console.log('Real host CPU collecting → ready, memory and volume, private trends and one-row Widget')
  async function denied(promise){
    await assert.rejects(promise,/returned (400|403|409)$/)
  }
  await denied(api('page',{...a.view,hostCapabilities:{}}))
  await denied(api('page',{...a.view,hostCapabilities:{system:1}}))
  await denied(api('page',{...a.view,presentationVersion:3}))
  await denied(invoke(a.view,{area:second}))
  await denied(invoke(a.view,{input:{device:'other'}}))
  await denied(invoke(a.view,{operation:'write'}))
  await denied(invoke(a.view,{readOnly:false}))
  const before=await catalog()
  assert.equal(before.componentsAlwaysOn,1)
  for (const enabled of [false,true]){
    await assert.rejects(edit('areaEnabled',{workspaceID,area,enabled}),/areaEnabled returned 409$/)
    await assert.rejects(edit('componentEnabled',{workspaceID,area,installation,generation,enabled}),
      /componentEnabled returned 409$/)
  }
  const after=await catalog()
  assert.equal(after.revision,before.revision)
  assert.deepEqual(after.bindings,before.bindings)
  assert.equal(after.areaEnabled,true)
  console.log('Rejected unsupported clients, cross-Area reuse, target override, writes and retired switches')
  for(const [kind,entry,other] of [['view','overview',a.widget],['widget','summary',a.view]]){
    const surface=a[kind]
    for(const enabled of [false,true]){
      const id=surface.binding
      await edit('bind',{binding:{area,installation,kind,entry,id,version:surface.version,connector:a.device.id,enabled}})
      const updated=(await catalog()).bindings.find(row=>row.id===id)
      assert.equal(updated.enabled,enabled)
      assert(updated.version>surface.version)
      await denied(invoke(surface)) // Previous versions cannot be replayed.
      surface.version=updated.version
      if(enabled){
        const readings=await invoke(surface,{},peer)
        assert.equal(readings.length,1)
        assert.equal(readings[0].device,'host')
      } else {
        await denied(invoke(surface,{},peer))
        assert.equal((await invoke(other))[0].device,'host')
      }
    }
  }
  console.log('Independent View and Widget toggles, stale version denial and paired client reads')
  const poll=(systemDelivery)=>call('device-files',{workspace:workspaceID,action:'poll',systemDelivery},peer.token)
  assert(!(await poll()).systemProbe)
  const task=invoke(b.view)
  let probe
  for(let i=0;i<30 && !probe;i++){
    await delay(100)
    probe=(await poll()).systemProbe
  }
  assert.equal(probe?.grant,remote)
  const sample={timestamp:new Date().toISOString().slice(0,19)+'Z',cpuStatus:'ready',cpuPercent:25,windowMs:5000,
    pressure:'warning',memoryUsedBytes:2000000000,memoryTotalBytes:8000000000,volumeUsedBytes:10000000000,volumeAvailableBytes:0}
  await poll({probe,sample})
  assert.deepEqual(await task,[{...sample,device:'paired'}])
  await assert.rejects(poll({probe,sample}),/device-files poll returned 403$/)
  const start=performance.now()
  await denied(invoke(b.widget))
  assert(performance.now()-start>=7500)
  if(process.argv.includes('--wait-for-expiry')){
    await delay(Math.max(1,31000-(performance.now()-registered)))
    await register(host,local)
    const stale=performance.now()
    await denied(invoke(b.view))
    assert(performance.now()-stale<5000,'Expired grant should not enqueue a new probe')
    console.log('Offline target denied immediately after 30 seconds without registration')
  }
  await register(peer,undefined)
  await denied(invoke(b.view))
  await register(peer,uuid())
  await denied(invoke(b.view))
  assert.equal((await invoke(a.widget))[0].device,'host')
  console.log('Authenticated peer delivery, measured zero, replay denial, no fallback on timeout, revocation and regrant')
  // A corrupt replacement must leave the existing version usable.
  await denied(edit('install',{zip:zip.slice(0,64),installation}))
  assert.equal((await invoke(a.widget))[0].device,'host')
  // Simulate adding another read permission in a disposable package only.
  const copy=join(dir,'component')
  cpSync(new URL('../component/',import.meta.url),copy,{recursive:true})
  function mutate(path,fn){
    const target=join(copy,path)
    const item=JSON.parse(readFileSync(target))
    fn(item)
    writeFileSync(target,JSON.stringify(item))
  }
  mutate('component.json',m=>m.version='1.2.0')
  mutate('connectors/system.json',c=>{
    c.operations.push({...c.operations[0],id:'additional',name:'Additional read'})
  })
  const pkg=JSON.parse(execFileSync(process.execPath,[cli,'package',copy,dir,'--json']))
  const updated=await edit('install',{zip:readFileSync(join(dir,pkg.filename)).toString('base64'),installation})
  assert.equal(updated.installation,installation)
  assert.notEqual(updated.generation,generation)
  await denied(invoke(a.widget))
  const restored=await edit('install',{zip,installation})
  assert.equal(restored.installation,installation)
  assert.notEqual(restored.generation,updated.generation)
  for(const id of [area,second]){
    const listed=await catalog(id)
    assert.equal(listed.bindings.length,4)
    assert(listed.bindings.every(b=>!b.enabled && !b.eligible))
    await edit('leave',{area:id,workspaceID,installation,generation:restored.generation})
  }
  console.log('Failed replacement kept the old version, local upgrade and rollback retired old grants')
  await edit('uninstall',{installation})
  const final=await catalog()
  assert(!final.installations.length && !final.bindings.length)
  console.log('Removed installation and bindings. No component dataset.')
}finally{
  if(child.exitCode===null){
    child.kill('SIGTERM')
    const timer=setTimeout(()=>child.kill('SIGKILL'),5000)
    await stopped
    clearTimeout(timer)
  }
  rmSync(dir,{recursive:true,force:true})
}
