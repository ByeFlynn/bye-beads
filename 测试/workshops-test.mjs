import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {createWorkshops} from '../src/workshops.js'

// 从实心批次取位置和索引，避免测试依赖浏览器或显卡。
const bytes=gunzipSync(readFileSync(new URL('../assets/isle.gz',import.meta.url)))
const n=bytes.readUInt32LE(0),m=bytes.readUInt32LE(4)
const xyz=new Int16Array(bytes.buffer,bytes.byteOffset+8,n*3)
const indices=new Uint32Array(bytes.buffer,bytes.byteOffset+8+n*12,m)
const solid=new T.BufferGeometry()
solid.setAttribute('position',new T.BufferAttribute(Float32Array.from(xyz,x=>x*.001),3))
solid.setIndex(new T.BufferAttribute(indices,1))
const motion={matches:false}
const {rig,details,update}=createWorkshops(solid,motion)
assert.equal(rig.children.length,18,'活动零件数有变化')
const point=new T.Vector3()
let total=solid.index.count
for(const joint of rig.children){
  const geo=joint.children[0].geometry
  total+=geo.index.count
  for(const index of geo.index.array){
    point.fromBufferAttribute(geo.attributes.position,index)
    assert.ok(geo.boundingSphere.containsPoint(point),joint.name+' 存在越界顶点，请检查导出顺序')
  }
}
assert.equal(total,m,'拆分前后应保留相同的三角面总数')

// 覆盖完整的拼心、进出料和画板循环，检查每个关节的末端是否始终连在下个轴心上。
const arm=['肩臂','肘臂','前臂','夹爪'].map(name=>rig.getObjectByName('拼豆工坊 · '+name))
const ends=arm.slice(1).map((part,i)=>part.position.clone().sub(arm[i].position))
const beads=details.getObjectByName('工坊 · 彩豆')
const travel=['材料商店 · 抽屉0','创作工坊 · 彩笔0','拼豆工坊 · 夹爪','热压定型机 · 压头','热压定型机 · 进料台']
  .map(name=>({node:rig.getObjectByName(name),range:new T.Box3()}))
for(let frame=0;frame<=900;frame++){
  update(frame/60)
  for(const {node,range} of travel)range.expandByPoint(node.position)
  ends.forEach((offset,i)=>{
    point.copy(offset).applyQuaternion(arm[i].quaternion).add(arm[i].position)
    assert.ok(point.distanceTo(arm[i+1].position)<.003,arm[i].name+' 的关节断开')
  })
  assert.ok(beads.count>0&&beads.count<=beads.instanceMatrix.count,'彩豆实例超出容量')
}
for(const {node,range} of travel)assert.ok(range.getSize(point).length()>.15,node.name+' 行程不足')
motion.matches=true
update(16)
const paused=travel.map(({node})=>node.position.clone())
update(18)
assert.deepEqual(travel.map(({node})=>node.position),paused)
console.log('四座工坊通过网格拆分、关节、行程、彩豆容量与减少动态效果检查')
