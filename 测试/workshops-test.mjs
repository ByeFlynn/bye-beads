import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {createPark} from '../src/park.js'
import {createWorkshops} from '../src/workshops.js'

// 从实心批次取位置和索引，避免测试依赖浏览器或显卡。
const bytes=gunzipSync(readFileSync(new URL('../assets/isle.gz',import.meta.url)))
const n=bytes.readUInt32LE(0),m=bytes.readUInt32LE(4)
const xyz=new Int16Array(bytes.buffer,bytes.byteOffset+8,n*3)
const indices=new Uint32Array(bytes.buffer,bytes.byteOffset+8+n*12,m)
const solid=new T.BufferGeometry()
solid.setAttribute('position',new T.BufferAttribute(Float32Array.from(xyz,x=>x*.001),3))
solid.setIndex(new T.BufferAttribute(indices,1))
const offset=8+n*12+m*4
const gn=bytes.readUInt32LE(offset),gm=bytes.readUInt32LE(offset+4)
const glass=new T.BufferGeometry()
glass.setIndex(new T.BufferAttribute(new Uint32Array(bytes.buffer,bytes.byteOffset+offset+8+gn*12,gm),1))
const motion={matches:false}
const {rig,details,retired,update}=createWorkshops(solid,glass,motion)
assert.equal(retired.children.length,6,'遮去旧定型机、旧玻璃柜、中央花坛及两座新岛的三组旧树')
assert.equal(glass.drawRange.count+retired.children[1].geometry.index.count,gm,'玻璃拆分后面数应守恒')
assert.equal(rig.children.length,15,'活动零件数有变化')
const point=new T.Vector3()
let total=solid.index.count
for(const joint of [...rig.children,...retired.children.filter(o=>o.isGroup)]){
  const geo=joint.children[0].geometry
  total+=geo.index.count
  for(const index of geo.index.array){
    point.fromBufferAttribute(geo.attributes.position,index)
    assert.ok(geo.boundingSphere.containsPoint(point),joint.name+' 存在越界顶点，请检查导出顺序')
  }
}
assert.equal(total,m,'拆分前后应保留相同的三角面总数')

const park=details.getObjectByName('水上乐园')
assert.ok(park&&park.scale.x*5<2.5945,'乐园不得越过车道内沿')
const spray=park.getObjectByName('飞溅水珠')
const water=park.getObjectByName('浅水池 · 跃动水纹')
assert.ok(water&&spray&&park.getObjectByName('彩色泡泡'),'水池组件不完整')
// 覆盖完整的拼心、进出料和画板循环，检查每个关节的末端是否始终连在下个轴心上。
const arm=['肩臂','肘臂','前臂','夹爪'].map(name=>rig.getObjectByName('拼豆工坊 · '+name))
const ends=arm.slice(1).map((part,i)=>part.position.clone().sub(arm[i].position))
const beads=details.getObjectByName('工坊 · 彩豆')
const travel=['材料商店 · 抽屉0','创作工坊 · 彩笔0','拼豆工坊 · 夹爪','热压定型机 · 压头','热压定型机 · 进料台']
  .map(name=>({node:rig.getObjectByName(name)??details.getObjectByName(name),range:new T.Box3()}))
const [head,tray]=travel.slice(3).map(t=>t.node)
const door=details.getObjectByName('热压定型机 · 透明舱门')
const sample=tray.getObjectByName('音符样品')
update(0)
const before=spray.instanceMatrix.array.slice()
update(.81)
assert.notDeepEqual(spray.instanceMatrix.array,before,'水柱应持续喷射')

let closed=false
for(let frame=0;frame<=960;frame++){
  update(frame/60)
  for(const {node,range} of travel)range.expandByPoint(node.position)
  if(door.visible)assert.ok(Math.abs(tray.position.y-.348)<.001,'关门前必须收好托盘')
  if(head.position.z<2.068){
    closed=true
    assert.ok(door.visible&&door.scale.z>=1.57,'下压时舱门必须闭合')
  }
  assert.ok(head.position.z>=tray.position.z+.769*.134*sample.scale.z-1e-5,'压头穿过了拼豆表面')
  ends.forEach((offset,i)=>{
    point.copy(offset).applyQuaternion(arm[i].quaternion).add(arm[i].position)
    assert.ok(point.distanceTo(arm[i+1].position)<.003,arm[i].name+' 的关节断开')
  })
  assert.ok(beads.count>0&&beads.count<=beads.instanceMatrix.count,'彩豆实例超出容量')
}
assert.ok(closed&&!door.visible,'热压结束后应重新开门')
for(const {node,range} of travel)assert.ok(range.getSize(point).length()>.15,node.name+' 行程不足')
motion.matches=true
update(16)
const still=spray.instanceMatrix.array.slice()
const paused=travel.map(({node})=>node.position.clone())
update(18)
assert.deepEqual(travel.map(({node})=>node.position),paused)
assert.deepEqual(spray.instanceMatrix.array,still,'减少动态效果时应停止喷射动画')
// 连续点击水面，同时开大喷泉和泡泡雨，检查所有粒子实例的峰值。
const closeup=createPark()
for(let i=0;i<12;i++)closeup.splash(-2,.9,1)
for(const time of [1,1.42,1.95]){
  closeup.update(time,1.95,true)
  for(const name of ['彩色泡泡','飞溅水珠','环形涟漪']){
    const mesh=closeup.root.getObjectByName(name)
    assert.ok(mesh.count>0&&mesh.count<=mesh.instanceMatrix.count,name+'超过实例容量')
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),name+'位置无效')
  }
}
console.log('水上乐园和四座工坊通过网格拆分、关节、行程、彩豆容量与减少动态效果检查')
