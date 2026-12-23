import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import manifest from '../component/component.json' with {type:'json'}
import connector from '../component/connector/system.json' with {type:'json'}
import cases from './fixtures/contracts.json' with {type:'json'}

test('Only a bound startup device can be sampled with no arguments', () => {
  assert.equal(manifest.minAidesVersion, '0.8.0')
  assert.deepEqual(Object.keys(connector).sort(), ['operations', 'resources'])
  assert.deepEqual(connector.resources,[{id:'startup',type:'device'}])
  assert.equal(connector.operations.length,1)
  const [op] = connector.operations
  assert.deepEqual(op.input,{type:'object',properties:{},additionalProperties:false})
  assert.deepEqual(op.execution,{adapter:'host',capability:'system',action:'sample',version:1})
  assert.deepEqual(op.effects,['read'])
  assert.deepEqual(op.resources,['startup'])
  assert.deepEqual(op.availability,['agent','view','widget'])
  assert.deepEqual(Object.keys(op.output.properties.items.items.properties),
    ['device','timestamp','cpuStatus','cpuPercent','windowMs','memoryUsedBytes',
     'memoryTotalBytes','pressure','volumeUsedBytes','volumeAvailableBytes'])
})

test('The Skill uses the selected connector once and identifies the device role and time', () => {
  const [skill] = manifest.skills
  assert.deepEqual(skill.requires,['connector:system'])
  const body = readFileSync(new URL('../component/'+skill.entry,import.meta.url),'utf8')
  for (const rule of ['system.sample once with {}','device role','UTC timestamp','windowMs',
                     'explicit sharing','Never switch','never\nzero']) assert.ok(body.includes(rule))
})

test('Caller, device, bounds and output disclosure contracts', {skip:!process.env.AIDES_COMPONENT_CLI}, () => {
  const result = JSON.parse(execFileSync(process.execPath, [
    process.env.AIDES_COMPONENT_CLI,'test','component','test/fixtures/contracts.json','--json'
  ],{cwd:new URL('../',import.meta.url)}))
  assert.equal(result.cases,cases.length)
  assert.equal(cases.filter(c=>c.expect==='deny').length,20)
})
