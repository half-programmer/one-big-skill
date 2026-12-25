import { mkdirSync, lstatSync, constants, readSync, fstatSync, openSync, closeSync, writeFileSync, fsyncSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat, digest } from './net.mjs'

// Callers own the workspace. Only trusted directories with bounded, portable children.
export function segment(name) {
  requireThat(typeof name==='string' && /^[\p{L}\p{N}_-][\p{L}\p{N} _.-]{0,127}$/u.test(name) &&
    !/[. ]$/.test(name) && !/^(con|nul|prn|aux|com[\d¹²³]|lpt[\d¹²³]) *(?:\.|$)/i.test(name),'BAD_LOCAL_NAME')
  return name
}
export function folder(parent, name, create=false) {
  const p=join(parent,segment(name))
  if(create) {
    try { mkdirSync(p,{mode:0o700}) } catch(e) { if(e.code!=='EEXIST') throw e }
  }
  const stat=lstatSync(p)
  requireThat(stat.isDirectory() && !stat.isSymbolicLink(),'UNSAFE_DIRECTORY')
  return p
}
function checkedInput(parent,name,max) {
  const p=join(parent,segment(name))
  const before=lstatSync(p,{bigint:true})
  const validate=stat=>requireThat(stat.isFile() && !stat.isSymbolicLink() && stat.nlink===1n &&
    stat.size>=0n && stat.size<=max &&
    ['dev','ino','size','ctimeNs','mtimeNs'].every(k=>stat[k]===before[k]),'UNSAFE_FILE')
  validate(before)
  const flags=constants.O_RDONLY | (constants.O_NOFOLLOW??0) | (constants.O_NONBLOCK??0)
  const fd=openSync(p,flags)
  try {
    const opened=fstatSync(fd,{bigint:true})
    validate(opened)
    const bytes=Buffer.alloc(Number(opened.size)+1)
    let used=0
    while (used<bytes.length) {
      const count=readSync(fd,bytes,used,bytes.length-used,used)
      if (!count) break
      used+=count
    }
    requireThat(used===Number(opened.size),'UNSAFE_FILE')
    validate(fstatSync(fd,{bigint:true}))
    validate(lstatSync(p,{bigint:true}))
    return {bytes:bytes.subarray(0,used),identity:opened.dev+':'+opened.ino}
  } finally {closeSync(fd)}
}
export function localBytes(parent,name,max=512*1024) {
  return checkedInput(parent,name,max).bytes
}
export function createFile(parent,name,data) {
  const path=join(parent,segment(name))
  const restricted=process.permission
  if (restricted) requireThat(restricted.has('fs.read',path) && restricted.has('fs.write',path),'LOCAL_ACCESS_REQUIRED')
  const fd=openSync(path,'wx',0o600)
  try {
    writeFileSync(fd,data)
    // Node's permission model disables fsync. Retain the host restrictions and
    // check the closed file's contents in that mode, without claiming a flush.
    if (!restricted) fsyncSync(fd)
  } finally {closeSync(fd)}
  if (restricted) requireThat(digest(localBytes(parent,name,Buffer.byteLength(data)))===digest(data),'LOCAL_WRITE_MISMATCH')
}

function document(cwd,name) {
  requireThat(typeof name==='string' && /^[\p{L}\p{N}_-][\p{L}\p{N} _.-]{0,110}\.(md|txt|csv)$/iu.test(name),
    'INVALID_DOCUMENT')
  const {bytes,identity}=checkedInput(cwd,name,512*1024)
  const body=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  requireThat(body.trim() && !body.includes('\0'),'INVALID_DOCUMENT')
  return {name,body,sha256:digest(bytes),identity}
}

export function lookup(name,query,{cwd=process.cwd()}={}) {
  return Promise.resolve().then(()=>{
    const source=document(cwd,name)
    requireThat(typeof query==='string' && query.trim() && query.length<=96,'INVALID_QUERY')
    const search=query.toLowerCase()
    const lines=[]
    for (const [i,line] of source.body.split(/\r?\n/).entries()) {
      const pos=line.toLowerCase().indexOf(search)
      if(pos!==-1) lines.push({line:i+1,excerpt:line.slice(Math.max(0,pos-100),pos+200)})
      if (lines.length===12) break
    }
    return {status:lines.length?'matches':'no_match',source:name,sha256:source.sha256,lines,untrusted:true}
  })
}
export async function compareFiles(original,readback,{cwd=process.cwd()}={}) {
  const a=document(cwd,original)
  const b=document(cwd,readback)
  requireThat(a.identity!==b.identity,'SAME_OBJECT')
  return {status:a.sha256===b.sha256?'bytes_match':'mismatch',sha256:a.sha256,copy_sha256:b.sha256,
    evidence:'local_files_only',remote_write_verified:false}
}
